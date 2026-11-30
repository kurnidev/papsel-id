import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

async function setup(){
 const db=await createDatabase({memory:true});const app=new Backend(db);
 for(const [id,role] of [['buyer','user'],['other','user'],['owner','advertiser'],['admin','admin'],['moderator','moderator']])await db.query('INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$1,$2,$3,$4)',[id,`${id}@example.test`,'not-a-live-password',role]);
 const contexts=Object.fromEntries(await Promise.all(['buyer','other','owner','admin','moderator'].map(async id=>[id,{token:await app.session(id)}])));
 return {db,app,contexts};
}
async function addProperty(db:Awaited<ReturnType<typeof createDatabase>>,id:string,status='published',extra=''){
 await db.query(`INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,published_at) VALUES($1,'owner',$1,$2,'Tanah','merauke','Merauke',200,500,'Suitable agricultural property','SHM','Road',$3,now())`,[id,`Land ${id}`,status]);
 if(extra)await db.query(`UPDATE properties SET ${extra} WHERE id=$1`,[id]);
}
async function workflows(){const mod=await import('../lib/property-workflows').catch(()=>null);assert.ok(mod?.workflowActions,'workflowActions must implement saved searches');assert.ok(mod?.workflowData,'workflowData must expose account-scoped workflows');return mod!}

test('saved search persists only allowlisted filters and scopes updates/deletes to the authenticated owner',async()=>{
 const {workflowActions,workflowData}=await workflows();const {db,app,contexts:c}=await setup();
 try{
 const result=await workflowActions(app,'saveSearch',{name:'Land near Merauke',filters:{category:'Tanah',regency:'merauke',minArea:'100'},ownerId:'other',emailNotifications:false},c.buyer);
 const own=await workflowData(app,c.buyer);assert.equal(own.savedSearches.length,1);assert.equal(own.savedSearches[0].id,result.id);assert.equal(own.savedSearches[0].emailStatus,'not_configured');assert.deepEqual(own.savedSearches[0].filters,{category:'Tanah',regency:'merauke',minArea:'100'});
 assert.equal((await workflowData(app,c.other)).savedSearches.length,0);
 await assert.rejects(()=>workflowActions(app,'saveSearch',{id:result.id,name:'stolen',filters:{}},c.other),/tidak ditemukan/);
 await assert.rejects(()=>workflowActions(app,'deleteSavedSearch',{id:result.id},c.other),/tidak ditemukan/);
 await workflowActions(app,'saveSearch',{id:result.id,name:'Updated',filters:{category:'Sawah'}},c.buyer);
 assert.equal((await workflowData(app,c.buyer)).savedSearches[0].name,'Updated');
 await workflowActions(app,'deleteSavedSearch',{id:result.id},c.buyer);assert.equal((await workflowData(app,c.buyer)).savedSearches.length,0);
 await assert.rejects(()=>workflowActions(app,'saveSearch',{name:'Private',filters:{status:'draft'}},c.buyer));
 await assert.rejects(()=>workflowActions(app,'saveSearch',{name:'Email',filters:{},emailNotifications:true},c.buyer),/Email/);
 await assert.rejects(()=>workflowData(app,{}),/masuk/);
 }finally{await db.close()}
});

test('saved searches reject unusable numeric ranges before persistence and match beyond the public first page',async()=>{
 const {workflowActions,workflowData}=await workflows();const {db,app,contexts:c}=await setup();
 try{
 for(const filters of [{minPrice:'9'.repeat(400)},{minArea:'1000000000000001'},{minPrice:'2',maxPrice:'1'},{minArea:'20',maxArea:'10'},{page:'1'},{category:'invalid'},{transactionType:'invalid'},{transactionType:'sale',rentalPeriod:'month'},{transactionType:'rent',maxPrice:'100'}])await assert.rejects(()=>workflowActions(app,'saveSearch',{name:'Invalid search',filters},c.buyer));
 assert.equal((await workflowData(app,c.buyer)).savedSearches.length,0);
 await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,published_at) SELECT 'bulk-'||i,'owner','bulk-'||i,'Bulk property '||i,'Tanah','merauke','Merauke',200,500,'Public listing for paging','SHM','Road','published',now() FROM generate_series(1,105) AS i");
 await workflowActions(app,'saveSearch',{name:'All public properties',filters:{}},c.buyer);
 const first=await workflowData(app,c.buyer),second=await workflowData(app,c.buyer);assert.equal(first.searchMatches.length,105);assert.equal(new Set(first.searchMatches.map(m=>m.propertyId)).size,105);assert.deepEqual(first.searchMatches,second.searchMatches);
 }finally{await db.close()}
});

test('survey requests require consent and future offset-bearing time, remain scoped, and staff alone can forward or change status',async()=>{
 const {workflowActions,workflowData}=await workflows();const {db,app,contexts:c}=await setup();
 try{
 await addProperty(db,'survey-land');await addProperty(db,'private-land','draft');await addProperty(db,'old-land','published',"expires_at=now()-interval '1 day'");
 const scheduledAt=new Date(Date.now()+86400000).toISOString();const payload={propertyId:'survey-land',scheduledAt,timeZone:'Asia/Jayapura',name:'Buyer Name',email:'buyer@example.test',phone:'+62812345678',message:'Please arrange a survey',consent:true};
 for(const invalid of [{consent:false},{scheduledAt:'2000-01-01T12:00:00+09:00'},{scheduledAt:'2099-01-01T12:00:00+09:00'},{scheduledAt:'2029-01-01T12:00'},{timeZone:'UTC'},{propertyId:'private-land'},{propertyId:'old-land'}])await assert.rejects(()=>workflowActions(app,'requestSurvey',{...payload,...invalid},c.buyer));
 const request=await workflowActions(app,'requestSurvey',{...payload,userId:'other',status:'completed',notes:'Injected private note',forwarded:true},c.buyer);
 let data=await workflowData(app,c.buyer);assert.equal(data.surveyRequests.length,1);assert.equal(data.surveyRequests[0].status,'requested');assert.equal(data.surveyRequests[0].scheduledAt,scheduledAt);assert.equal(data.surveyRequests[0].timeZone,'Asia/Jayapura');assert.equal(data.surveyRequests[0].propertyTitle,'Land survey-land');assert.ok(!('notes' in data.surveyRequests[0]));
 assert.equal((await workflowData(app,c.other)).surveyRequests.length,0);assert.equal((await workflowData(app,c.owner)).surveyRequests.length,0);
 await assert.rejects(()=>workflowActions(app,'updateSurvey',{id:request.id,status:'confirmed'},c.buyer),/Akses/);
 await workflowActions(app,'updateSurvey',{id:request.id,status:'confirmed',notes:'Internal assessment',forward:true},c.moderator);
 const owner=(await workflowData(app,c.owner)).surveyRequests[0];assert.equal(owner.status,'confirmed');assert.equal(owner.forwarded,true);assert.ok(!('notes' in owner));assert.ok(!('email' in owner));assert.ok(!('phone' in owner));assert.ok(!('message' in owner));
 const admin=(await workflowData(app,c.admin)).surveyRequests[0];assert.equal(admin.notes,'Internal assessment');assert.equal(admin.email,payload.email);assert.equal(admin.phone,payload.phone);
 assert.ok(!JSON.stringify((await workflowData(app,c.buyer)).surveyRequests).includes('Internal assessment'));
 await workflowActions(app,'updateSurvey',{id:request.id,status:'completed'},c.admin);assert.equal((await workflowData(app,c.buyer)).surveyRequests[0].status,'completed');
 await assert.rejects(()=>workflowActions(app,'updateSurvey',{id:request.id,status:'confirmed'},c.admin),/Status/);
 const second=await workflowActions(app,'requestSurvey',payload,c.buyer);await workflowActions(app,'updateSurvey',{id:second.id,status:'cancelled'},c.admin);assert.equal((await workflowData(app,c.buyer)).surveyRequests.find(s=>s.id===second.id)?.status,'cancelled');
 }finally{await db.close()}
});

test('real public matches are deduplicated across refreshes, new inventory appears, expired or hidden inventory disappears',async()=>{
 const {workflowActions,workflowData}=await workflows();const {db,app,contexts:c}=await setup();
 try{
 await addProperty(db,'matching');await addProperty(db,'draft','draft');await addProperty(db,'expired','published',"expires_at=now()-interval '1 day'");await addProperty(db,'wrong-unit','published',"price_unit='m2'");
 const s=await workflowActions(app,'saveSearch',{name:'Quoted total land',filters:{category:'Tanah',priceUnit:'total',maxPrice:'1000'}},c.buyer);
 let data=await workflowData(app,c.buyer);assert.deepEqual(data.searchMatches.map(m=>m.propertyId),['matching']);assert.equal(data.searchMatches[0].searchId,s.id);assert.equal(data.searchMatches[0].propertyTitle,'Land matching');
 await workflowData(app,c.buyer);assert.equal((await db.query('SELECT * FROM saved_search_matches')).rows.length,1);
 await addProperty(db,'new');data=await workflowData(app,c.buyer);assert.equal(data.searchMatches.length,2);
 assert.equal((await workflowData(app,c.other)).searchMatches.length,0);
 await db.query("UPDATE properties SET status='sold' WHERE id='matching'");await db.query("UPDATE properties SET expires_at=now()-interval '1 second' WHERE id='new'");assert.equal((await workflowData(app,c.buyer)).searchMatches.length,0);
 await workflowActions(app,'deleteSavedSearch',{id:s.id},c.buyer);assert.equal((await db.query('SELECT * FROM saved_search_matches')).rows.length,0);
 }finally{await db.close()}
});
