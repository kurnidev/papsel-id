import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend,hash,uid} from '../lib/backend';

const initialPassword='OriginalPassword!123';
const changedPassword='ChangedPassword!123';
const resetPassword='ResetPassword!123';

test('changing a password invalidates outstanding reset links only for that account',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const owner=await app.action('register',{name:'Owner Account',email:'owner-reset@example.test',password:initialPassword,acceptTerms:true},{});
  const other=await app.action('register',{name:'Other Account',email:'other-reset@example.test',password:initialPassword,acceptTerms:true},{});
  async function issue(userId:string){const token=uid()+uid();await db.query("INSERT INTO password_resets(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",[uid(),userId,hash(token)]);return token}
  const oldTokens=[await issue(owner.user.id),await issue(owner.user.id)];
  const otherToken=await issue(other.user.id);
  const changed=await app.action('changePassword',{currentPassword:initialPassword,password:changedPassword},{token:owner.sessionToken});
  assert.equal(changed.clearSession,true);
  assert.equal(await app.user(owner.sessionToken),null);
  assert.equal((await db.query('SELECT id FROM password_resets WHERE user_id=$1 AND used_at IS NULL',[owner.user.id])).rows.length,0);
  for(const token of oldTokens)await assert.rejects(()=>app.action('resetPassword',{token,password:resetPassword},{}),/Tautan pengaturan ulang tidak valid/);
  const login=await app.action('login',{email:owner.user.email,password:changedPassword},{});
  assert.equal((await app.user(login.sessionToken)).id,owner.user.id);
  assert.equal((await db.query('SELECT used_at FROM password_resets WHERE token_hash=$1',[hash(otherToken)])).rows[0].used_at,null);
  assert.equal((await app.action('resetPassword',{token:otherToken,password:resetPassword},{})).ok,true);
  const freshToken=await issue(owner.user.id);
  assert.equal((await app.action('resetPassword',{token:freshToken,password:resetPassword},{})).ok,true);
  assert.equal(await app.user(login.sessionToken),null);
  const resetLogin=await app.action('login',{email:owner.user.email,password:resetPassword},{});
  assert.equal((await app.user(resetLogin.sessionToken)).id,owner.user.id);
 }finally{await db.close()}
});
