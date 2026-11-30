import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Backend} from '../lib/backend';
import {createDatabase,type Database} from '../lib/db';

const payload={title:'Replacement land listing',category:'Tanah',locationId:'merauke',address:'Merauke',landArea:400,price:200000000,description:'Replacement content that has not been reviewed.',certificate:'SHM',roadAccess:'Jalan aspal',facilities:[],details:{},imageIds:[],documentIds:[],submit:false,acceptDisclaimer:true};

// Only gate transaction scheduling; all reads, writes, locks, and rollbacks use real in-memory PostgreSQL.
function deferred(){let resolve!:()=>void;const promise=new Promise<void>(done=>{resolve=done});return {promise,resolve}}
function pauseNextTransaction(db:Database){
 const entered=deferred(),resume=deferred();let paused=false;
 const connection:Database={...db,transaction:async fn=>{
  if(!paused){paused=true;entered.resolve();await resume.promise}
  return db.transaction(fn);
 }};
 return {app:new Backend(connection),entered:entered.promise,resume:resume.resolve};
}
async function setup(){
 const db=await createDatabase({memory:true});const app=new Backend(db);
 for(const [id,role] of [['owner','advertiser'],['admin','admin']])await db.query('INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$1,$2,$3,$4)',[id,`${id}@example.test`,'not-a-live-password',role]);
 const owner={token:await app.session('owner')},admin={token:await app.session('admin')};
 await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status) VALUES('race-land','owner','race-land','Reviewed land listing','Tanah','merauke','Merauke',400,200000000,'The original reviewed listing content.','SHM','Jalan aspal','approved')");
 return {db,app,owner,admin};
}

test('a paused owner save uses the published status when resuming after moderation',{timeout:15000},async()=>{
 const {db,app,owner,admin}=await setup();const paused=pauseNextTransaction(db);
 try{
  const save=paused.app.action('saveListing',{...payload,id:'race-land'},owner);
  await paused.entered;
  await app.action('moderateListing',{id:'race-land',decision:'publish',reason:'Reviewed original'},admin);
  paused.resume();
  assert.equal((await save).property.status,'pending_review');
  assert.deepEqual((await db.query("SELECT from_status,to_status FROM moderation_logs WHERE to_status='submitted'")).rows,[{from_status:'published',to_status:'submitted'}]);
  assert.equal((await app.properties()).total,0);
 }finally{paused.resume();await db.close()}
});

test('a paused owner status change logs the freshly locked moderation status',{timeout:15000},async()=>{
 const {db,app,owner,admin}=await setup();const paused=pauseNextTransaction(db);
 try{
  const change=paused.app.action('listingAction',{id:'race-land',operation:'deactivate'},owner);
  await paused.entered;
  await app.action('moderateListing',{id:'race-land',decision:'publish',reason:'Reviewed original'},admin);
  paused.resume();await change;
  assert.deepEqual((await db.query("SELECT from_status,to_status FROM moderation_logs WHERE reason='deactivate'")).rows,[{from_status:'published',to_status:'inactive'}]);
 }finally{paused.resume();await db.close()}
});

test('a paused publish cannot publish an owner replacement saved as draft',{timeout:15000},async()=>{
 const {db,app,owner,admin}=await setup();const paused=pauseNextTransaction(db);
 try{
  const publish=paused.app.action('moderateListing',{id:'race-land',decision:'publish',reason:'Reviewed original'},admin);
  const rejected=assert.rejects(publish,/disetujui/);
  await paused.entered;
  const saved=await app.action('saveListing',{...payload,id:'race-land'},owner);
  assert.equal(saved.property.status,'draft');
  const effectsBefore=(await db.query('SELECT (SELECT count(*) FROM moderation_logs) AS logs,(SELECT count(*) FROM notifications) AS notifications,(SELECT count(*) FROM audit_logs) AS audits')).rows[0];
  paused.resume();
  await rejected;
  const row=(await db.query("SELECT title,status,published_at FROM properties WHERE id='race-land'")).rows[0];
  assert.deepEqual(row,{title:payload.title,status:'draft',published_at:null});
  assert.deepEqual((await db.query('SELECT (SELECT count(*) FROM moderation_logs) AS logs,(SELECT count(*) FROM notifications) AS notifications,(SELECT count(*) FROM audit_logs) AS audits')).rows[0],effectsBefore);
  assert.equal((await app.properties()).items.length,0);
 }finally{paused.resume();await db.close()}
});
