import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const base=process.env.BASE_URL||'http://127.0.0.1:3002',out=path.join(process.env.TMPDIR||process.cwd(),'papsel-brand-qa');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext(),page=await context.newPage(),errors=[],checked=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultNavigationTimeout(90000);
 const action=async(action,payload={})=>{const response=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action,...payload}});assert.ok(response.ok(),action);return response.json();};
 await action('login',{email:process.env.QA_EMAIL,password:process.env.QA_PASSWORD});
 for(const theme of ['light','dark']){
  await action('updatePreferences',{preferences:{language:'id',theme}});
  for(const width of [1440,390])for(const route of ['/','/dashboard','/admin']){
   await page.setViewportSize({width,height:1000});await page.goto(base+route);await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
   const dashboard=route!=='/';if(dashboard&&width===390)await page.locator('.db-mobile-menu').click();
   const logo=page.locator(dashboard?'.db-logo img':'.site-header .brand img');await logo.waitFor({state:'visible'});
   const result=await logo.evaluate(async img=>{await img.decode();const s=getComputedStyle(img),r=img.getBoundingClientRect();return {src:img.getAttribute('src'),background:s.backgroundColor,padding:s.padding,filter:s.filter,width:r.width,height:r.height,naturalWidth:img.naturalWidth};});
   assert.equal(result.src,'/brand/logo.png');assert.equal(result.naturalWidth,1535);assert.equal(result.filter,'none');assert.ok(result.width>0&&result.height>0);if(dashboard){assert.equal(result.background,'rgba(0, 0, 0, 0)');assert.equal(result.padding,'0px');}else{assert.equal(await logo.locator('..').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(0, 61, 47)');}
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const name=`${route==='/'?'public':route.slice(1)}-${theme}-${width}.png`;await page.screenshot({path:path.join(out,name)});checked.push({route,theme,width,...result});
  }
 }
 assert.deepEqual(errors,[]);const report={ok:true,isolatedDatabase:true,checked,errors,output:out};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
