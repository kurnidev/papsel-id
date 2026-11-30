import {randomBytes} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {z} from 'zod';
import {ApiError,hash,uid,type Backend,type Context} from './backend';
import {contactEmail} from './platform';
import {translate} from './i18n';
import {requireTransactionActor} from './transaction-actor';
export const securePassword=z.string().min(12).max(72).refine(v=>Buffer.byteLength(v,'utf8')<=72,'Kata sandi maksimal 72 byte');
export async function accountActions(app:Backend,action:string,p:any,c:Context):Promise<any>{
 if(action==='forgotPassword'){
  const email=contactEmail.parse(p.email);const u=(await app.db.query('SELECT id,email FROM users WHERE email=$1 AND NOT suspended',[email])).rows[0];
  // No configured delivery means no reset token is created or exposed, including in logs.
  if(u&&process.env.MAIL_HTTP_URL&&process.env.MAIL_HTTP_TOKEN){
   const token=randomBytes(32).toString('hex'),id=uid();const origin=new URL(process.env.APP_URL||'http://localhost:3000').origin;
   await app.db.query("INSERT INTO password_resets(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",[id,u.id,hash(token)]);
   const language=c.language||'id';const url=`${origin}/reset-password?token=${token}`;
   try{const res=await fetch(process.env.MAIL_HTTP_URL,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${process.env.MAIL_HTTP_TOKEN}`},body:JSON.stringify({to:u.email,subject:translate('Atur ulang kata sandi PAPSEL.ID',language),text:translate('Buka {url}. Tautan berlaku satu jam.',language,{url})}),signal:AbortSignal.timeout(10000)});if(!res.ok)throw new Error('delivery failed');await app.audit(u.id,'passwordResetDeliveryAccepted',id)}catch{await app.db.query('DELETE FROM password_resets WHERE id=$1',[id]);await app.audit(u.id,'passwordResetDeliveryFailed',id)}
  }else if(u)await app.audit(u.id,'passwordResetNotDelivered',u.id,{reason:'Email integration is not configured'});
  const messageKey='Jika akun ditemukan dan layanan email aktif, tautan pengaturan ulang akan dikirim.';return {ok:true,message:translate(messageKey,c.language||'id'),messageKey,messageVars:{}};
 }
 if(action==='resetPassword'){
  const v=z.object({token:z.string().min(32).max(256),password:securePassword}).parse(p);const pwd=await bcrypt.hash(v.password,12);
  await app.db.transaction(async tx=>{
   const candidate=(await tx.query('SELECT user_id FROM password_resets WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now()',[hash(v.token)])).rows[0];
   if(!candidate)throw new ApiError('Tautan pengaturan ulang tidak valid atau kedaluwarsa');
   // Match changePassword lock order, then recheck the link after acquiring the user lock.
   await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[candidate.user_id]);
   const reset=(await tx.query('UPDATE password_resets SET used_at=now() WHERE token_hash=$1 AND user_id=$2 AND used_at IS NULL AND expires_at>now() RETURNING user_id',[hash(v.token),candidate.user_id])).rows[0];
   if(!reset)throw new ApiError('Tautan pengaturan ulang tidak valid atau kedaluwarsa');
   await tx.query('UPDATE users SET password_hash=$2 WHERE id=$1',[reset.user_id,pwd]);await tx.query('DELETE FROM sessions WHERE user_id=$1',[reset.user_id]);await tx.query('UPDATE password_resets SET used_at=now() WHERE user_id=$1 AND used_at IS NULL',[reset.user_id]);await app.notify(reset.user_id,'Kata sandi diubah','Semua sesi sebelumnya telah dicabut.',tx);await app.audit(reset.user_id,'resetPassword',reset.user_id,{},tx);
  });return {ok:true,clearSession:true};
 }
 const u=await app.require(c);
 if(action==='updateProfile'){
  const v=z.object({name:z.string().trim().min(2).max(100),phone:z.string().max(30).default(''),address:z.string().max(500).default(''),email:contactEmail.optional(),avatarUrl:z.string().max(500).nullable().optional()}).parse(p);
  if(v.email&&v.email!==u.email)throw new ApiError('Perubahan email memerlukan verifikasi administrator');
  if(v.avatarUrl&&!/^\/uploads\/[a-zA-Z0-9-]+\.webp$/.test(v.avatarUrl))throw new ApiError('Foto profil tidak valid');
  if(v.avatarUrl&&!(await app.db.query("SELECT id FROM uploads WHERE owner_id=$1 AND kind='image' AND path=$2",[u.id,v.avatarUrl])).rows.length)throw new ApiError('Foto profil bukan milik akun Anda',403);
  await app.db.transaction(async tx=>{await tx.query('UPDATE users SET name=$2 WHERE id=$1',[u.id,v.name]);await tx.query('UPDATE user_profiles SET phone=$2,address=$3,avatar_url=coalesce($4,avatar_url) WHERE user_id=$1',[u.id,v.phone,v.address,v.avatarUrl||null]);await app.audit(u.id,action,u.id,{},tx)});return {ok:true,user:await app.user(c.token)};
 }
 if(action==='changePassword'){
  const v=z.object({currentPassword:z.string().max(72),password:securePassword}).parse(p);
  const row=(await app.db.query('SELECT password_hash FROM users WHERE id=$1',[u.id])).rows[0];
  if(!row||!await bcrypt.compare(v.currentPassword,row.password_hash))throw new ApiError('Kata sandi saat ini tidak sesuai');
  const pwd=await bcrypt.hash(v.password,12);
  await app.db.transaction(async tx=>{
   // bcrypt stays outside the lock; the checked credential must still be current.
   await requireTransactionActor(tx,c,u.id,undefined,row.password_hash);
   await tx.query('UPDATE users SET password_hash=$2 WHERE id=$1',[u.id,pwd]);
   await tx.query('DELETE FROM sessions WHERE user_id=$1',[u.id]);
   await tx.query('UPDATE password_resets SET used_at=now() WHERE user_id=$1 AND used_at IS NULL',[u.id]);
   await app.notify(u.id,'Kata sandi diubah','Silakan masuk kembali di semua perangkat.',tx);
   await app.audit(u.id,action,u.id,{},tx);
  });return {ok:true,clearSession:true};
 }
 if(action==='revokeSession'){await app.db.query('DELETE FROM sessions WHERE id=$1 AND user_id=$2',[z.string().parse(p.sessionId),u.id]);return {ok:true}}
 if(action==='updatePreferences'){
  if(p.preferences&&typeof p.preferences==='object'&&Object.keys(p.preferences).some(key=>['__proto__','constructor','prototype'].includes(key)))throw new ApiError('Data tidak valid');
  const preferences=z.record(z.string().max(80),z.union([z.string().max(500),z.boolean(),z.number().finite(),z.array(z.string().max(100)).max(50)])).parse(p.preferences);
  if('language' in preferences&&preferences.language!=='id'&&preferences.language!=='en'&&preferences.language!=='zh')throw new ApiError('Bahasa tidak didukung');
  if('theme' in preferences&&preferences.theme!=='light'&&preferences.theme!=='dark'&&preferences.theme!=='system')throw new ApiError('Tema tidak didukung');
  if(JSON.stringify(preferences).length>10000)throw new ApiError('Preferensi terlalu besar');
  await app.db.transaction(async tx=>{
   await tx.query('INSERT INTO user_profiles(user_id) VALUES($1) ON CONFLICT DO NOTHING',[u.id]);
   const current=(await tx.query('SELECT preferences FROM user_profiles WHERE user_id=$1 FOR UPDATE',[u.id])).rows[0].preferences;
   const merged={...(current&&typeof current==='object'&&!Array.isArray(current)?current:{}),...preferences};
   if(JSON.stringify(merged).length>10000)throw new ApiError('Preferensi terlalu besar');
   await tx.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[u.id,JSON.stringify(merged)]);
  });return {ok:true,preferences:(await app.user(c.token)).preferences};
 }
 if(action==='deleteAccountRequest'){await app.db.query('UPDATE user_profiles SET deletion_requested_at=now() WHERE user_id=$1',[u.id]);await app.audit(u.id,action,u.id);await app.notify(u.id,'Permintaan penghapusan akun','Administrator akan meninjau permintaan sesuai kebijakan retensi.');return {ok:true}}
 throw new ApiError('Aksi tidak dikenal');
}
export async function publicAgents(app:Backend,id?:string):Promise<any>{
 const agents=(await app.db.query(`SELECT a.id,a.name,a.avatar_url AS "avatarUrl",a.location_id AS "locationId",l.name AS location,a.created_at AS "createdAt",true AS verified FROM agents a JOIN users u ON u.id=a.user_id JOIN locations l ON l.id=a.location_id WHERE a.status='verified' AND NOT u.suspended ${id?'AND a.id=$1':''} ORDER BY a.name LIMIT 100`,id?[id]:[])).rows;
 if(id&&!agents.length)throw new ApiError('Agen tidak ditemukan',404);return id?{agent:agents[0]}:{items:agents};
}
