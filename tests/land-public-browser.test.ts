import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import path from 'node:path';

async function bundle(entry:string){const result=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"production"','process.env':'{}'},tsconfig:path.resolve('tsconfig.json')});return result.outputFiles[0].text;}

test('saved search uses authenticated explicit action contract and confirms exact account record; guest cannot submit',async()=>{
 const script=await bundle(`import React from 'react';import{createRoot}from'react-dom/client';import{SaveSearch}from'./components/public/SearchWorkflows';const root=createRoot(document.getElementById('app'));window.draw=(user)=>root.render(React.createElement(SaveSearch,{query:'q=Merauke&transactionType=rent&priceUnit=hectare&rentalPeriod=year&page=2&sort=newest',user}));window.draw(null);`);
 const browser=await chromium.launch({headless:true});try{const page=await browser.newPage();page.on('pageerror',e=>console.log('BROWSER ERROR',e.message));const actions:any[]=[];let confirmed=false;
 await page.route('http://fixture.test/**',async route=>{const url=new URL(route.request().url());if(url.pathname==='/api/action'){const payload=route.request().postDataJSON();actions.push(payload);return route.fulfill({json:{ok:true,id:'owned-search'}});}if(url.pathname==='/api/dashboard'){confirmed=true;return route.fulfill({json:{savedSearches:[{id:'owned-search',name:'Lahan tahunan'}]}});}return route.fulfill({contentType:'text/html',body:'<div id="app"></div>'});});
 await page.goto('http://fixture.test/');await page.addScriptTag({content:script});await page.waitForSelector('a[href^="/masuk"]');assert.equal(await page.locator('button[type=submit]').count(),0);assert.equal(actions.length,0);
 await page.evaluate(()=>{(window as any).draw({id:'owner',name:'Owner'})});await page.locator('input[name=savedSearchName]').fill('Lahan tahunan');await page.locator('button[type=submit]').click();await page.getByRole('status').waitFor();assert.equal(confirmed,true);assert.deepEqual(actions,[{action:'saveSearch',name:'Lahan tahunan',filters:{q:'Merauke',transactionType:'rent',priceUnit:'hectare',rentalPeriod:'year'}}]);assert.match(await page.getByRole('status').innerText(),/Pencarian tersimpan/);
 }finally{await browser.close();}
});

test('comparison controls persist only real identifiers, stay capped at three, remove accessibly and restore on reload',async()=>{
 const script=await bundle(`import React from'react';import{createRoot}from'react-dom/client';import{ComparisonProvider,CompareButton,ComparisonNav}from'./components/public/Comparison';const records=['a','b','c','d'].map(id=>({id,slug:'slug-'+id,title:'Not persisted'}));createRoot(document.getElementById('app')).render(React.createElement(ComparisonProvider,null,...records.map(p=>React.createElement('section',{'data-id':p.id,key:p.id},React.createElement(CompareButton,{property:p}))),React.createElement(ComparisonNav)));`);
 const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>console.log('BROWSER ERROR',e.message));await page.route('http://fixture.test/**',route=>route.fulfill({contentType:'text/html',body:'<div id="app"></div>'}));await page.goto('http://fixture.test/');await page.addScriptTag({content:script});await page.waitForFunction(()=>!document.querySelector('button')?.disabled);
 for(const id of ['a','b','c'])await page.locator(`[data-id=${id}] button`).click();assert.equal(await page.locator('[data-id=d] button').isDisabled(),true);assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('papsel.property.comparison.v1')!)),['a','b','c'].map(id=>({id,slug:'slug-'+id})));
 await page.reload();await page.addScriptTag({content:script});await page.waitForSelector('[data-id=a] button[aria-pressed=true]');assert.match(await page.locator('a[href="/bandingkan"]').innerText(),/3\/3/);await page.locator('[data-id=b] button').click();assert.equal(await page.locator('[data-id=d] button').isDisabled(),false);assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('papsel.property.comparison.v1')!).map((p:any)=>p.id)),['a','c']);
 }finally{await browser.close();}
});
