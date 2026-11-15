import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

test('listing submission remains private until separate admin approval and publication; owners cannot self-publish',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const a=await app.action('register',{name:'Owner',email:'a@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const b=await app.action('register',{name:'Admin',email:'b@example.test',password:'LongPassword!123',acceptTerms:true},{});
 await db.query("UPDATE users SET role='admin' WHERE id=$1",[b.user.id]);
 const loc=(await db.query("SELECT id FROM locations WHERE type='regency' LIMIT 1")).rows[0].id;
 const saved=await app.action('saveListing',{title:'Tanah Merauke untuk keluarga',category:'Tanah',locationId:loc,address:'Merauke',landArea:400,price:200000000,description:'Tanah luas di Merauke untuk hunian keluarga.',certificate:'SHM',roadAccess:'Jalan aspal',facilities:[],details:{},imageIds:[],documentIds:[],submit:true,acceptDisclaimer:true},{token:a.sessionToken});
 assert.equal(saved.property.status,'pending_review');assert.equal((await app.properties({})).total,0);
 await assert.rejects(()=>app.action('moderateListing',{id:saved.property.id,decision:'publish',reason:''},{token:a.sessionToken}),/Akses ditolak/);
 await assert.rejects(()=>app.action('moderateListing',{id:saved.property.id,decision:'publish',reason:''},{token:b.sessionToken}),/disetujui/);
 await app.action('moderateListing',{id:saved.property.id,decision:'approve',reason:'Sesuai informasi'},{token:b.sessionToken});
 await app.action('moderateListing',{id:saved.property.id,decision:'publish',reason:'Publikasi'},{token:b.sessionToken});
 assert.equal((await app.properties({q:'keluarga',minArea:'300'})).total,1);
 assert.equal((await app.properties({minPrice:'300000000'})).total,0);
 await assert.rejects(()=>app.action('saveListing',{id:saved.property.id,title:'Mencuri iklan'},{token:b.sessionToken}),/pemilik/);
 await app.action('listingAction',{id:saved.property.id,operation:'activate'},{token:a.sessionToken});
 assert.equal((await app.properties({status:'pending_review'})).total,0);
 assert.ok((await db.query('SELECT * FROM moderation_logs')).rows.length>=4);
 }finally{await db.close()}
});
