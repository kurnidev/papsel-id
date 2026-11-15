import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

test('inquiry forwarding has consent and actor history; moderator sees no global logs and reports redact buyer PII',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const owner=await app.action('register',{name:'Owner',email:'owner@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const admin=await app.action('register',{name:'Admin',email:'admin@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const mod=await app.action('register',{name:'Moderator',email:'mod@example.test',password:'LongPassword!123',acceptTerms:true},{});
 await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);await db.query("UPDATE users SET role='moderator' WHERE id=$1",[mod.user.id]);
 await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status) VALUES('p1',$1,'p1','Tanah contoh','Tanah','merauke','Merauke',500,300000000,'Contoh keterangan properti','SHM','Aspal','published')",[owner.user.id]);
 const i=await app.action('inquiry',{propertyId:'p1',name:'Buyer',email:'private@example.test',phone:'081234567890',message:'Saya tertarik pada properti ini',acceptDisclaimer:true},{});
 const stored=(await db.query('SELECT consent_at,consent_version FROM inquiries WHERE id=$1',[i.id])).rows[0];assert.ok(stored.consent_at);assert.ok(stored.consent_version);
 await app.action('updateInquiry',{id:i.id,status:'forwarded',notes:'Confidential'},{token:admin.sessionToken});
 const history=(await db.query('SELECT actor_id FROM inquiry_forwardings WHERE inquiry_id=$1',[i.id])).rows;assert.equal(history[0].actor_id,admin.user.id);
 const ownerData=await app.dashboard({token:owner.sessionToken});assert.equal(ownerData.inquiries[0].email,undefined);assert.equal(ownerData.inquiries[0].phone,undefined);assert.equal(ownerData.inquiries[0].notes,undefined);
 assert.equal((await app.admin({token:mod.sessionToken})).logs.length,0);
 await assert.rejects(()=>app.action('saveSettings',{settings:{MAIL_HTTP_TOKEN:'leak'}},{token:admin.sessionToken}),/Pengaturan tidak diizinkan/);
 }finally{await db.close()}
});
