import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

async function fixture(){
 const db=await createDatabase({memory:true});const app=new Backend(db);
 const register=(name:string)=>app.action('register',{name,email:`${name}@example.test`,password:'LongPassword!123',acceptTerms:true},{});
 const owner=await register('Owner'),viewer=await register('Viewer'),admin=await register('Admin');
 await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);
 const insert=async(id:string,ownerId=owner.user.id)=>db.query(`INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,location_precision,latitude,longitude,boundary,details) VALUES($1,$2,$1,$1,'Tanah','merauke','Alamat',10000,1200,'Deskripsi tanah untuk pengujian','SHM','Aspal','published','approximate',-8.12345,140.12345,'[[-8.12345,140.12345],[-8.12445,140.12345],[-8.12445,140.12445]]','{"surveyMeetingPoint":"PRIVATE MEETING"}')`,[id,ownerId]);
 return {db,app,owner,viewer,admin,insert};
}

test('public operations reject expired, suspended, deleted and nonpublished listings without analytics writes',async()=>{
 const {db,app,owner,viewer,insert}=await fixture();
 try{
  for(const id of ['expired','suspended','deleted','draft','sold','rented','legacy','future'])await insert(id);
  for(const status of ['sold','rented'])await db.query('UPDATE properties SET status=$1 WHERE id=$1',[status]);
  await db.query("UPDATE properties SET expires_at=now()-interval '1 second' WHERE id='expired'");
  await db.query("UPDATE properties SET deleted_at=now() WHERE id='deleted'");
  await db.query("UPDATE properties SET status='draft' WHERE id='draft'");
  await db.query("UPDATE properties SET owner_id=$1 WHERE id='suspended'",[viewer.user.id]);
  await db.query('UPDATE users SET suspended=true WHERE id=$1',[viewer.user.id]);
  await db.query("UPDATE properties SET expires_at=now()+interval '1 day' WHERE id='future'");
  const inquiry={name:'Interested buyer',email:'buyer@example.test',phone:'08123456789',message:'Please provide further information.',acceptDisclaimer:true};
  for(const propertyId of ['expired','suspended','deleted','draft','sold','rented','missing']){
   for(const [action,payload] of [['inquiry',inquiry],['reportListing',{reason:'Incorrect listing information'}],['toggleFavorite',{}]] as const){
    await assert.rejects(()=>app.action(action,{...payload,propertyId},{token:owner.sessionToken}),error=>(error as any).status===404,`${action}: ${propertyId}`);
   }
   await app.action('trackView',{propertyId},{rateKey:propertyId});
   await app.action('trackPage',{path:`/properti/${propertyId}`},{rateKey:propertyId});
  }
  assert.equal((await db.query('SELECT count(*)::int AS n FROM analytics_events')).rows[0].n,0);
  for(const propertyId of ['legacy','future']){
   await app.action('inquiry',{...inquiry,propertyId},{});
   await app.action('reportListing',{reason:'Please review this information',propertyId},{});
   assert.equal((await app.action('toggleFavorite',{propertyId},{token:owner.sessionToken})).saved,true);
   await app.action('trackView',{propertyId},{rateKey:propertyId});
   await app.action('trackPage',{path:`/properti/${propertyId}`},{rateKey:propertyId});
  }
  assert.equal((await db.query('SELECT count(*)::int AS n FROM analytics_events')).rows[0].n,4);
 }finally{await db.close()}
});

test('dashboard mounts owner-scoped expiry reminders without writes or inactive inventory',async()=>{
 const {db,app,owner,viewer,insert}=await fixture();
 try{
  for(const id of ['expired','soon','later','legacy','inactive','sold','rented','deleted','other'])await insert(id,id==='other'?viewer.user.id:owner.user.id);
  await db.query("UPDATE properties SET expires_at=now()-interval '1 day' WHERE id IN ('expired','inactive','sold','rented','deleted','other')");
  await db.query("UPDATE properties SET expires_at=now()+interval '6 days' WHERE id='soon'");
  await db.query("UPDATE properties SET expires_at=now()+interval '8 days' WHERE id='later'");
  for(const status of ['inactive','sold','rented'])await db.query('UPDATE properties SET status=$1 WHERE id=$1',[status]);
  await db.query("UPDATE properties SET deleted_at=now() WHERE id='deleted'");
  const notificationsBefore=(await db.query('SELECT count(*)::int AS n FROM notifications')).rows[0].n;
  const data=await app.dashboard({token:owner.sessionToken});
  assert.ok(Array.isArray(data.expiryReminders),'dashboard must expose the account reminder DTO');
  assert.deepEqual(data.expiryReminders.map((r:any)=>[r.propertyId,r.title,r.expired]),[['expired','expired',true],['soon','soon',false]]);
  for(const reminder of data.expiryReminders)assert.equal(new Date(reminder.expiresAt).toISOString(),reminder.expiresAt);
  assert.deepEqual((await app.dashboard({token:viewer.sessionToken})).expiryReminders.map((r:any)=>r.propertyId),['other']);
  assert.deepEqual((await app.dashboard({token:owner.sessionToken})).expiryReminders,data.expiryReminders);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM notifications')).rows[0].n,notificationsBefore);
 }finally{await db.close()}
});

test('owner and staff inventories retain expired exact locations while favorites and active totals use public availability',async()=>{
 const {db,app,owner,viewer,admin,insert}=await fixture();
 try{
  for(const id of ['expired','suspended','deleted','draft','sold','rented','legacy','future'])await insert(id);
  for(const status of ['sold','rented'])await db.query('UPDATE properties SET status=$1 WHERE id=$1',[status]);
  await db.query("UPDATE properties SET expires_at=now()-interval '1 second' WHERE id='expired'");
  await db.query("UPDATE properties SET deleted_at=now() WHERE id='deleted'");
  await db.query("UPDATE properties SET status='draft' WHERE id='draft'");
  await db.query("UPDATE properties SET owner_id=$1 WHERE id='suspended'",[admin.user.id]);
  await db.query('UPDATE users SET suspended=true WHERE id=$1',[admin.user.id]);
  await db.query("UPDATE properties SET expires_at=now()+interval '1 day' WHERE id='future'");
  await db.query('INSERT INTO favorites(user_id,property_id) SELECT $1,id FROM properties',[viewer.user.id]);
  const own=await app.dashboard({token:owner.sessionToken});
  assert.ok(own.properties.some((p:any)=>p.id==='expired'));
  const ownedExpired=own.properties.find((p:any)=>p.id==='expired');assert.ok(ownedExpired);
  assert.equal(ownedExpired.latitude,-8.12345);
  assert.equal(ownedExpired.details.surveyMeetingPoint,'PRIVATE MEETING');
  assert.equal(own.stats.totalListings,6);assert.equal(own.stats.activeListings,2);
  const saved=await app.dashboard({token:viewer.sessionToken});
  assert.deepEqual(saved.favorites.map((p:any)=>p.id).sort(),['future','legacy']);
  for(const p of saved.favorites){assert.equal(p.latitude,-8.12);assert.deepEqual(p.boundary,[]);assert.equal(p.details.surveyMeetingPoint,undefined)}
  await db.query('UPDATE users SET suspended=false WHERE id=$1',[admin.user.id]);
  for(const role of ['admin','moderator']){
   await db.query('UPDATE users SET role=$2 WHERE id=$1',[admin.user.id,role]);
   const inventory=await app.admin({token:admin.sessionToken});
   const expired=inventory.properties.find((p:any)=>p.id==='expired');
   assert.ok(expired,`${role} must retain expired inventory`);assert.equal(expired.latitude,-8.12345);assert.equal(expired.boundary.length,3);assert.equal(expired.details.surveyMeetingPoint,'PRIVATE MEETING');
   assert.equal(inventory.stats.activeListings,3);
  }
  await assert.rejects(()=>app.admin({token:viewer.sessionToken}),error=>(error as any).status===403);
 }finally{await db.close()}
});