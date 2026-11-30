import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase,type Database} from '../lib/db';
import {ApiError,Backend,hash,uid} from '../lib/backend';

const email='race@example.test';
const oldPassword='OriginalPassword!123';
const newPassword='ReplacementPassword!123';

// Pause after a real read has completed, without holding PGlite's serial queue.
// The pending request retains the old hash while another request commits a change.
function pauseCredentialRead(db:Database){
 let reached!:()=>void,resume!:()=>void;
 const paused=new Promise<void>(resolve=>{reached=resolve});
 const released=new Promise<void>(resolve=>{resume=resolve});let armed=false;
 const wrapped:Database={...db,query:async(sql,params)=>{
  const result=await db.query(sql,params);
  if(armed&&/^SELECT (?:\*|password_hash) FROM users WHERE /i.test(sql)){
   armed=false;reached();await released;
  }
  return result;
 }};
 return {db:wrapped,arm:()=>{armed=true},paused,resume};
}

for(const update of ['changePassword','resetPassword','suspend'] as const){
 test(`an old-password login cannot create a session after ${update} commits`,async()=>{
  const db=await createDatabase({memory:true});const gate=pauseCredentialRead(db);const app=new Backend(gate.db);
  try{
   const account=await app.action('register',{name:'Race Account',email,password:oldPassword,acceptTerms:true},{});
   gate.arm();
   const pending=app.action('login',{email,password:oldPassword},{});
   const rejected=assert.rejects(pending,(error:unknown)=>error instanceof ApiError&&error.status===401);
   await gate.paused;
   try{
    if(update==='changePassword')await app.action(update,{currentPassword:oldPassword,password:newPassword},{token:account.sessionToken});
    else if(update==='resetPassword'){
     const token='deterministic-reset-token-at-least-32-characters';
     await db.query("INSERT INTO password_resets(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",[uid(),account.user.id,hash(token)]);
     await app.action(update,{token,password:newPassword},{});
    }else await db.transaction(async tx=>{
     await tx.query('UPDATE users SET suspended=true WHERE id=$1',[account.user.id]);
     await tx.query('DELETE FROM sessions WHERE user_id=$1',[account.user.id]);
    });
   }finally{gate.resume()}
   await rejected;
   assert.equal((await db.query('SELECT id FROM sessions WHERE user_id=$1',[account.user.id])).rows.length,0);
   if(update!=='suspend'){
    const login=await app.action('login',{email,password:newPassword},{});
    assert.equal((await app.user(login.sessionToken)).id,account.user.id);
   }
  }finally{gate.resume();await db.close()}
 });
}

for(const update of ['changePassword','resetPassword'] as const){
 test(`a stale changePassword cannot overwrite a committed ${update}`,async()=>{
  const db=await createDatabase({memory:true});const gate=pauseCredentialRead(db);const app=new Backend(gate.db);
  try{
   const account=await app.action('register',{name:'Race Account',email,password:oldPassword,acceptTerms:true},{});
   gate.arm();
   const pending=app.action('changePassword',{currentPassword:oldPassword,password:'StalePassword!123'},{token:account.sessionToken});
   const rejected=assert.rejects(pending,/Kata sandi saat ini/);
   await gate.paused;
   try{
    if(update==='changePassword')await app.action(update,{currentPassword:oldPassword,password:newPassword},{token:account.sessionToken});
    else{
     const token='deterministic-reset-token-at-least-32-characters';
     await db.query("INSERT INTO password_resets(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",[uid(),account.user.id,hash(token)]);
     await app.action(update,{token,password:newPassword},{});
    }
   }finally{gate.resume()}
   await rejected;
   assert.equal((await db.query("SELECT id FROM notifications WHERE user_id=$1 AND title='Kata sandi diubah'",[account.user.id])).rows.length,1);
   assert.equal(await app.user(account.sessionToken),null);
   const login=await app.action('login',{email,password:newPassword},{});
   assert.equal((await app.user(login.sessionToken)).id,account.user.id);
   await assert.rejects(()=>app.action('login',{email,password:'StalePassword!123'},{}),/Email atau kata sandi/);
  }finally{gate.resume();await db.close()}
 });
}

for(const [action,limit] of [['login',10],['register',6],['forgotPassword',6],['resetPassword',6]] as const){
 test(`${action} shares one rate bucket for case and whitespace email variants`,async()=>{
  const db=await createDatabase({memory:true});const app=new Backend(db);
  try{
   // Invalid/missing credentials still consume the same authentication rate bucket.
   for(let i=0;i<limit;i++)await app.action(action,{email,password:'wrong'},{rateKey:'same-client'}).catch(()=>{});
   await assert.rejects(()=>app.action(action,{email:'  RACE@EXAMPLE.TEST  ',password:'wrong'},{rateKey:'same-client'}),(error:unknown)=>error instanceof ApiError&&error.status===429);
   assert.equal((await db.query('SELECT hits FROM rate_limits WHERE key=$1',[hash(`${action}:same-client:${email}`)])).rows[0].hits,limit+1);
  }finally{await db.close()}
 });
}
