import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend,localizeNotification} from '../lib/backend';

test('system notification DTOs follow runtime locale while history and user content remain unchanged',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const u=await app.action('register',{name:'Pengguna',email:'notifications@example.test',password:'LongPassword!123',acceptTerms:true},{});
  await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[u.user.id,JSON.stringify({language:'en',theme:'dark'})]);
  await app.notify(u.user.id,'Kata sandi diubah','Semua sesi sebelumnya telah dicabut.');
  const row=(await db.query('SELECT title,message FROM notifications WHERE user_id=$1 ORDER BY created_at DESC',[u.user.id])).rows[0];
  assert.equal(row.title,'Kata sandi diubah');assert.equal(row.message,'Semua sesi sebelumnya telah dicabut.');
  await app.notify(u.user.id,'Status verifikasi agen','{status}: {reason}. Verifikasi identitas bukan jaminan legalitas properti.',db,{status:'Ditolak',reason:'Tanah milik Pak Rumah'});
  const dynamic=(await db.query('SELECT message FROM notifications WHERE user_id=$1 ORDER BY created_at DESC',[u.user.id])).rows[0];
  assert.equal(dynamic.message,'Ditolak: Tanah milik Pak Rumah. Verifikasi identitas bukan jaminan legalitas properti.');
  await app.notify(u.user.id,'Status iklan diperbarui','rejected: Tanah {status} milik Pak Rumah');
  await app.notify(u.user.id,'Catatan pengguna','Kata sandi diubah');
  const stored=(await db.query('SELECT id,title,message FROM notifications WHERE user_id=$1 ORDER BY id',[u.user.id])).rows;
  const dashboard=await app.dashboard({token:u.sessionToken});
  const password=dashboard.notifications.find((n:any)=>n.titleKey==='Kata sandi diubah');
  assert.equal(password.title,'Password changed');assert.equal(password.message,'All previous sessions have been revoked.');
  const listing=dashboard.notifications.find((n:any)=>n.titleKey==='Status iklan diperbarui');assert.equal(listing.message,'Rejected: Tanah {status} milik Pak Rumah');assert.deepEqual(listing.messageVars,{status:'Rejected',reason:'Tanah {status} milik Pak Rumah'});
  const agent=dashboard.notifications.find((n:any)=>n.titleKey==='Status verifikasi agen');assert.equal(agent.message,'Rejected: Tanah milik Pak Rumah. Identity verification does not guarantee property legality.');
  assert.deepEqual(agent.messageVarKeys,{status:'Ditolak'});
  assert.equal(dashboard.notifications.find((n:any)=>n.title==='Catatan pengguna').message,'Kata sandi diubah');
  const id=await app.dashboard({token:u.sessionToken,language:'id'});assert.equal(id.notifications.find((n:any)=>n.id===password.id).title,'Kata sandi diubah');
  assert.deepEqual((await db.query('SELECT id,title,message FROM notifications WHERE user_id=$1 ORDER BY id',[u.user.id])).rows,stored);
  const other=await app.action('register',{name:'Other',email:'notifications-other@example.test',password:'LongPassword!123',acceptTerms:true},{});assert.equal((await app.dashboard({token:other.sessionToken})).notifications.some((n:any)=>stored.some(row=>row.id===n.id)),false);
 }finally{await db.close()}
});

test('unrecognized and prototype-shaped historical notification titles remain literal',()=>{
 for(const title of ['__proto__','constructor','toString','Catatan']){
  const row={title,message:'Kata sandi diubah'};
  assert.deepEqual(localizeNotification(row,'en'),row);
 }
});
