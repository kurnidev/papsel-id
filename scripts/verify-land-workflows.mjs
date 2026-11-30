import {chromium,expect as playwrightExpect} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Only the isolated harness may supply this target and its ephemeral credentials.
const base=process.env.BASE_URL;
assert.equal(base,'http://127.0.0.1:3002','Run with QA_SCRIPT=scripts/verify-land-workflows.mjs node scripts/verify-isolated-admin.mjs');
assert.ok(process.env.QA_EMAIL&&process.env.QA_PASSWORD&&process.env.PGLITE_DATA_DIR,'Isolated QA environment required');
assert.match(process.env.PGLITE_DATA_DIR,/papsel-fixed-qa-/,'Refuse non-isolated database');
const scratch=process.env.QA_ARTIFACT_DIR||path.join(process.env.LOCALAPPDATA,'hermes','cache','scratch');
const output=path.join(scratch,`papsel-land-workflows-${randomUUID()}`);
fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const report={ok:false,base,isolatedDatabase:true,routeMocks:false,checks:[],screenshots:[],pageErrors:[],failures:[]};
const contexts=[];
const expect=playwrightExpect.configure({timeout:20000});
async function context(){const c=await browser.newContext({viewport:{width:1440,height:1000},locale:'id-ID',timezoneId:'UTC',colorScheme:'light'});contexts.push(c);return c}
async function action(c,action,payload={}){const r=await c.request.post(base+'/api/action',{headers:{Origin:base},data:{action,...payload}});assert.equal(r.status(),200,`${action} HTTP ${r.status()}`);return r.json()}
async function dashboard(c,admin=false){const r=await c.request.get(base+(admin?'/api/admin?section=inquiries':'/api/dashboard'),{maxRetries:2});assert.equal(r.status(),200);return r.json()}
async function page(c){const p=await c.newPage();p.setDefaultNavigationTimeout(90000);p.on('pageerror',e=>report.pageErrors.push(e.message));return p}
async function visit(p,route){const r=await p.goto(base+route);assert.equal(r.status(),200,route);await p.locator('.db-workflows,.db-listing-form').first().waitFor({timeout:60000})}
async function screenshot(p,name){const file=path.join(output,name+'.png');await p.screenshot({path:file,fullPage:true});report.screenshots.push(file)}
async function responsive(p,name){await screenshot(p,name+'-desktop');await p.setViewportSize({width:390,height:844});await screenshot(p,name+'-mobile');const dimensions=await p.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(dimensions.scroll<=dimensions.viewport,`${name} overflow ${JSON.stringify(dimensions)}`);await p.setViewportSize({width:1440,height:1000});report.checks.push(name+' desktop/mobile no overflow')}
async function clickAction(p,name,actionName){const response=p.waitForResponse(r=>r.url()===base+'/api/action'&&r.request().postDataJSON()?.action===actionName);await p.getByRole('button',{name,exact:true}).click();const r=await response;assert.equal(r.status(),200,`${actionName} UI HTTP ${r.status()}`);return r.json()}
function safeDiagnostic(text=''){return text.replace(/(cookie|authorization):[^\r\n]*/gi,'$1: [redacted]').replaceAll(process.env.QA_PASSWORD,'[redacted]').replaceAll(process.env.QA_EMAIL,'[redacted]')}
async function stage(name,run){try{await run();report.checks.push(name);console.log('PASS '+name)}catch(e){report.failures.push({stage:name,error:safeDiagnostic(e.message),stack:safeDiagnostic(e.stack?.split('\n').slice(0,6).join('\n'))});console.error('FAIL '+name+': '+safeDiagnostic(e.message));for(const [label,p]of [['owner',ownerPage],['requester',requestPage],['admin',adminPage]])if(p&&!p.isClosed()){try{await screenshot(p,`stage-${report.failures.length}-${label}`);fs.writeFileSync(path.join(output,`stage-${report.failures.length}-${label}.txt`),await p.locator('body').innerText())}catch{}}}}
let owner,requester,admin,ownerPage,requestPage,adminPage,property,savedSearch,survey;
const token=randomUUID().slice(0,8),title=`Sawah sewa workflow QA ${token}`,searchName=`Sewa sawah QA ${token}`;
const privatePoint=`Titik privat QA ${token}`,internalNotes=`Catatan internal QA ${token}`;
const boundary=[[-8.51432,140.41321],[-8.515,140.413],[-8.515,140.414]];
const contact={name:`Pemohon QA ${token}`,email:`survey-${token}@example.test`,phone:'+6281234509876',message:`Pesan privat pemohon ${token}`};
try{
 await stage('isolated API account setup',async()=>{
  [owner,requester,admin]=await Promise.all([context(),context(),context()]);
  await action(admin,'login',{email:process.env.QA_EMAIL,password:process.env.QA_PASSWORD});
  for(const [c,label]of [[owner,'owner'],[requester,'requester']])await action(c,'register',{name:`QA ${label} ${token}`,email:`${label}-${randomUUID()}@example.test`,password:`Ephemeral-${randomUUID()}!`,acceptTerms:true});
  ownerPage=await page(owner);requestPage=await page(requester);adminPage=await page(admin);
 });
 await stage('mounted land/rental form save and persisted edit readback',async()=>{
  assert.ok(ownerPage,'setup prerequisite');await visit(ownerPage,'/dashboard/pasang-iklan');
  await ownerPage.getByRole('button',{name:'Sawah',exact:true}).click();
  await ownerPage.getByRole('textbox',{name:'Judul Iklan *',exact:true}).fill(title);
  const bootstrap=await(await owner.request.get(base+'/api/bootstrap')).json();const regency=bootstrap.locations.find(l=>l.type==='regency');assert.ok(regency);
  await ownerPage.getByRole('combobox',{name:'Kabupaten *',exact:true}).selectOption(regency.id);
  await ownerPage.getByRole('textbox',{name:'Alamat / Deskripsi Lokasi *',exact:true}).fill('Alamat uji terisolasi, bukan penawaran properti nyata');
  await ownerPage.getByRole('spinbutton',{name:'Latitude (opsional)',exact:true}).fill('-8.51432');
  await ownerPage.getByRole('spinbutton',{name:'Longitude (opsional)',exact:true}).fill('140.41321');
  await ownerPage.locator('[name=locationPrecision]').selectOption('approximate');await ownerPage.locator('[name=boundaryJson]').fill(JSON.stringify(boundary));
  await responsive(ownerPage,'listing-location');await ownerPage.getByRole('button',{name:'Lanjutkan',exact:true}).click();
  await ownerPage.getByRole('spinbutton',{name:'Luas Tanah (m²) *',exact:true}).fill('15000');
  await ownerPage.getByRole('combobox',{name:'Informasi Sertifikat *',exact:true}).selectOption('Lainnya');
  for(const [name,value]of Object.entries({frontage:'100',slope:'2',vehicleAccess:'Traktor dan mobil',irrigationType:'Tadah hujan',waterSource:'Hujan',growingSeasons:'Dua musim',occupancyStatus:'Kosong',surveyMeetingPoint:privatePoint}))await ownerPage.locator(`[name=${name}]`).fill(value);
  await ownerPage.locator('[name=advertiserRelationship]').selectOption('owner');await responsive(ownerPage,'listing-land');
  await ownerPage.getByRole('button',{name:'Lanjutkan',exact:true}).click();
  await ownerPage.locator('[name=transactionType]').selectOption('rent');await ownerPage.locator('[name=priceUnit]').selectOption('hectare');await ownerPage.locator('[name=rentalPeriod]').selectOption('year');
  await ownerPage.locator('[name=minimumRentalMonths]').fill('12');await ownerPage.locator('[name=deposit]').fill('1500000');await ownerPage.locator('[name=availableFrom]').fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
  await ownerPage.getByRole('spinbutton',{name:/^Harga Penawaran/}).fill('12000000');await ownerPage.getByRole('textbox',{name:/^Deskripsi Properti/}).fill('Data uji sementara untuk pemeriksaan formulir tanah sewa terisolasi. Bukan penawaran nyata.');
  await responsive(ownerPage,'listing-rental');ownerPage.once('dialog',dialog=>dialog.accept());
  const result=await clickAction(ownerPage,'Simpan Draf','saveListing');property=result.property;
  await expect(ownerPage.getByText('Draf tersimpan. Iklan belum dipublikasikan.',{exact:true})).toBeVisible();
  const readback=(await dashboard(owner)).properties.find(p=>p.id===property.id);assert.ok(readback);
  for(const [key,value]of Object.entries({title,category:'Sawah',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minimumRentalMonths:12,deposit:1500000,price:12000000,landArea:15000,locationPrecision:'approximate',status:'draft'}))assert.equal(readback[key],value,key);
  assert.deepEqual(readback.boundary,boundary);assert.equal(readback.details.irrigationType,'Tadah hujan');assert.equal(readback.details.surveyMeetingPoint,privatePoint);
  await visit(ownerPage,'/dashboard/pasang-iklan?id='+property.id);await expect(ownerPage.getByRole('textbox',{name:'Judul Iklan *',exact:true})).toHaveValue(title);await expect(ownerPage.locator('[name=locationPrecision]')).toHaveValue('approximate');await expect(ownerPage.locator('[name=boundaryJson]')).toHaveValue(JSON.stringify(boundary));
  await ownerPage.getByRole('button',{name:'Lanjutkan',exact:true}).click();await expect(ownerPage.locator('[name=surveyMeetingPoint]')).toHaveValue(privatePoint);await expect(ownerPage.locator('[name=irrigationType]')).toHaveValue('Tadah hujan');await ownerPage.getByRole('button',{name:'Lanjutkan',exact:true}).click();
  for(const [key,value]of Object.entries({transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minimumRentalMonths:'12',deposit:'1500000'}))await expect(ownerPage.locator(`[name=${key}]`)).toHaveValue(value);
 });
 await stage('isolated listing publication and public privacy',async()=>{
  assert.ok(property,'listing prerequisite');await action(owner,'listingAction',{id:property.id,operation:'submit'});await action(admin,'moderateListing',{id:property.id,decision:'approve',reason:'Isolated workflow QA'});await action(admin,'moderateListing',{id:property.id,decision:'publish',reason:'Isolated workflow QA'});
  const r=await requester.request.get(base+'/api/properties?q='+encodeURIComponent(title)+'&limit=100');assert.equal(r.status(),200);const data=await r.json();const p=data.items.find(p=>p.id===property.id);assert.ok(p);property=p;assert.notEqual(p.latitude,-8.51432);assert.notEqual(p.longitude,140.41321);assert.ok(!p.boundary?.length);assert.equal(p.details.surveyMeetingPoint,undefined);
 });
 await stage('mounted saved search UI creation match edit reload and delete',async()=>{
  assert.ok(property,'listing prerequisite');await visit(requestPage,'/dashboard/favorit');const workflows=requestPage.locator('.db-workflows');await workflows.locator('[name=searchName]').fill(searchName);await workflows.locator('[name=q]').fill(title);await workflows.locator('[name=category]').selectOption('Sawah');await workflows.locator('[name=transactionType]').selectOption('rent');await workflows.locator('[name=priceUnit]').selectOption('hectare');await workflows.locator('[name=rentalPeriod]').selectOption('year');await workflows.locator('[name=minPrice]').fill('11000000');await workflows.locator('[name=maxPrice]').fill('13000000');await workflows.locator('[name=irrigationType]').fill('Tadah hujan');
  await clickAction(requestPage,'Simpan pencarian','saveSearch');await expect(workflows.getByText(searchName,{exact:true})).toBeVisible();let data=await dashboard(requester);savedSearch=data.savedSearches.find(s=>s.name===searchName);assert.ok(savedSearch);assert.equal(savedSearch.filters.transactionType,'rent');assert.equal(savedSearch.filters.rentalPeriod,'year');assert.equal(savedSearch.filters.priceUnit,'hectare');assert.equal(savedSearch.emailStatus,'not_configured');assert.ok(data.searchMatches.some(m=>m.searchId===savedSearch.id&&m.propertyId===property.id));
  await expect(workflows.locator('[data-email-status=not_configured]')).toBeVisible();await expect(workflows.getByRole('link',{name:title,exact:true})).toBeVisible();
  const row=workflows.getByRole('row').filter({has:requestPage.getByText(searchName,{exact:true})});await row.getByRole('button',{name:'Edit pencarian',exact:true}).click();await workflows.locator('[name=searchName]').fill(searchName+' edited');await clickAction(requestPage,'Perbarui pencarian','saveSearch');await requestPage.reload();await expect(workflows.getByText(searchName+' edited',{exact:true})).toBeVisible();data=await dashboard(requester);assert.equal(data.savedSearches.find(s=>s.id===savedSearch.id).name,searchName+' edited');assert.equal(data.searchMatches.filter(m=>m.searchId===savedSearch.id&&m.propertyId===property.id).length,1);
  await responsive(requestPage,'saved-search');const edited=workflows.getByRole('row').filter({has:requestPage.getByText(searchName+' edited',{exact:true})});const deleted=requestPage.waitForResponse(r=>r.url()===base+'/api/action'&&r.request().postDataJSON()?.action==='deleteSavedSearch');await edited.getByRole('button',{name:'Hapus pencarian',exact:true}).click();assert.equal((await deleted).status(),200);await expect(workflows.getByText(searchName+' edited',{exact:true})).toHaveCount(0);assert.ok(!(await dashboard(requester)).savedSearches.some(s=>s.id===savedSearch.id));
 });
 await stage('mounted survey UI request and requester persisted timezone',async()=>{
  assert.ok(property,'listing prerequisite');await visit(requestPage,'/dashboard/permintaan?propertyId='+property.id);const w=requestPage.locator('.db-workflows');await expect(w.locator('[name=propertyId]')).toHaveValue(property.id);await w.locator('[name=name]').fill(contact.name);await w.locator('[name=email]').fill(contact.email);await w.locator('[name=phone]').fill(contact.phone);await w.locator('[name=message]').fill(contact.message);
  const wall=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T10:30';await w.locator('[name=scheduledAt]').fill(wall);await w.locator('[name=consent]').check();const result=await clickAction(requestPage,'Kirim permintaan survei','requestSurvey');assert.ok(result.id);survey=(await dashboard(requester)).surveyRequests.find(s=>s.id===result.id);assert.ok(survey);assert.equal(survey.status,'requested');assert.equal(survey.timeZone,'Asia/Jayapura');assert.equal(survey.scheduledAt,new Date(wall+':00+09:00').toISOString());assert.equal(survey.phone,contact.phone);assert.equal(survey.notes,undefined);
  await requestPage.reload();await expect(w.getByText(contact.message,{exact:true})).toBeVisible();assert.ok(!(await dashboard(owner)).surveyRequests.some(s=>s.id===survey.id),'owner must not see unforwarded request');await responsive(requestPage,'survey-requester');
 });
 await stage('mounted admin confirmation forwarding and owner contact privacy',async()=>{
  assert.ok(survey,'survey prerequisite');await visit(adminPage,'/admin/inquiries');const w=adminPage.locator('.db-workflows');const row=w.getByRole('row').filter({has:adminPage.getByText(contact.message,{exact:true})});await expect(row).toBeVisible();await row.locator('[name=status]').selectOption('confirmed');await row.locator('[name=notes]').fill(internalNotes);await row.locator('[name=forward]').check();await clickAction(adminPage,'Simpan koordinasi survei','updateSurvey');
  const staff=(await dashboard(admin,true)).surveyRequests.find(s=>s.id===survey.id);assert.equal(staff.status,'confirmed');assert.equal(staff.forwarded,true);assert.equal(staff.notes,internalNotes);assert.equal(staff.phone,contact.phone);await adminPage.reload();await expect(w.locator('[name=notes]')).toHaveValue(internalNotes);await responsive(adminPage,'survey-admin');
  const forwarded=(await dashboard(owner)).surveyRequests.find(s=>s.id===survey.id);assert.ok(forwarded);assert.equal(forwarded.status,'confirmed');assert.equal(forwarded.forwarded,true);for(const key of ['name','email','phone','message','notes','userId','consentAt'])assert.equal(forwarded[key],undefined,'owner must not receive '+key);
  await visit(ownerPage,'/dashboard/permintaan');const owned=ownerPage.locator('.db-workflows');await expect(owned.getByRole('cell',{name:/^Survei dikonfirmasi/})).toBeVisible();await expect(owned.getByText('Diteruskan kepada pemasang',{exact:true})).toBeVisible();const body=await owned.innerText();for(const text of [...Object.values(contact),internalNotes])assert.ok(!body.includes(text),'owner UI privacy');await responsive(ownerPage,'survey-owner');
  const ownRequest=(await dashboard(requester)).surveyRequests.find(s=>s.id===survey.id);assert.equal(ownRequest.status,'confirmed');assert.equal(ownRequest.notes,undefined);assert.equal(ownRequest.message,contact.message);
 });
 await stage('untrusted unavailable survey URL hint',async()=>{await visit(requestPage,'/dashboard/permintaan?propertyId=not-a-public-listing');const w=requestPage.locator('.db-workflows');await expect(w.getByText('Properti survei tidak tersedia',{exact:true})).toBeVisible();await expect(w.locator('[name=propertyId]')).toHaveValue('');await expect(w.getByRole('button',{name:'Kirim permintaan survei',exact:true})).toBeDisabled()});
 await stage('public comparison three real demo selections reload and limit',async()=>{
  const p=await page(requester);const inventory=await(await requester.request.get(base+'/api/properties?limit=100')).json();const demos=inventory.items.filter(p=>p.demo).slice(0,4);assert.equal(demos.length,4,'four real demo rows required');
  for(const item of demos.slice(0,3)){const r=await p.goto(base+'/properti/'+item.slug);assert.equal(r.status(),200);await p.getByRole('button',{name:'Bandingkan',exact:true}).click();await expect(p.getByRole('button',{name:'Hapus dari perbandingan',exact:true})).toBeVisible()}
  await p.goto(base+'/properti/'+demos[3].slug);await expect(p.getByRole('button',{name:'Bandingkan',exact:true})).toBeDisabled();await p.getByRole('link',{name:'Bandingkan properti (3/3)',exact:true}).click();await expect(p.getByRole('table')).toBeVisible();
  for(const item of demos.slice(0,3))await expect(p.getByRole('table').getByRole('link',{name:item.title,exact:true})).toBeVisible();await p.reload();await expect(p.getByRole('table').getByRole('button',{name:'Hapus dari perbandingan',exact:true})).toHaveCount(3);await responsive(p,'public-comparison');await p.setViewportSize({width:390,height:844});const region=p.getByRole('region',{name:'Bandingkan properti',exact:true});const scroll=await region.evaluate(e=>{const before=e.scrollLeft;e.scrollLeft=e.scrollWidth;return {before,after:e.scrollLeft,width:e.clientWidth,scroll:e.scrollWidth,document:document.documentElement.scrollWidth,viewport:innerWidth}});assert.ok(scroll.after>scroll.before&&scroll.scroll>scroll.width,'comparison must scroll locally');assert.equal(scroll.document,scroll.viewport,'comparison scrolling must not expand page');await screenshot(p,'public-comparison-mobile-scrolled');await expect(p.getByRole('table').getByRole('link',{name:demos[2].title,exact:true})).toBeInViewport();await p.close();
 });
 await stage('authenticated public applied filters save to real account',async()=>{
  const p=await page(admin);const name=`Public filters QA ${token}`;const filters={q:title,category:'Sawah',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year',minPrice:'11000000',maxPrice:'13000000',irrigationType:'Tadah hujan'};const r=await p.goto(base+'/properti?'+new URLSearchParams(filters));assert.equal(r.status(),200);await p.locator('[name=savedSearchName]').fill(name);await clickAction(p,'Simpan pencarian','saveSearch');await expect(p.getByRole('status').filter({hasText:'Pencarian tersimpan di akun Anda.'})).toBeVisible();const readback=(await dashboard(admin)).savedSearches.find(s=>s.name===name);assert.ok(readback);assert.deepEqual(readback.filters,filters);await responsive(p,'public-save-search');await p.reload();assert.deepEqual((await dashboard(admin)).savedSearches.find(s=>s.id===readback.id).filters,filters);await p.close();
 });
 assert.deepEqual(report.pageErrors,[],'browser page errors');
} catch(e){report.failures.push({stage:'unexpected',error:e.message})}finally{
 report.ok=report.failures.length===0&&report.pageErrors.length===0;
 for(const [name,p]of [['owner',ownerPage],['requester',requestPage],['admin',adminPage]])if(p&&!p.isClosed()&&!report.ok)try{await screenshot(p,'failure-'+name)}catch{}
 fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify({...report,reportPath:path.join(output,'report.json')},null,2));if(!report.ok)process.exitCode=1;
}
