import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

test('centralized inquiry contacts stay private until forwarded; actual views and favorites aggregate per owner',async()=>{
 const db=await createDatabase({memory:true}); const app=new Backend(db);
 try{
 const owner=await app.action('register',{name:'Owner',email:'owner@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const other=await app.action('register',{name:'Other',email:'other@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const admin=await app.action('register',{name:'Admin',email:'admin@example.test',password:'LongPassword!123',acceptTerms:true},{});
 await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);
 await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status) VALUES('p1',$1,'p1','Tanah contoh','Tanah','merauke','Merauke',500,300000000,'Contoh keterangan properti','SHM','Aspal','published')",[owner.user.id]);
 const inquiry=await app.action('inquiry',{propertyId:'p1',name:'Calon Pembeli',email:'buyer@example.test',phone:'081234567890',message:'Saya tertarik, mohon informasi lanjutan.',acceptDisclaimer:true},{});
 assert.ok(inquiry.id);
 await app.action('trackView',{propertyId:'p1'},{rateKey:'visitor-a'});
 await app.action('trackView',{propertyId:'p1'},{rateKey:'visitor-a'});
 assert.equal((await app.action('toggleFavorite',{propertyId:'p1'},{token:other.sessionToken})).saved,true);
 let own=await app.dashboard({token:owner.sessionToken}); assert.equal(own.stats.totalViews,1);assert.equal(own.stats.totalFavorites,1);assert.equal(own.inquiries.length,0);
 const adm=await app.admin({token:admin.sessionToken});assert.equal(adm.inquiries[0].email,'buyer@example.test');
 await app.action('updateInquiry',{id:inquiry.id,status:'forwarded',notes:'Internal note'},{token:admin.sessionToken});
 own=await app.dashboard({token:owner.sessionToken});assert.equal(own.inquiries.length,1);assert.equal(own.inquiries[0].notes,undefined);
 assert.equal((await app.dashboard({token:other.sessionToken})).properties.length,0);
 assert.equal((await app.dashboard({token:other.sessionToken})).inquiries.length,0);
 await assert.rejects(()=>app.admin({token:other.sessionToken}),/Akses ditolak/);
 assert.equal((await app.dashboard({token:owner.sessionToken},{from:'2099-01-01'})).stats.totalViews,0);
 }finally{await db.close()}
});
