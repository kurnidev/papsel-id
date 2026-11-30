import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const base=process.env.BASE_URL||'http://127.0.0.1:3002';
const out=process.env.QA_OUTPUT||path.join(process.env.TMPDIR||process.cwd(),'papsel-global-qa');fs.mkdirSync(out,{recursive:true});
const progress=(step,detail={})=>{const entry={time:new Date().toISOString(),step,...detail};console.log(JSON.stringify(entry));fs.appendFileSync(path.join(out,'progress.jsonl'),JSON.stringify(entry)+'\n')};
progress('browser.launch');
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({locale:'id-ID',colorScheme:'light',viewport:{width:1440,height:1000}});
const page=await context.newPage(),errors=[],checked=[];page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(30000);
const publicRoutes=['/','/properti','/peta','/tentang','/cara-kerja','/kontak','/faq','/syarat-ketentuan','/kebijakan-privasi','/disclaimer','/masuk','/daftar','/lupa-password','/reset-password','/agen'];
const dashboardRoutes=['/dashboard','/dashboard/cari-properti','/dashboard/pasang-iklan','/dashboard/iklan','/dashboard/favorit','/dashboard/permintaan','/dashboard/statistik','/dashboard/pengunjung','/dashboard/laporan','/dashboard/agen','/dashboard/bantuan','/dashboard/pengaturan'];
async function rootState(language,theme){await page.waitForFunction(({language,theme})=>document.documentElement.lang===language&&document.documentElement.dataset.theme===theme,{language,theme},{timeout:15000});}
async function open(route,language,theme){progress('navigate.start',{route,language,theme});const bootstrap=page.waitForResponse(r=>r.url()===base+'/api/bootstrap'&&r.request().method()==='GET',{timeout:20000});const r=await page.goto(base+route,{waitUntil:'domcontentloaded'});assert.ok(r,`Missing navigation response: ${route}`);assert.equal(r.status(),200,route);const ready=await bootstrap;assert.ok(ready.ok(),'Bootstrap '+route);await page.locator('main').first().waitFor();await rootState(language,theme);if(route.startsWith('/dashboard')||route.startsWith('/admin'))await page.locator('.db-workspace').waitFor();checked.push({route,language,theme});progress('navigate.done',{route});}
async function action(action,payload={}){progress('action',{action});const r=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action,...payload},timeout:15000});assert.ok(r.ok(),action+': '+r.status());return r.json()}
const readbacks=[];async function accountState(language,theme,name){const r=await context.request.get(base+'/api/bootstrap',{timeout:15000});assert.ok(r.ok());const me=await r.json();assert.ok(me.user);assert.equal(me.user.preferences.language,language);assert.equal(me.user.preferences.theme,theme);if(name)assert.equal(me.user.name,name);readbacks.push({language,theme,name:me.user.name});}
async function appearance(){progress('appearance.open');const trigger=page.url().includes('/dashboard/pengaturan')?page.locator('.db-settings-nav').getByRole('button',{name:/^(Tampilan.*Bahasa|Appearance.*Language)$/}):page.locator('.preference-menu').getByRole('button').first();await trigger.click();await page.locator('form.appearance-settings').waitFor();}
async function choose(language,theme){const form=page.locator('form.appearance-settings').last();await form.locator('label').filter({has:page.locator(`input[name="theme"][value="${theme}"]`)}).click();await form.locator('label').filter({has:page.locator(`input[name="language"][value="${language}"]`)}).click();return form;}
async function save(language,theme){progress('appearance.save',{language,theme});const form=await choose(language,theme);await form.locator('button[type="submit"],button:not([type])').last().click();await rootState(language,theme==='system'?'light':theme);await form.getByRole('status').waitFor();}
try{
 // Visitors can reach actual UI controls and save locally, not only manipulate storage.
 await open('/','id','light');await appearance();await save('en','dark');
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('papsel.visitor.preferences'))),{language:'en',theme:'dark'});
 await page.reload();await rootState('en','dark');await page.getByRole('link',{name:'Find Properties',exact:true}).first().waitFor();
 const list=await(await context.request.get(base+'/api/properties?limit=1')).json();assert.ok(list.items.length);
 const property=(await(await context.request.get(base+'/api/properties/'+list.items[0].slug)).json()).property;
 await open('/properti/'+property.slug,'en','dark');assert.equal(await page.locator('.property-description').textContent(),property.description);
 await page.screenshot({path:path.join(out,'public-en-dark.png'),fullPage:true});
 const email=`global-${randomUUID()}@example.test`,password=`Qa-${randomUUID()}!`;
 await action('register',{email,password,name:'Nama Pemilik Jangan Terjemahkan',acceptTerms:true});
 await open('/dashboard/pengaturan','id','light');await appearance();
 let form=await choose('en','dark');await form.getByRole('button',{name:'Batal',exact:true}).click();
 assert.equal(await form.locator('input[value="id"]').isChecked(),true);assert.equal(await form.locator('input[value="light"]').isChecked(),true);
 assert.equal(await page.locator('html').getAttribute('lang'),'id');await accountState('id','light','Nama Pemilik Jangan Terjemahkan');
 await save('en','dark');
 const me=await(await context.request.get(base+'/api/bootstrap')).json();assert.equal(me.user.preferences.language,'en');assert.equal(me.user.preferences.theme,'dark');assert.equal(me.user.name,'Nama Pemilik Jangan Terjemahkan');
 await page.screenshot({path:path.join(out,'settings-en-dark-desktop.png'),fullPage:true});
 await page.reload();await rootState('en','dark');await appearance();
 // All six saved combinations across actual public/dashboard routes, with live system detection.
 for(const language of ['id','en'])for(const preference of ['light','dark','system']){
  await page.emulateMedia({colorScheme:'light'});await save(language,preference);await accountState(language,preference,'Nama Pemilik Jangan Terjemahkan');const resolved=preference==='system'?'light':preference;
  const routes=process.env.QA_FOCUSED==='1'?['/','/masuk','/faq','/dashboard','/dashboard/pengaturan']: [...publicRoutes,...dashboardRoutes,'/properti/'+property.slug];
  for(const route of routes)await open(route,language,resolved);
  await open('/dashboard/pengaturan',language,resolved);await appearance();
  if(preference==='system'){
   await page.emulateMedia({colorScheme:'dark'});await rootState(language,'dark');
   await page.emulateMedia({colorScheme:'light'});await rootState(language,'light');
  }else{
   await page.emulateMedia({colorScheme:preference==='light'?'dark':'light'});await rootState(language,preference);
  }
 }
 await page.emulateMedia({colorScheme:'light'});await save('en','dark');await accountState('en','dark');await open('/dashboard/pengaturan','en','dark');await appearance();
 for(const width of [1440,1024,768,390]){await page.setViewportSize({width,height:1000});for(const route of ['/','/properti','/properti/'+property.slug,'/dashboard/pengaturan']){await open(route,'en','dark');if(route.includes('pengaturan'))await appearance();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Overflow ${width} ${route}`)}if(width===390)await page.screenshot({path:path.join(out,'settings-en-dark-mobile.png'),fullPage:true})}
 // Logout restores visitor, not account; another new account gets defaults.
 await page.setViewportSize({width:1440,height:1000});
 await action('logout');await open('/','en','dark');
 const email2=`global-${randomUUID()}@example.test`;await action('register',{email:email2,password,name:'Akun Kedua',acceptTerms:true});await accountState('id','light','Akun Kedua');await open('/dashboard/pengaturan','id','light');
 await action('logout');await open('/','en','dark');await action('login',{email,password});await accountState('en','dark','Nama Pemilik Jangan Terjemahkan');await open('/dashboard','en','dark');
 if(process.env.QA_EMAIL&&process.env.QA_PASSWORD){await action('logout');await action('login',{email:process.env.QA_EMAIL,password:process.env.QA_PASSWORD});await action('updatePreferences',{preferences:{language:'en',theme:'dark'}});for(const section of ['','/users','/listings','/inquiries','/agents','/locations','/cms','/settings','/logs'])await open('/admin'+section,'en','dark')}
 assert.deepEqual(errors,[],'Browser JavaScript errors');
 const report={ok:true,coverage:process.env.QA_FOCUSED==='1'?'focused-preference-workflows':'all-routes',navigations:checked.length,checked,readbacks,errors,screenshots:fs.readdirSync(out).filter(f=>f.endsWith('.png')),visitorPersistence:true,accountIsolation:true,saveCancel:true,liveSystem:true,userContentIntact:true};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,checked:undefined,output:out},null,2));
}catch(error){progress('failed',{message:error.message});fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({message:error.message,stack:error.stack,checked,errors},null,2));if(!page.isClosed())await page.screenshot({path:path.join(out,'failure.png'),fullPage:true,timeout:5000}).catch(()=>{});throw error;
}finally{await Promise.race([browser.close(),new Promise(resolve=>setTimeout(resolve,5000))]);}
