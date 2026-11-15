import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {readLimitedBody,context} from '../lib/http';

test('bcrypt byte limit is enforced; malformed moderation/config remain safe; rate keys cannot rotate with user agent',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 await assert.rejects(()=>app.action('register',{name:'Unicode',email:'unicode@example.test',password:'é'.repeat(40),acceptTerms:true},{}),/72/);
 const a=new Request('http://localhost/api/action',{headers:{'user-agent':'one'}}),b=new Request('http://localhost/api/action',{headers:{'user-agent':'two'}});assert.equal(context(a).rateKey,context(b).rateKey);
 await assert.rejects(()=>readLimitedBody(new Request('http://localhost/api/upload',{method:'POST',body:'too large'}),3),/besar/);
 const user=await app.action('register',{name:'Admin',email:'admin@example.test',password:'LongPassword!123',acceptTerms:true},{});await db.query("UPDATE users SET role='admin' WHERE id=$1",[user.user.id]);
 await assert.rejects(()=>app.action('saveSettings',{settings:{faq:'[bad json'}},{token:user.sessionToken}),/JSON/);
 const before=(await app.db.query('SELECT value FROM system_settings WHERE key=$1',['siteName'])).rows[0].value;
 await assert.rejects(()=>app.action('saveSettings',{settings:{siteName:'Changed',featuredProperties:'[bad'}},{token:user.sessionToken}),/JSON/);
 assert.equal((await app.db.query('SELECT value FROM system_settings WHERE key=$1',['siteName'])).rows[0].value,before);
 }finally{await db.close()}
});
