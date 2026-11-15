import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {listingPayload} from '../components/dashboard/model';
import {propertyRows} from '../lib/listings';

test('owner edit retains private documents and receives the current moderation reason only in scoped DTOs',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const owner=await app.action('register',{name:'Owner',email:'edit-owner@example.test',password:'LongPassword!123',acceptTerms:true},{});
  const admin=await app.action('register',{name:'Admin',email:'edit-admin@example.test',password:'LongPassword!123',acceptTerms:true},{});
  const other=await app.action('register',{name:'Other',email:'edit-other@example.test',password:'LongPassword!123',acceptTerms:true},{});
  await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);
  await db.query("INSERT INTO uploads(id,owner_id,kind,path,name,mime,size) VALUES('retained-doc',$1,'document','.data/private/retained.pdf','sertifikat.pdf','application/pdf',100)",[owner.user.id]);
  const payload={title:'Tanah pekarangan Merauke',category:'Tanah',locationId:'merauke',address:'Merauke',landArea:500,price:400000000,description:'Tanah pekarangan untuk keluarga di Merauke.',certificate:'SHM',documentIds:['retained-doc'],imageIds:[],submit:true,acceptDisclaimer:true};
  const saved=await app.action('saveListing',payload,{token:owner.sessionToken});
  await app.action('moderateListing',{id:saved.property.id,decision:'revision',reason:'Perjelas salinan sertifikat.'},{token:admin.sessionToken});
  const scoped=(await app.dashboard({token:owner.sessionToken})).properties[0] as any;
  assert.equal(scoped.moderationReason,'Perjelas salinan sertifikat.');
  assert.equal(((await app.admin({token:admin.sessionToken})).properties[0] as any).moderationReason,scoped.moderationReason);
  assert.deepEqual(scoped.documentIds,['retained-doc']);
  assert.deepEqual(scoped.documents,[{id:'retained-doc',name:'sertifikat.pdf'}]);
  assert.equal((await app.dashboard({token:other.sessionToken})).properties.length,0);
  await assert.rejects(()=>app.admin({token:other.sessionToken}),/Akses ditolak/);
  const edit=listingPayload({...scoped,acceptDisclaimer:true},true);
  await app.action('saveListing',edit,{token:owner.sessionToken});
  assert.deepEqual((await db.query('SELECT upload_id FROM property_documents WHERE property_id=$1',[saved.property.id])).rows,[{upload_id:'retained-doc'}]);
  assert.equal(((await app.dashboard({token:owner.sessionToken})).properties[0] as any).moderationReason,'');
  await app.action('moderateListing',{id:saved.property.id,decision:'approve',reason:'Informasi diperiksa.'},{token:admin.sessionToken});
  await app.action('moderateListing',{id:saved.property.id,decision:'publish',reason:'Catatan publikasi privat.'},{token:admin.sessionToken});
  await app.action('toggleFavorite',{propertyId:saved.property.id},{token:other.sessionToken});
  const publicDtos=[(await app.properties()).items[0],(await propertyRows(app,'p.id=$1',[saved.property.id]))[0],(await app.dashboard({token:other.sessionToken})).favorites[0]];
  for(const dto of publicDtos)for(const field of ['documentIds','documents','moderationReason'])assert.equal(Object.hasOwn(dto,field),false,field+' must stay private');
  await app.action('saveListing',{...edit,documentIds:[]},{token:owner.sessionToken});
  assert.deepEqual((await db.query('SELECT upload_id FROM property_documents WHERE property_id=$1',[saved.property.id])).rows,[]);
 }finally{await db.close()}
});

test('listing documents appear only in owner/admin scoped payload and cannot be substituted',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const u=await app.action('register',{name:'Owner',email:'owner@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const a=await app.action('register',{name:'Admin',email:'admin@example.test',password:'LongPassword!123',acceptTerms:true},{});await db.query("UPDATE users SET role='admin' WHERE id=$1",[a.user.id]);
 await db.query("INSERT INTO uploads(id,owner_id,kind,path,name,mime,size) VALUES('doc',$1,'document','.data/private/doc.pdf','dokumen.pdf','application/pdf',100)",[u.user.id]);
 const payload={title:'Tanah pekarangan Merauke',category:'Tanah',locationId:'merauke',address:'Merauke',landArea:500,price:400000000,description:'Tanah pekarangan untuk keluarga di Merauke.',certificate:'SHM',documentIds:['doc'],imageIds:[],submit:true,acceptDisclaimer:true};
 await assert.rejects(()=>app.action('saveListing',payload,{token:a.sessionToken}),/Berkas tidak sah/);
 const p=await app.action('saveListing',payload,{token:u.sessionToken});
 assert.deepEqual(((await app.dashboard({token:u.sessionToken})).properties[0] as any).documentIds,['doc']);
 assert.deepEqual(((await app.admin({token:a.sessionToken})).properties[0] as any).documents[0].id,'doc');
 await app.action('moderateListing',{id:p.property.id,decision:'approve',reason:''},{token:a.sessionToken});await app.action('moderateListing',{id:p.property.id,decision:'publish',reason:''},{token:a.sessionToken});
 assert.equal(((await app.properties({})).items[0] as any).documentIds,undefined);
 }finally{await db.close()}
});
