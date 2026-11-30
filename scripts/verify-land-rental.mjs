import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.BASE_URL;
assert.ok(base&&new URL(base).hostname==='127.0.0.1','Run through isolated admin harness; BASE_URL must be local');
assert.ok(process.env.QA_EMAIL&&process.env.QA_PASSWORD,'Isolated QA credentials required');
const browser=await chromium.launch({channel:'msedge',headless:true});
const admin=await browser.newContext(),visitor=await browser.newContext();
const errors=[];
async function action(context,action,payload={}){const response=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action,...payload}});assert.ok(response.ok(),`${action}: ${response.status()} ${await response.text()}`);return response.json()}
try{
 await action(admin,'login',{email:process.env.QA_EMAIL,password:process.env.QA_PASSWORD});
 const bootstrap=await(await admin.request.get(base+'/api/bootstrap')).json();
 const regency=bootstrap.locations.find(l=>l.type==='regency');assert.ok(regency);
 const quote={title:`Sawah sewa QA ${randomUUID().slice(0,8)}`,category:'Sawah',locationId:regency.id,address:'Lokasi uji terisolasi, bukan properti nyata',landArea:15000,price:12000000,negotiable:true,description:'Data uji sementara untuk memverifikasi fitur sewa, tidak dipublikasikan pada aplikasi utama.',certificate:'Lainnya',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season',latitude:-8.51432,longitude:140.41321,locationPrecision:'approximate',boundary:[[-8.51432,140.41321],[-8.515,140.413],[-8.515,140.414]],details:{irrigationType:'Tadah hujan',waterSource:'Hujan',advertiserRelationship:'owner',surveyMeetingPoint:'Titik privat hanya untuk petugas'},imageIds:[],documentIds:[],submit:true,acceptDisclaimer:true};
 const saved=await action(admin,'saveListing',quote);const id=saved.property.id;
 await action(admin,'moderateListing',{id,decision:'approve',reason:'QA sementara'});
 await action(admin,'moderateListing',{id,decision:'publish',reason:'QA sementara'});
 const result=await(await visitor.request.get(base+'/api/properties?transactionType=rent&priceUnit=hectare&rentalPeriod=season&limit=100')).json();
 const found=result.items.find(p=>p.id===id);assert.ok(found,'rental filter must include published rental');assert.equal(found.price,quote.price);assert.equal(found.transactionType,'rent');assert.equal(found.rentalPeriod,'season');assert.notEqual(found.latitude,quote.latitude);assert.notEqual(found.longitude,quote.longitude);assert.ok(!found.boundary?.length);assert.equal(found.details.surveyMeetingPoint,undefined);
 const sale=await(await visitor.request.get(base+'/api/properties?transactionType=sale&limit=100')).json();assert.ok(!sale.items.some(p=>p.id===id));
 const page=await visitor.newPage();page.setDefaultNavigationTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 const detail=await page.goto(base+'/properti/'+found.slug);assert.equal(detail.status(),200);await page.getByRole('heading',{name:quote.title,exact:true}).waitFor();assert.ok((await page.locator('body').innerText()).includes('musim tanam'));
 await action(admin,'listingAction',{id,operation:'rented'});
 const hidden=await visitor.request.get(base+'/properti/'+found.slug);assert.equal(hidden.status(),404,'rented listing is not a public active offer');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({ok:true,realIsolatedActions:true,rentalRoundtrip:true,quoteUnitPreserved:true,searchIntent:true,approximateLocationPrivate:true,meetingPointPrivate:true,rentedHidden:true,errors},null,2));
}finally{await browser.close()}
