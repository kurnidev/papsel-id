import {chromium} from '@playwright/test';
import {execFileSync,spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:3002';
const dir=path.join(process.env.TMPDIR||process.cwd(),`papsel-fixed-qa-${randomUUID()}`);
const qaRoot=path.join(dir,'app');fs.mkdirSync(qaRoot,{recursive:true});
for(const entry of ['app','components','lib','migrations'])fs.cpSync(entry,path.join(qaRoot,entry),{recursive:true});
for(const entry of ['package.json','tsconfig.json','next-env.d.ts','next.config.ts'])fs.copyFileSync(entry,path.join(qaRoot,entry));
// On Windows webpack otherwise resolves Discovery to the case-insensitive discovery.mjs helper.
const qaConfig=path.join(qaRoot,'next.config.ts');fs.writeFileSync(qaConfig,fs.readFileSync(qaConfig,'utf8').replace('serverExternalPackages:',"webpack(config){config.resolve.extensions=['.tsx','.ts',...config.resolve.extensions];return config},serverExternalPackages:"));
for(const entry of ['node_modules','public'])fs.symlinkSync(path.resolve(entry),path.join(qaRoot,entry),'junction');
const password=`Qa-${randomUUID()}!`,email=`admin-${randomUUID()}@example.test`;
const env={...process.env,DATABASE_URL:'',PGLITE_DATA_DIR:path.join(dir,'db'),APP_URL:base,QA_EMAIL:email,QA_PASSWORD:password};
let server,browser;let serverLog='';
try{
 try{await fetch(base,{signal:AbortSignal.timeout(1000)});throw new Error('Port3002 occupied; refusing to touch unrelated server')}catch(e){if(e.message.includes('occupied'))throw e}
 execFileSync(process.execPath,['--import','tsx','-e',`import {createDatabase} from './lib/db';import {bootstrapAdmin,seedDemo} from './lib/operations';(async()=>{const db=await createDatabase();try{await bootstrapAdmin(db,{ADMIN_EMAIL:process.env.QA_EMAIL,ADMIN_PASSWORD:process.env.QA_PASSWORD,ADMIN_NAME:'QA Admin Tampilan'});await seedDemo(db)}finally{await db.close()}})().catch(e=>{console.error(e);process.exit(1)})`],{env,stdio:['ignore','pipe','pipe']});
 server=spawn(process.execPath,[path.resolve('node_modules/next/dist/bin/next'),'dev','--webpack','--hostname','127.0.0.1','--port','3002'],{env,cwd:qaRoot,stdio:['ignore','pipe','pipe']});
 server.stdout.on('data',data=>serverLog+=data);server.stderr.on('data',data=>serverLog+=data);
 const until=Date.now()+90000;let ready=false;
 while(Date.now()<until){if(server.exitCode!==null)throw Error(serverLog);try{const r=await fetch(base+'/api/bootstrap',{signal:AbortSignal.timeout(3000)});if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,500))}
 assert.ok(ready,'QA server readiness: '+serverLog.slice(-2000));
 browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({colorScheme:'dark',locale:'en-US'});const page=await context.newPage();page.setDefaultNavigationTimeout(90000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const login=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{action:'login',email,password}});assert.ok(login.ok(),await login.text());
 const checked=[];
 for(const section of ['overview','users','listings','inquiries','agents','locations','cms','settings','logs']){
  const route=section==='overview'?'/admin':'/admin/'+section;const response=await page.goto(base+route);assert.equal(response.status(),200);await page.locator('.db-page-heading h1').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),'id');assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'light');assert.equal(await page.locator('.pref-controls').count(),0);
  const api=await context.request.get(base+'/api/admin?section='+section);assert.equal(api.status(),200,route);checked.push(route);
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,adminRoutes:checked,jsErrors:errors,isolatedDatabase:true},null,2));
 await new Promise((resolve,reject)=>{const qa=spawn(process.execPath,[process.env.QA_SCRIPT||'scripts/verify-global-preferences.mjs'],{env:{...env,BASE_URL:base},stdio:['ignore','pipe','pipe']});qa.stdout.on('data',data=>process.stdout.write(data));qa.stderr.on('data',data=>process.stderr.write(data));qa.on('error',reject);qa.on('exit',code=>code===0?resolve():reject(Error('Display QA exit '+code)));});
}catch(error){console.error('QA server diagnostics:',serverLog.slice(-10000));throw error}finally{
 if(browser)await browser.close();
 if(server){try{execFileSync('taskkill.exe',['/PID',String(server.pid),'/T','/F'],{stdio:'ignore'})}catch{server.kill()}}
 fs.rmSync(dir,{recursive:true,force:true});
}
