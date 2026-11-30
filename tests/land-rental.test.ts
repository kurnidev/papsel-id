import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {listingSchema,propertyRows} from '../lib/listings';

const payload={title:'Sawah Merauke untuk disewa',category:'Sawah',locationId:'merauke',address:'Merauke Papua Selatan',landArea:20000,price:3500000,description:'Lahan pertanian tersedia dengan akses kendaraan.',certificate:'SHM',acceptDisclaimer:true};
async function setup(){
 const db=await createDatabase({memory:true});const app=new Backend(db);
 await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES ('owner','Owner','owner@land.test','unused','user'),('admin','Admin','admin@land.test','unused','admin'),('other','Other','other@land.test','unused','user')");
 const owner={token:await app.session('owner')},admin={token:await app.session('admin')},other={token:await app.session('other')};
 return {db,app,owner,admin,other};
}
async function publish(app:Backend,id:string,c:{token:string}){await app.action('moderateListing',{id,decision:'approve',reason:''},c);await app.action('moderateListing',{id,decision:'publish',reason:''},c)}

test('land/rental validation rejects invalid combinations and bounded geometry/details',()=>{
 const rent={...payload,transactionType:'rent',rentalPeriod:'month'};
 const invalid:any[]=[
  {...rent,rentalPeriod:null},{...rent,rentalPeriod:'week'},{...rent,transactionType:'lease'},{...rent,priceUnit:'acre'},
  {...payload,rentalPeriod:'month'},{...payload,minimumRentalMonths:3},{...payload,deposit:1},
  {...rent,minimumRentalMonths:0},{...rent,minimumRentalMonths:1.5},{...rent,minimumRentalMonths:-1},{...rent,minimumRentalMonths:Infinity},
  {...rent,rentalPeriod:'season',minimumRentalMonths:3},{...rent,deposit:-1},{...rent,deposit:Infinity},
  {...rent,availableFrom:'2027-02-30'},{...rent,availableUntil:'tomorrow'},{...rent,availableFrom:'2027-02-01',availableUntil:'2027-01-01'},
  {...rent,locationPrecision:'hidden'},{...rent,boundary:[[1,2],[2,3]]},{...rent,boundary:[[91,0],[0,0],[0,1]]},
  {...rent,boundary:[[0,181],[0,0],[0,1]]},{...rent,boundary:[[Infinity,0],[0,0],[0,1]]},{...rent,boundary:Array.from({length:101},()=>[0,0])},
  {...rent,details:{unbounded:'no'}},{...rent,details:{frontage:-1}},{...rent,details:{slope:91}},
  {...rent,details:{plantAge:-1}},{...rent,details:{plantedArea:20001}},{...rent,details:{advertiserRelationship:'broker'}},
  {...rent,details:{rightsExpiry:'2027-02-30'}},{...rent,details:{boundaryNotes:'x'.repeat(1001)}},{...rent,details:{surveyMeetingPoint:{latitude:1}}},
  {...rent,latitude:NaN},{...rent,longitude:181},
 ];
 for(const value of invalid)assert.equal(listingSchema.safeParse(value).success,false,JSON.stringify(value));
 const defaults=listingSchema.parse(payload);assert.equal(defaults.transactionType,'sale');assert.equal(defaults.priceUnit,'total');assert.equal(defaults.rentalPeriod,null);
 assert.equal(listingSchema.safeParse({...rent,rentalPeriod:'season',deposit:0,boundary:[],details:{advertiserRelationship:'owner',rightsExpiry:'2028-02-29',bedrooms:2}}).success,true);
});

test('search compares only selected quote units and rental periods, retaining legacy sale total filters',async()=>{
 const {db,app,owner,admin}=await setup();try{
 const quotes=[{}, {priceUnit:'m2'}, {transactionType:'rent',priceUnit:'total',rentalPeriod:'month'}, {transactionType:'rent',priceUnit:'total',rentalPeriod:'year'}, {transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year'}];
 for(const quote of quotes){const {property}=await app.action('saveListing',{...payload,...quote,details:{irrigationType:'Tadah hujan',vehicleAccess:'Truk',waterSource:'Hujan'},submit:true},owner);await publish(app,property.id,admin)}
 assert.equal((await app.properties()).total,5);
 assert.equal((await app.properties({minPrice:'1'})).total,1);
 assert.equal((await app.properties({priceUnit:'m2',maxPrice:'4000000'})).total,1);
 assert.equal((await app.properties({transactionType:'rent',priceUnit:'total',rentalPeriod:'year',sort:'price_asc'})).total,1);
 assert.equal((await app.properties({transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minPrice:'1',irrigationType:'Tadah hujan',vehicleAccess:'Truk',waterSource:'Hujan'})).total,1);
 assert.equal((await app.properties({irrigationType:'Other'})).total,0);
 await assert.rejects(()=>app.properties({transactionType:'rent',sort:'price_asc'}));
 const invalidFilters:Record<string,string>[]=[{transactionType:'lease'},{priceUnit:'acre'},{rentalPeriod:'week'},{transactionType:'sale',rentalPeriod:'year'}];for(const filters of invalidFilters)await assert.rejects(()=>app.properties(filters));
 }finally{await db.close()}
});

test('approximate geometry and meeting point remain owner/staff only; expired public rows stay hidden',async()=>{
 const {db,app,owner,admin}=await setup();try{
 const boundary=[[-8.123456,140.123456],[-8.124456,140.124456],[-8.125456,140.125456]];
 const {property:p}=await app.action('saveListing',{...payload,latitude:-8.123456,longitude:140.123456,locationPrecision:'approximate',boundary,details:{surveyMeetingPoint:'Secret gate',disputeDisclosure:'Advertiser declaration'},submit:true},owner);await publish(app,p.id,admin);
 for(const scope of [{},{userId:'other',role:'user'}]){
  const row=(await propertyRows(app,'p.id=$1',[p.id],'',scope))[0];assert.equal(row.latitude,-8.12);assert.equal(row.longitude,140.12);assert.deepEqual(row.boundary,[]);assert.equal(row.details.surveyMeetingPoint,undefined);assert.equal(row.details.disputeDisclosure,'Advertiser declaration');assert.equal(row.boundaryDisclaimer,'illustrative_not_legal_survey');
 }
 for(const scope of [{userId:'owner'},...['admin','super_admin','moderator'].map(role=>({userId:'admin',role}))]){
  const row=(await propertyRows(app,'p.id=$1',[p.id],'',scope))[0];assert.equal(row.latitude,-8.123456);assert.deepEqual(row.boundary,boundary);assert.equal(row.details.surveyMeetingPoint,'Secret gate');
 }
 await db.query("UPDATE properties SET expires_at=now()-interval '1 day' WHERE id=$1",[p.id]);
 assert.equal((await app.properties()).total,0);assert.equal((await propertyRows(app,'p.id=$1',[p.id])).length,0);
 assert.equal((await propertyRows(app,'p.id=$1',[p.id],'',{userId:'owner'})).length,1);
 }finally{await db.close()}
});

test('publishing starts 90 days validity; confirmation renews without changing moderation/status and reminders are scoped',async()=>{
 const {db,app,owner,admin,other}=await setup();try{
 const {property:p}=await app.action('saveListing',{...payload,submit:true},owner);await publish(app,p.id,admin);
 let row=(await propertyRows(app,'p.id=$1',[p.id],'',{userId:'owner'}))[0];assert.ok(row.expiresAt);assert.ok(row.availabilityConfirmedAt);assert.ok(Math.abs(Date.parse(row.expiresAt)-Date.parse(row.availabilityConfirmedAt)-90*86400000)<1000);
 await db.query("UPDATE properties SET expires_at=now()-interval '1 day' WHERE id=$1",[p.id]);
 const {expiryReminders}=await import('../lib/listings') as any;assert.equal(typeof expiryReminders,'function');
 assert.equal((await expiryReminders(app,owner))[0].propertyId,p.id);assert.equal((await expiryReminders(app,owner))[0].expired,true);assert.deepEqual(await expiryReminders(app,other),[]);
 await assert.rejects(()=>app.action('listingAction',{id:p.id,operation:'confirmAvailability'},other),/pemilik/);
 for(const status of ['draft','pending_review','approved','revision_required','rejected','inactive','sold','rented','published']){
  await db.query('UPDATE properties SET status=$2 WHERE id=$1',[p.id,status]);
  await app.action('listingAction',{id:p.id,operation:'confirmAvailability'},owner);
  row=(await propertyRows(app,'p.id=$1',[p.id],'',{userId:'owner'}))[0];assert.equal(row.status,status);assert.ok(Date.parse(row.expiresAt!)>Date.now());
  assert.equal((await app.properties()).total,status==='published'?1:0);
 }
 assert.deepEqual(await expiryReminders(app,owner),[]);
 // Legacy rows remain unexpired until explicitly confirmed.
 await db.query('UPDATE properties SET expires_at=NULL,availability_confirmed_at=NULL WHERE id=$1',[p.id]);assert.equal((await app.properties()).total,1);
 }finally{await db.close()}
});

test('rented operation validates rental availability end and preserves private roundtrip on duplicate/edit',async()=>{
 const {db,app,owner,admin}=await setup();try{
 const {property:p}=await app.action('saveListing',{...payload,transactionType:'rent',rentalPeriod:'month',priceUnit:'m2',availableFrom:'2027-01-01',locationPrecision:'approximate',latitude:1.12345,longitude:2.12345,details:{surveyMeetingPoint:'Secret'},submit:true},owner);await publish(app,p.id,admin);
 for(const availableUntil of ['2027-02-30','2026-12-01'])await assert.rejects(()=>app.action('listingAction',{id:p.id,operation:'rented',availableUntil},owner));
 await app.action('listingAction',{id:p.id,operation:'rented',availableUntil:'2027-03-01'},owner);
 const row=(await propertyRows(app,'p.id=$1',[p.id],'',{userId:'owner'}))[0];assert.equal(row.status,'rented');assert.equal(row.availableUntil,'2027-03-01');assert.equal((await app.properties()).total,0);
 const copy=await app.action('listingAction',{id:p.id,operation:'duplicate'},owner);assert.equal(copy.property.status,'draft');assert.equal(copy.property.latitude,1.12345);assert.equal(copy.property.details.surveyMeetingPoint,'Secret');assert.equal(copy.property.transactionType,'rent');assert.equal(copy.property.expiresAt,null);
 const edited=await app.action('saveListing',{...copy.property,...payload,id:copy.property.id,price:2000,submit:true},owner);assert.equal(edited.property.transactionType,'rent');assert.equal(edited.property.priceUnit,'m2');
 const sale=await app.action('saveListing',payload,owner);await assert.rejects(()=>app.action('listingAction',{id:sale.property.id,operation:'rented'},owner));
 }finally{await db.close()}
});

test('search rejects inverted and excessive quote/area ranges before querying',async()=>{
 const {db,app}=await setup();try{
 const invalid:Record<string,string>[]=[{minPrice:'9'.repeat(400)},{minPrice:'1000000000000001'},{minArea:'1000000000000001'},{minPrice:'2',maxPrice:'1'},{minArea:'20',maxArea:'10'}];
 for(const filters of invalid)await assert.rejects(()=>app.properties(filters));
 }finally{await db.close()}
});

test('database constraints defend rental state even for raw SQL writes and defaults preserve legacy rows',async()=>{
 const {db,app,owner}=await setup();try{
 const {property:p}=await app.action('saveListing',payload,owner);
 const invalid=["transaction_type='lease'","price_unit='acre'","rental_period='month'","minimum_rental_months=0","deposit=-1","available_from='2027-02-01',available_until='2027-01-01'","location_precision='hidden'","boundary='[[0,0],[1,1]]'::jsonb","boundary='[[91,0],[0,0],[1,1]]'::jsonb","boundary='{}'::jsonb"];
 for(const assignment of invalid)await assert.rejects(()=>db.query(`UPDATE properties SET ${assignment} WHERE id=$1`,[p.id]),assignment);
 const row=(await db.query('SELECT transaction_type,price_unit,expires_at FROM properties WHERE id=$1',[p.id])).rows[0];assert.deepEqual(row,{transaction_type:'sale',price_unit:'total',expires_at:null});
 }finally{await db.close()}
});

test('rental quote and bounded land attributes roundtrip through real memory PGlite',async()=>{
 const {db,app,owner,admin}=await setup();try{
 const rental={...payload,transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minimumRentalMonths:12,deposit:500000,availableFrom:'2027-01-01',availableUntil:'2028-01-01',details:{frontage:35,irrigationType:'technical',vehicleAccess:'truck',waterSource:'river',advertiserRelationship:'authorized',disputeDisclosure:'Tidak diketahui',surveyMeetingPoint:'Private entrance'},submit:true};
 const {property:p}=await app.action('saveListing',rental,owner);
 for(const k of ['transactionType','priceUnit','rentalPeriod','minimumRentalMonths','deposit','availableFrom','availableUntil'])assert.equal(p[k],(rental as any)[k],k);
 assert.deepEqual(p.details,rental.details);assert.equal(p.price,3500000);
 await publish(app,p.id,admin);const result=await app.properties({transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year'});
 assert.equal(result.total,1);assert.equal(result.items[0].price,3500000);assert.equal(result.items[0].details.surveyMeetingPoint,undefined);
 const raw=(await db.query('SELECT transaction_type,price_unit,rental_period FROM properties WHERE id=$1',[p.id])).rows[0];assert.deepEqual(raw,{transaction_type:'rent',price_unit:'hectare',rental_period:'year'});
 }finally{await db.close()}
});
