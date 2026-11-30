import {test} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {Backend,ApiError,hash} from '../lib/backend';
import {createDatabase,type Database} from '../lib/db';

// Gate BEFORE entering PGlite's serialized transaction queue; every query is real.
function beforeTransaction(db:Database,before:()=>Promise<void>):Database{
 return {...db,transaction:async fn=>{await before();return db.transaction(fn)}};
}
const input={title:'Replacement land listing',category:'Tanah',locationId:'merauke',address:'Merauke',landArea:400,price:200000000,description:'Replacement content that has not been reviewed.',certificate:'SHM',roadAccess:'Jalan aspal',facilities:[],imageIds:[],documentIds:[],submit:false,acceptDisclaimer:true};
async function setup(){
 const db=await createDatabase({memory:true});const app=new Backend(db);
 await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES('owner','Owner','owner@example.test','unused','advertiser'),('admin','Admin','admin@example.test','unused','admin')");
 await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status) VALUES('land','owner','land','Reviewed land listing','Tanah','merauke','Merauke',400,200000000,'Original reviewed listing content.','SHM','Jalan aspal','approved')");
 return {db,app};
}
async function invalidate(db:Database,id:string,token:string,change:string){
 if(change==='demoted')await db.query("UPDATE users SET role='user' WHERE id=$1",[id]);
 else if(change==='suspended')await db.query('UPDATE users SET suspended=true WHERE id=$1',[id]);
 else if(change==='revoked')await db.query('DELETE FROM sessions WHERE token_hash=$1',[hash(token)]);
 else await db.query("UPDATE sessions SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",[hash(token)]);
}
async function survey(db:Database){
 await db.query("INSERT INTO survey_requests(id,property_id,user_id,name,email,phone,message,scheduled_at,time_zone,consent_at,consent_version) VALUES('survey','land','owner','Owner','owner@example.test','0812345678','Visit',now()+interval '1 day','Asia/Jayapura',now(),'survey-v1')");
}
async function listingState(db:Database){
 const state:Record<string,unknown>={};
 for(const table of ['properties','property_images','property_documents','moderation_logs','notifications','audit_logs'])state[table]=(await db.query(`SELECT * FROM ${table} ORDER BY 1`)).rows;
 return state;
}
for(const role of ['super_admin','admin','moderator']){
 test(`current ${role} can moderate and update a survey with user-before-session row locks`,async()=>{
  const {db,app}=await setup();
  try{
   await db.query('UPDATE users SET role=$1 WHERE id=$2',[role,'admin']);await survey(db);
   const token=await app.session('admin');let locks:string[]=[];
   const locked=new Backend({...db,transaction:fn=>db.transaction(async tx=>fn({...tx,query:async(sql,params)=>{
    if(/\bFOR UPDATE\b/i.test(sql)&&(/FROM users/i.test(sql)||/FROM sessions/i.test(sql))){
     assert.match(JSON.stringify((await tx.query(`EXPLAIN (FORMAT JSON) ${sql}`,params)).rows),/LockRows/);
     if(/FROM users/i.test(sql)){assert.deepEqual(params,['admin']);locks.push('user')}
     else{assert.deepEqual(params,[hash(token),'admin']);locks.push('session')}
    }
    if(/^(UPDATE properties|UPDATE survey_requests|INSERT INTO audit_logs|INSERT INTO notifications|INSERT INTO moderation_logs)/i.test(sql))assert.deepEqual(locks,['user','session']);
    return tx.query(sql,params);
   }}))});
   await locked.action('moderateListing',{id:'land',decision:'publish',reason:'Reviewed'},{token});
   assert.deepEqual(locks,['user','session']);locks=[];
   await locked.action('updateSurvey',{id:'survey',status:'confirmed',notes:'Private notes',forward:true},{token});
   assert.deepEqual(locks,['user','session']);
   assert.equal((await db.query("SELECT status FROM properties WHERE id='land'")).rows[0].status,'published');
   const row=(await db.query("SELECT status,notes,forwarded_to,forwarded_at IS NOT NULL AS forwarded FROM survey_requests WHERE id='survey'")).rows[0];
   assert.deepEqual(row,{status:'confirmed',notes:'Private notes',forwarded_to:'owner',forwarded:true});
  }finally{await db.close()}
 });
}
for(const change of ['revoked','expired']){
 test(`password change rejects ${change} initiating session with zero credential reset audit notification or sibling-session effects`,async()=>{
  const {db,app}=await setup();
  try{
   await db.query('UPDATE users SET password_hash=$1 WHERE id=$2',[await bcrypt.hash('original-password',4),'owner']);
   const token=await app.session('owner');await app.session('owner');
   await db.query("INSERT INTO password_resets(id,user_id,token_hash,expires_at) VALUES('reset','owner',$1,now()+interval '1 hour')",[hash('reset-token')]);
   const before=(await db.query("SELECT password_hash FROM users WHERE id='owner'")).rows;
   const resets=(await db.query('SELECT * FROM password_resets')).rows,effects=await listingState(db);
   let sessions:unknown;
   const gated=new Backend(beforeTransaction(db,async()=>{await invalidate(db,'owner',token,change);sessions=(await db.query('SELECT * FROM sessions ORDER BY id')).rows}));
   await assert.rejects(()=>gated.action('changePassword',{currentPassword:'original-password',password:'replacement-password'},{token}),(error:unknown)=>error instanceof ApiError&&error.status===401);
   assert.deepEqual((await db.query("SELECT password_hash FROM users WHERE id='owner'")).rows,before);
   assert.deepEqual((await db.query('SELECT * FROM password_resets')).rows,resets);
   assert.deepEqual((await db.query('SELECT * FROM sessions ORDER BY id')).rows,sessions);
   assert.deepEqual(await listingState(db),effects);
  }finally{await db.close()}
 });
}
for(const change of ['demoted','suspended','revoked','expired']){
 test(`survey update rejects ${change} actor without status notes forwarding or audit effects`,async()=>{
  const {db,app}=await setup();
  try{
   await survey(db);const token=await app.session('admin');
   const before=(await db.query('SELECT * FROM survey_requests')).rows, effects=await listingState(db);
   const gated=new Backend(beforeTransaction(db,()=>invalidate(db,'admin',token,change)));
   await assert.rejects(()=>gated.action('updateSurvey',{id:'survey',status:'confirmed',notes:'Private notes',forward:true},{token}),(error:unknown)=>error instanceof ApiError&&error.status===(change==='demoted'?403:401));
   assert.deepEqual((await db.query('SELECT * FROM survey_requests')).rows,before);
   assert.deepEqual(await listingState(db),effects);
  }finally{await db.close()}
 });
}
for(const mutation of ['moderate','save','create','confirm','status'] as const){
 for(const change of mutation==='moderate'?['demoted','suspended','revoked','expired']:['suspended','revoked','expired']){
  test(`listing ${mutation} rejects ${change} actor at transaction time without effects`,async()=>{
   const {db,app}=await setup();
   try{
    const id=mutation==='moderate'?'admin':'owner',token=await app.session(id),before=await listingState(db);
    const gated=new Backend(beforeTransaction(db,()=>invalidate(db,id,token,change)));
    const action=mutation==='moderate'?'moderateListing':mutation==='save'||mutation==='create'?'saveListing':'listingAction';
    const payload=mutation==='moderate'?{id:'land',decision:'publish',reason:'Reviewed'}:mutation==='save'||mutation==='create'?{...input,...(mutation==='save'?{id:'land'}:{})}:{id:'land',operation:mutation==='confirm'?'confirmAvailability':'deactivate'};
    await assert.rejects(()=>gated.action(action,payload,{token}),(error:unknown)=>error instanceof ApiError&&error.status===(change==='demoted'?403:401));
    assert.deepEqual(await listingState(db),before);
   }finally{await db.close()}
  });
 }
}
