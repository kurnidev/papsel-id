import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const base=process.env.BASE_URL||'http://127.0.0.1:3002';
const out=path.join(process.env.TMPDIR||process.cwd(),'papsel-chinese-qa');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},colorScheme:'light'});
const page=await context.newPage(),errors=[],checked=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultNavigationTimeout(90000);
const root=async(language,theme)=>page.waitForFunction(({language,theme})=>document.documentElement.lang===language&&document.documentElement.dataset.theme===theme,{language,theme});
async function open(route,language='zh',theme='dark'){const response=await page.goto(base+route);if(response)assert.equal(response.status(),200,route);else assert.equal(new URL(page.url()).pathname,route);await root(language,theme);await page.locator('main').first().waitFor();checked.push(route);}
async function appearance(){if(new URL(page.url()).pathname==='/dashboard/pengaturan'){await page.locator('.db-settings-nav button').last().click();const form=page.locator('form.appearance-settings');await form.waitFor();return form;}await page.locator('.preference-menu > button').first().click();await page.locator('.preference-menu-panel form').waitFor();return page.locator('.preference-menu-panel form');}
async function choose(form,language,theme){for(const [name,value]of [['language',language],['theme',theme]])await form.locator(`label:has(input[name="${name}"][value="${value}"])`).click();}
async function save(form,language,theme){await choose(form,language,theme);await form.locator('.appearance-actions button').last().click();await root(language,theme==='system'?'light':theme);await form.getByRole('status').waitFor();}
async function action(action,payload={}){const r=await context.request.post(base+'/api/action',{headers:{Origin:base,'Accept-Language':'zh'},data:{action,...payload}});assert.ok(r.ok(),action+': '+await r.text());return r.json();}
try{
 await open('/','id','light');let form=await appearance();await choose(form,'zh','dark');
 await form.locator('.appearance-actions button').first().click();await root('id','light');assert.equal(await form.locator('input[value="id"]').isChecked(),true);
 await save(form,'zh','dark');assert.match(await form.innerText(),/保存更改/);assert.doesNotMatch(await form.innerText(),/Gunakan PAPSEL|Simpan Perubahan/);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('papsel.visitor.preferences'))),{language:'zh',theme:'dark'});
 await page.reload();await root('zh','dark');
 const data=await(await context.request.get(base+'/api/properties?limit=1')).json();assert.ok(data.items.length);const property=(await(await context.request.get(base+'/api/properties/'+data.items[0].slug)).json()).property;
 for(const route of ['/','/properti','/peta','/bandingkan','/faq','/syarat-ketentuan','/kebijakan-privasi','/masuk','/daftar','/properti/'+property.slug])await open(route);
 assert.equal(await page.locator('.property-description').textContent(),property.description);
 const rejected=await context.request.post(base+'/api/action',{headers:{Origin:base,'Accept-Language':'zh'},data:{action:'updatePreferences',preferences:{language:'zh'}}});assert.equal(rejected.status(),401);assert.match((await rejected.json()).error,/\p{Script=Han}/u);
 const email=`chinese-${randomUUID()}@example.test`,password=`Qa-${randomUUID()}!`;
 await action('register',{email,password,name:'Nama 中文 Tetap',acceptTerms:true});await open('/dashboard/pengaturan','id','light');form=await appearance();await save(form,'zh','dark');
 let me=await(await context.request.get(base+'/api/bootstrap')).json();assert.equal(me.user.preferences.language,'zh');assert.equal(me.user.name,'Nama 中文 Tetap');
 await page.reload();await root('zh','dark');form=await appearance();await choose(form,'en','light');await form.locator('.appearance-actions button').first().click();await root('zh','dark');assert.equal(await form.locator('input[value="zh"]').isChecked(),true);
 for(const theme of ['light','dark','system']){
  await page.emulateMedia({colorScheme:'light'});await save(form,'zh',theme);
  if(theme==='system'){await page.emulateMedia({colorScheme:'dark'});await root('zh','dark');await page.emulateMedia({colorScheme:'light'});await root('zh','light');}
 }
 await save(form,'zh','dark');
 for(const route of ['/dashboard','/dashboard/pasang-iklan','/dashboard/favorit','/dashboard/permintaan','/dashboard/laporan'])await open(route);
 for(const width of [1440,768,390]){await page.setViewportSize({width,height:1000});for(const route of ['/','/properti','/dashboard/pengaturan']){await open(route);if(route.endsWith('pengaturan'))await appearance();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width} ${route}`);}await page.screenshot({path:path.join(out,`settings-zh-dark-${width}.png`),fullPage:true});}
 await action('logout');await open('/');await action('login',{email,password});await open('/dashboard');me=await(await context.request.get(base+'/api/bootstrap')).json();assert.equal(me.user.preferences.language,'zh');
 if(process.env.QA_EMAIL&&process.env.QA_PASSWORD){await action('logout');await action('login',{email:process.env.QA_EMAIL,password:process.env.QA_PASSWORD});await action('updatePreferences',{preferences:{language:'zh',theme:'dark'}});for(const route of ['/admin','/admin/listings','/admin/inquiries','/admin/settings'])await open(route);}
 assert.deepEqual(errors,[]);
 const report={ok:true,locale:'zh',visitorSaveCancelReload:true,accountSaveCancelReload:true,accountRelogin:true,systemTheme:true,UGCIntact:true,adminChecked:Boolean(process.env.QA_EMAIL),checked,errors,output:out};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
