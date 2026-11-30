import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {chromium} from '@playwright/test';

test('shared brand asset is the exact supplied transparent PAPSEL.ID logo',async()=>{
 const bytes=fs.readFileSync('public/brand/logo.png');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'e7e144e34a96f7cdb93b256bd180668287599d330916bbddfe46451c9343065d');
 const metadata=await sharp(bytes).metadata();assert.equal(metadata.hasAlpha,true);
 assert.equal(metadata.width,1535);assert.equal(metadata.height,1024);
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.equal(data[info.channels-1],0,'canvas corner must be transparent');
 for(const file of ['components/public/UI.tsx','components/dashboard/Shell.tsx'])assert.ok(fs.readFileSync(file,'utf8').includes('src="/brand/logo.png"'),file);
});

test('public logo has a consistent forest-green contrast surface without changing the artwork',async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage();const css=['app/globals.css','app/themes.css','app/theme-tokens.css'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
  for(const theme of ['light','dark'])for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   await page.setContent(`<html data-theme="${theme}"><head><style>${css}</style></head><body><a class="brand" href="/"><img alt="PAPSEL.ID" src="data:image/png;base64,${fs.readFileSync('public/brand/logo.png').toString('base64')}"/></a></body></html>`);
   const result=await page.locator('.brand').evaluate(el=>{const image=el.querySelector('img')!,s=getComputedStyle(el),r=el.getBoundingClientRect(),i=image.getBoundingClientRect();return {background:s.backgroundColor,radius:s.borderRadius,filter:getComputedStyle(image).filter,width:r.width,height:r.height,imageInside:i.left>=r.left&&i.right<=r.right&&i.top>=r.top&&i.bottom<=r.bottom};});
   assert.equal(result.background,'rgb(0, 61, 47)');assert.equal(result.radius,'8px');assert.equal(result.filter,'none');assert.equal(result.width,width===390?119:162);assert.equal(result.height,width===390?68:75);assert.equal(result.imageInside,true);
  }
 }finally{await browser.close();}
});

test('dashboard and admin logo have no white backing or padding in either theme',async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage();const css=fs.readFileSync('components/dashboard/dashboard.css','utf8')+'\n'+fs.readFileSync('app/theme-tokens.css','utf8');
  for(const theme of ['light','dark'])for(const admin of [false,true]){
   await page.setContent(`<html data-theme="${theme}"><head><style>${css}</style></head><body><div class="db-app ${admin?'db-admin':''}"><aside class="db-sidebar"><a class="db-logo" href="/"><img alt="PAPSEL.ID" src="data:image/png;base64,${fs.readFileSync('public/brand/logo.png').toString('base64')}"/></a></aside></div></body></html>`);
   const style=await page.locator('.db-logo img').evaluate(async(img)=>{await (img as HTMLImageElement).decode();const s=getComputedStyle(img),r=img.getBoundingClientRect();return {background:s.backgroundColor,padding:s.padding,fit:s.objectFit,filter:s.filter,width:r.width,height:r.height};});
   assert.equal(style.background,'rgba(0, 0, 0, 0)');assert.equal(style.padding,'0px');assert.equal(style.fit,'contain');assert.equal(style.filter,'none');assert.ok(style.width>0&&style.height>0&&style.height<=76);
  }
 }finally{await browser.close();}
});
