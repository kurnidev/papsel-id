import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL;
if(!base||!process.env.QA_EMAIL||!process.env.QA_PASSWORD)throw Error('Use isolated admin QA harness');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext();const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const login=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action:'login',email:process.env.QA_EMAIL,password:process.env.QA_PASSWORD}});assert.ok(login.ok());
 const payload={slug:'panduan-qa-wawasan',category:'land-guide',status:'draft',coverImage:'',coverAlt:'',content:{id:{title:'Panduan QA Merauke',excerpt:'Artikel pengujian terisolasi.',body:'## Langkah awal\n\nIsi uji aman, bukan panduan resmi.\n\n- Dokumen\n- Lokasi'}},sources:[{label:'Sumber QA',url:'https://www.atrbpn.go.id/'}]};
 async function action(action,p){const r=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action,...p}});assert.ok(r.ok(),await r.text());return r.json()}
 const created=await action('saveArticle',payload);const id=created.id;
 const getAdmin=async()=>(await (await context.request.get(base+'/api/admin/articles')).json()).items.find(item=>item.id===id);
 assert.equal((await getAdmin()).status,'draft');assert.equal((await context.request.get(base+'/api/articles/'+payload.slug)).status(),404);
 await page.goto(base+'/admin/artikel');const row=page.locator('tbody tr').filter({hasText:payload.content.id.title});await row.waitFor();assert.ok(await page.locator('a[href="/admin/artikel"]').count());
 await row.locator('button').first().click();await page.locator('input[name="title-id"]').fill('Panduan QA Merauke diperbarui');payload.content.id.title='Panduan QA Merauke diperbarui';
 await page.locator('button[value="draft"]').click();await page.locator('.db-alert.success').waitFor();assert.equal((await getAdmin()).content.id.title,payload.content.id.title);
 await page.locator('button[data-action="preview"]').click();await page.locator('button[value="published"]').click();await page.locator('.db-alert.success').waitFor();let saved=await getAdmin();assert.equal(saved.status,'published');assert.ok(saved.publishedAt);
 const publicGet=await context.request.get(base+'/api/articles/'+payload.slug);assert.equal(publicGet.status(),200);assert.equal((await publicGet.json()).article.id,id);
 // Compile the dynamic detail route before the browser click: cold webpack HMR can reload the index mid-transition.
 const detailWarmup=await context.request.get(base+'/wawasan/'+payload.slug);assert.equal(detailWarmup.status(),200);assert.ok((await detailWarmup.text()).includes(payload.content.id.title));
 await page.goto(base+'/wawasan');await page.waitForLoadState('networkidle');await page.getByRole('link',{name:payload.content.id.title,exact:true}).click();await page.waitForURL('**/wawasan/'+payload.slug);await page.getByRole('heading',{name:'Langkah awal',exact:true}).waitFor();
 await page.goto(base+'/wawasan');await page.locator('input[type="search"]').fill('tidak-cocok-qa');await page.getByText('Belum ada artikel yang cocok',{exact:true}).waitFor();await page.locator('input[type="search"]').fill('QA Merauke');await page.getByRole('link',{name:payload.content.id.title,exact:true}).waitFor();
 await page.goto(base+'/admin/artikel');page.once('dialog',dialog=>dialog.accept());await page.locator('tbody tr').filter({hasText:payload.content.id.title}).locator('button').nth(1).click();await page.locator('.db-alert.success').waitFor();assert.equal((await getAdmin()).status,'archived');assert.equal((await context.request.get(base+'/api/articles/'+payload.slug)).status(),404);assert.ok(!(await (await context.request.get(base+'/api/articles')).json()).items.some(item=>item.id===id));
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,id,checks:['draft hidden','admin persisted readback','published real API','public navigation and body','search','archive hidden'],errors},null,2));
}finally{await browser.close()}
