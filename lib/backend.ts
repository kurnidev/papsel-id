import {randomBytes,randomUUID,createHash} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {z} from 'zod';
import type {Database} from './db';
import {listingActions,searchProperties} from './listings';
import {dashboard,admin,platformActions} from './platform';
import {accountActions,publicAgents} from './accounts';
import {normalisePreferences,translate,type Language} from './i18n';
import {workflowActions,workflowData} from './property-workflows';
import {articleActions} from './articles';
const ACCOUNT_ACTIONS=['forgotPassword','resetPassword','updateProfile','changePassword','revokeSession','updatePreferences','deleteAccountRequest'];
export const uid=()=>randomUUID();
export const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const formatMessage=(message:string,vars:Record<string,string|number>={})=>message.replace(/\{([^{}]+)\}/g,(token,name)=>Object.hasOwn(vars,name)?String(vars[name]):token);
export class ApiError extends Error {constructor(public key:string,public status=400,public vars:Record<string,string|number>={}){super(formatMessage(key,vars))}}
export type Context={token?:string;rateKey?:string;language?:Language};
// Projection validates display modes but never rewrites legacy JSONB data at rest.
export function accountPreferences(raw:unknown){const value=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};return {...value,...normalisePreferences(value)}}

// Recognize only application-owned title/template pairs; never translate arbitrary UGC.
const notificationTemplates:Record<string,string[]>={
 'Selamat datang':['Akun Anda siap. Iklan akan melalui moderasi.'],
 'Kata sandi diubah':['Semua sesi sebelumnya telah dicabut.','Silakan masuk kembali di semua perangkat.'],
 'Permintaan penghapusan akun':['Administrator akan meninjau permintaan sesuai kebijakan retensi.'],
 'Permintaan baru':['Permintaan informasi properti masuk ke PAPSEL.ID.'],
 'Permintaan diteruskan':['PAPSEL.ID meneruskan permintaan untuk iklan Anda.'],
 'Verifikasi diajukan':['Dokumen Anda menunggu peninjauan identitas.'],
 'Iklan diajukan':['Iklan Anda menunggu peninjauan administrator.']
};
const notificationStates:Record<string,string>={approved:'Disetujui',published:'Dipublikasikan',rejected:'Ditolak',revision_required:'Perlu revisi',inactive:'Tidak aktif',verified:'Terverifikasi',suspended:'Ditangguhkan',Disetujui:'Disetujui',Ditolak:'Ditolak',Terverifikasi:'Terverifikasi',Ditangguhkan:'Ditangguhkan'};
export function localizeNotification<T extends {title:string;message:string}>(row:T,language:Language){
 let messageKey=Object.hasOwn(notificationTemplates,row.title)?notificationTemplates[row.title].find(key=>key===row.message):undefined;let messageVars:Record<string,string|number>={};let messageVarKeys:Record<string,string>={};
 if(row.title==='Status iklan diperbarui'||row.title==='Status verifikasi agen'){
  const agent=row.title==='Status verifikasi agen';const suffix='. Verifikasi identitas bukan jaminan legalitas properti.';
  const value=agent&&row.message.endsWith(suffix)?row.message.slice(0,-suffix.length):!agent?row.message:null;
  const match=value?.match(/^([^:]+): ([\s\S]*)$/);
  if(match&&Object.hasOwn(notificationStates,match[1])){messageKey=agent?'{status}: {reason}. Verifikasi identitas bukan jaminan legalitas properti.':'{status}: {reason}';messageVarKeys={status:notificationStates[match[1]]};messageVars={status:translate(notificationStates[match[1]],language),reason:match[2]}}
 }
 if(!messageKey)return row;
 return {...row,titleKey:row.title,messageKey,messageVars,messageVarKeys,title:translate(row.title,language),message:translate(messageKey,language,messageVars)};
}

const email=z.string().trim().toLowerCase().email().max(254);
const password=z.string().min(12,'Kata sandi minimal 12 karakter').max(72).refine(v=>Buffer.byteLength(v,'utf8')<=72,'Kata sandi maksimal 72 byte');
export class Backend {
 constructor(public db:Database){}
 async user(token?:string){if(!token)return null;const user=(await this.db.query(`SELECT u.id,u.name,u.email,u.role,p.phone,p.address,p.preferences,p.avatar_url AS "avatarUrl",EXISTS(SELECT 1 FROM agents a WHERE a.user_id=u.id AND a.status='verified') AS verified FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN user_profiles p ON p.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND NOT u.suspended`,[hash(token)])).rows[0];return user?{...user,preferences:accountPreferences(user.preferences)}:null}
 async require(context:Context,roles?:string[]){const u=await this.user(context.token);if(!u)throw new ApiError('Silakan masuk terlebih dahulu',401);if(roles&&!roles.includes(u.role))throw new ApiError('Akses ditolak',403);return u}
 async notify(userId:string,title:string,message:string,db=this.db,vars:Record<string,string|number>={}){
  await db.query('INSERT INTO notifications(id,user_id,title,message) VALUES($1,$2,$3,$4)',[uid(),userId,formatMessage(title,vars),formatMessage(message,vars)]);
 }
 async audit(actorId:string|null,action:string,targetId?:string,detail:object={},db=this.db){await db.query('INSERT INTO audit_logs(id,actor_id,action,target_id,detail) VALUES($1,$2,$3,$4,$5)',[uid(),actorId,action,targetId||null,JSON.stringify(detail)])}
 async session(userId:string,checkedPasswordHash?:string){
  const token=randomBytes(32).toString('hex');
  await this.db.transaction(async tx=>{
   // Serialize session issuance with password updates/suspension on the same user row.
   const current=(await tx.query('SELECT password_hash,suspended FROM users WHERE id=$1 FOR UPDATE',[userId])).rows[0];
   if(!current||current.suspended||(checkedPasswordHash!==undefined&&current.password_hash!==checkedPasswordHash))throw new ApiError('Email atau kata sandi salah',401);
   await tx.query("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '30 days')",[uid(),userId,hash(token)]);
  });return token;
 }
 async rate(key:string,limit=20){const r=await this.db.query(`INSERT INTO rate_limits(key,hits,reset_at) VALUES($1,1,now()+interval '15 minutes') ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.reset_at<now() THEN 1 ELSE rate_limits.hits+1 END,reset_at=CASE WHEN rate_limits.reset_at<now() THEN now()+interval '15 minutes' ELSE rate_limits.reset_at END RETURNING hits`,[hash(key)]);if(r.rows[0].hits>limit)throw new ApiError('Terlalu banyak permintaan. Coba lagi nanti.',429)}
 async properties(filters:Record<string,string>={}){return searchProperties(this,filters)}
 async dashboard(c:Context,filters:Record<string,string>={}){return {...await dashboard(this,c,filters),...await workflowData(this,c)}}
 async admin(c:Context){return {...await admin(this,c),...await workflowData(this,c)}}
 async agents(id?:string){return publicAgents(this,id)}
 async action(action:string,p:any,c:Context):Promise<any>{
  if(['saveArticle','archiveArticle'].includes(action))return articleActions(this,action,p,c);
  if(['saveSearch','deleteSavedSearch','requestSurvey','updateSurvey'].includes(action)){await this.rate(`${action}:${c.rateKey||'local'}:${c.token?hash(c.token):'anonymous'}`,30);return workflowActions(this,action,p,c)}
  if(['saveListing','listingAction','moderateListing'].includes(action))return listingActions(this,action,p,c);
  if(['register','login','forgotPassword','resetPassword'].includes(action))await this.rate(`${action}:${c.rateKey||'local'}:${typeof p.email==='string'?p.email.trim().toLowerCase():''}`,action==='login'?10:6);
  if(action==='register'){
   const v=z.object({name:z.string().trim().min(2).max(100),email,password,acceptTerms:z.literal(true)}).parse(p);const id=uid();
   try{await this.db.transaction(async tx=>{await tx.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4)',[id,v.name,v.email,await bcrypt.hash(v.password,12)]);await tx.query('INSERT INTO user_profiles(user_id) VALUES($1)',[id]);await this.notify(id,'Selamat datang','Akun Anda siap. Iklan akan melalui moderasi.',tx)})}catch(e:any){if(e.code==='23505')throw new ApiError('Email sudah terdaftar',409);throw e}
   const token=await this.session(id);await this.audit(id,'register',id);return {ok:true,user:await this.user(token),sessionToken:token};
  }
  if(action==='login'){
   const v=z.object({email,password:z.string().max(72)}).parse(p);const u=(await this.db.query('SELECT * FROM users WHERE email=$1',[v.email])).rows[0];
   if(!u||u.suspended||!await bcrypt.compare(v.password,u.password_hash))throw new ApiError('Email atau kata sandi salah',401);
   const token=await this.session(u.id,u.password_hash);await this.audit(u.id,'login',u.id);return {ok:true,user:await this.user(token),sessionToken:token};
  }
  if(action==='logout'){if(c.token)await this.db.query('DELETE FROM sessions WHERE token_hash=$1',[hash(c.token)]);return {ok:true,clearSession:true}}
  if(ACCOUNT_ACTIONS.includes(action))return accountActions(this,action,p,c);
  return platformActions(this,action,p,c);
 }
}
