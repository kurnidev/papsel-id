import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend,hash,uid} from '../lib/backend';

test('password reset response never leaks tokens; reset is one-use and invalidates sessions',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const u=await app.action('register',{name:'Account',email:'account@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const known=await app.action('forgotPassword',{email:u.user.email},{});const unknown=await app.action('forgotPassword',{email:'missing@example.test'},{});assert.deepEqual(known,unknown);assert.equal(known.token,undefined);
 assert.equal((await db.query('SELECT token_hash FROM password_resets')).rows.length,0);
 const raw='test-secret-reset-token-32-characters';await db.query("INSERT INTO password_resets(id,user_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')",[uid(),u.user.id,hash(raw)]);
 await app.action('resetPassword',{token:raw,password:'NewPassword!123'},{});assert.equal(await app.user(u.sessionToken),null);
 await assert.rejects(()=>app.action('resetPassword',{token:raw,password:'AnotherPassword!123'},{}),/tidak valid/);
 const login=await app.action('login',{email:u.user.email,password:'NewPassword!123'},{});
 await app.action('updateProfile',{name:'New Name',phone:'08120000000',address:'Merauke'},{token:login.sessionToken});assert.equal((await app.user(login.sessionToken)).name,'New Name');
 await assert.rejects(()=>app.action('changePassword',{currentPassword:'wrong',password:'ThirdPassword!123'},{token:login.sessionToken}),/Kata sandi saat ini/);
 await app.action('changePassword',{currentPassword:'NewPassword!123',password:'ThirdPassword!123'},{token:login.sessionToken});assert.equal(await app.user(login.sessionToken),null);
 }finally{await db.close()}
});

test('verification requires owned private documents; public agents contain no contact PII',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const owner=await app.action('register',{name:'Agent',email:'agent@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const admin=await app.action('register',{name:'Admin',email:'admin@example.test',password:'LongPassword!123',acceptTerms:true},{});await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);
 await db.query("INSERT INTO uploads(id,owner_id,kind,path,name,mime,size) VALUES('doc',$1,'document','private/id.pdf','id.pdf','application/pdf',100)",[owner.user.id]);
 await assert.rejects(()=>app.action('agentApply',{name:'Admin',phone:'081234567890',email:'admin@example.test',locationId:'merauke',documentIds:['doc']},{token:admin.sessionToken}),/Dokumen tidak sah/);
 const a=await app.action('agentApply',{name:'Agent',phone:'081234567890',email:'agent@example.test',locationId:'merauke',documentIds:['doc']},{token:owner.sessionToken});assert.equal((await app.agents()).items.length,0);
 await app.action('moderateAgent',{id:a.id,decision:'approve',reason:'Identitas telah ditinjau'},{token:admin.sessionToken});const list=await app.agents();assert.equal(list.items.length,1);assert.equal(list.items[0].verified,true);assert.equal(list.items[0].phone,undefined);assert.equal(list.items[0].email,undefined);assert.equal((await app.user(owner.sessionToken)).verified,true);
 await app.action('moderateAgent',{id:a.id,decision:'suspend',reason:'Perlu tinjau ulang'},{token:admin.sessionToken});assert.equal((await app.agents()).items.length,0);assert.equal((await app.user(owner.sessionToken)).verified,false);
 }finally{await db.close()}
});
