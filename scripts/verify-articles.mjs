import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const base=process.env.BASE_URL||'http://127.0.0.1:3003';
const output=path.join(process.env.TMPDIR||process.cwd(),'papsel-articles-qa');fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});const checked=[],errors=[];
try{
 for(const language of ['id','en','zh'])for(const theme of ['light','dark'])for(const width of [1440,1024,390]){
  const context=await browser.newContext({viewport:{width,height:900}});await context.addInitScript(p=>localStorage.setItem('papsel.visitor.preferences',JSON.stringify(p)),{language,theme});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  for(const route of ['/wawasan','/wawasan/contoh-panduan']){
   const r=await page.goto(base+route);assert.equal(r.status(),200);await page.waitForFunction(l=>document.documentElement.lang===l,language);
   await page.waitForFunction(()=>!document.querySelector('h1')?.textContent?.includes('articles.'));
   if(language!=='id')await page.waitForFunction(l=>document.querySelector('h1')?.textContent?.includes(l==='en'?'Information':'资讯')||document.querySelector('h1')?.textContent?.includes(l==='en'?'Buying':'购买'),language);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,route+' overflow '+width);
   if(route.endsWith('contoh-panduan')){assert.ok(await page.locator('.insight-preview-notice').isVisible());assert.ok(await page.locator('meta[name=robots]').getAttribute('content').then(t=>t.includes('noindex')));await page.locator('.insight-toc a[href^="#"]').first().click();assert.ok(new URL(page.url()).hash)}
   await page.waitForLoadState('networkidle');await page.evaluate(()=>{document.activeElement?.blur();scrollTo({top:0,behavior:'instant'})});
   if(language==='id'&&width!==1024)await page.screenshot({path:path.join(output,`${route.endsWith('contoh-panduan')?'detail':'index'}-${theme}-${width}.png`),fullPage:true});
   checked.push({language,theme,width,route});
  }
  if(width===390){await page.getByRole('button',{name:language==='id'?'Buka menu navigasi':language==='en'?'Open navigation menu':'打开导航菜单'}).click().catch(async()=>page.locator('.mobile-menu').click());assert.ok(await page.locator('.main-nav a[href="/wawasan"]').isVisible());}
  await context.close();
 }
 const context=await browser.newContext();const page=await context.newPage();const missing=await page.goto(base+'/wawasan/tidak-ada-artikel-qa');assert.equal(missing.status(),404);await context.close();
 assert.deepEqual(errors,[]);const report={ok:true,checked,errors};fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({ok:true,combinations:checked.length,errors,output},null,2));
}finally{await browser.close()}
