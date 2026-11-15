import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

test('registration persists hashed password, opaque session and forbids role escalation', async()=>{
 const db=await createDatabase({memory:true}); const app=new Backend(db);
 try {
 const result=await app.action('register',{name:'Pemilik Satu',email:'owner@example.test',password:'StrongPass!123',acceptTerms:true,role:'super_admin'},{});
 assert.equal(result.user.role,'user'); assert.ok(result.sessionToken);
 const rows=await db.query('select password_hash from users'); assert.notEqual(rows.rows[0].password_hash,'StrongPass!123');
 assert.equal((await app.user(result.sessionToken)).email,'owner@example.test');
 await assert.rejects(()=>app.action('login',{email:'owner@example.test',password:'wrong'},{}),/Email atau kata sandi/);
 const login=await app.action('login',{email:'owner@example.test',password:'StrongPass!123'},{}); assert.ok(login.sessionToken);
 await app.action('logout',{}, {token:login.sessionToken}); assert.equal(await app.user(login.sessionToken),null);
 } finally {await db.close();}
});
