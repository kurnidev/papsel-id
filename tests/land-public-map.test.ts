import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import path from 'node:path';

test('illustrative boundaries never render approximate private geometry and reject invalid polygons',async()=>{
 const m=await import('../components/public/map-model').catch(()=>({} as any));assert.equal(typeof m.publicBoundary,'function');
 const boundary=[[-8,140],[-8.1,140],[-8.1,140.1]];
 assert.deepEqual(m.publicBoundary({locationPrecision:'exact',boundary}),boundary);
 assert.deepEqual(m.publicBoundary({locationPrecision:'approximate',boundary}),[]);
 for(const invalid of [[],boundary.slice(0,2),[[91,140],[-8,140],[-8,140]],[[NaN,140],[-8,140],[-8,140]],Array(101).fill([-8,140])])assert.deepEqual(m.publicBoundary({boundary:invalid}),[]);
});
test('Leaflet survives rapid property rerenders and StrictMode remounts without removed-map errors',async()=>{
 const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import PropertyMap from './components/public/PropertyMap';const root=createRoot(document.getElementById('app'));const p={id:'test',slug:'test',title:'Fixture',price:100,latitude:-8,longitude:140,locationPrecision:'exact',boundary:[[-8,140],[-8.01,140],[-8.01,140.01]]};window.draw=(show=true)=>root.render(React.createElement(React.StrictMode,null,show?React.createElement(PropertyMap,{properties:[p]}):null));window.draw();`;
 const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"'},tsconfig:path.resolve('tsconfig.json')});
 const browser=await chromium.launch({headless:true});try{const page=await browser.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://*.tile.openstreetmap.org/**',r=>r.abort());await page.setContent('<div id="app"></div><style>.property-map{height:400px;width:600px}</style>');await page.addScriptTag({content:bundle.outputFiles[0].text});await page.waitForSelector('.leaflet-marker-icon');
 for(let i=0;i<5;i++){await page.evaluate(()=>{(window as any).draw(false)});await page.evaluate(()=>{(window as any).draw(true)});await page.waitForSelector('.leaflet-marker-icon');}
 await page.waitForTimeout(250);assert.deepEqual(errors,[]);assert.equal(await page.locator('.leaflet-marker-icon').count(),1);assert.equal(await page.locator('.leaflet-overlay-pane path').count(),1);
 }finally{await browser.close();}
});
