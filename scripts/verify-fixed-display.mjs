import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.BASE_URL||'http://127.0.0.1:3001';
const browser=await chromium.launch({channel:'msedge',headless:true});
const context=await browser.newContext({locale:'en-US',colorScheme:'dark'});
const page=await context.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await context.addCookies([{name:'papsel.language',value:'en',url:base},{name:'papsel.theme',value:'dark',url:base}]);
await context.addInitScript(()=>{localStorage.setItem('papsel.language','en');localStorage.setItem('papsel.theme','system')});
const checked=[];
async function open(route){const response=await page.goto(base+route);assert.equal(response.status(),200,route);await page.locator('main').first().waitFor();await page.waitForTimeout(200);assert.equal(await page.locator('html').getAttribute('lang'),'id',route);assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'light',route);assert.equal(await page.locator('.pref-controls').count(),0,route);checked.push(route)}
try{
 for(const route of ['/','/properti','/peta','/tentang','/cara-kerja','/kontak','/faq','/syarat-ketentuan','/kebijakan-privasi','/disclaimer','/masuk','/daftar','/lupa-password','/reset-password','/agen'])await open(route);
 const list=await(await context.request.get(base+'/api/properties?limit=1')).json();
 assert.ok(list.items.length);const property=(await(await context.request.get(base+'/api/properties/'+list.items[0].slug)).json()).property;
 await open('/properti/'+property.slug);assert.equal(await page.locator('.property-description').textContent(),property.description);
 const email=`qa-fixed-${randomUUID()}@example.com`,password=`Qa-${randomUUID()}!`;
 async function action(action,payload={}){const r=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action,...payload}});assert.ok(r.ok(),action+': '+await r.text());return r.json()}
 await action('register',{email,password,name:'QA Tampilan Tetap',acceptTerms:true});
 const me=await(await context.request.get(base+'/api/bootstrap')).json();if(!me.user)await action('login',{email,password});
 for(const route of ['/dashboard','/dashboard/cari-properti','/dashboard/pasang-iklan','/dashboard/iklan','/dashboard/favorit','/dashboard/permintaan','/dashboard/statistik','/dashboard/pengunjung','/dashboard/laporan','/dashboard/agen','/dashboard/bantuan','/dashboard/pengaturan'])await open(route);
 await page.getByRole('button',{name:'Tampilan & Bahasa'}).click();
 const panel=page.locator('.db-settings-layout .db-panel');await panel.getByText('Bahasa Indonesia',{exact:true}).waitFor();
 assert.equal(await panel.locator('select,input,button').count(),0,'Read-only appearance panel has no unnecessary controls');
 await page.locator('button.db-account').click();assert.equal(await page.locator('.db-popover').getByText('English',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Keluar',exact:true}).click();await page.waitForURL(/masuk/);
 await action('login',{email,password});await open('/dashboard/pengaturan');
 for(const width of [1440,1024,768,390]){await page.setViewportSize({width,height:900});for(const route of ['/','/properti','/dashboard/pengaturan']){await open(route);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No overflow '+width+' '+route)}}
 assert.deepEqual(errors,[],'Browser JavaScript errors');
 console.log(JSON.stringify({ok:true,navigations:checked.length,uniqueRoutes:[...new Set(checked)],viewports:[1440,1024,768,390],oldPreferencesIgnored:true,registrationLoginLogout:true,userContentUnchanged:true,jsErrors:errors},null,2));
}finally{await browser.close()}
