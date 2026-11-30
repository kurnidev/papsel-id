import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const base=process.env.CMS_TEST_URL||'http://127.0.0.1:3003';

test('homepage consumes approved CMS text and banners from bootstrap without database writes',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.route('**/api/bootstrap',async route=>{
   const response=await route.fetch();const data=await response.json();
   await route.fulfill({response,json:{...data,settings:{...data.settings,homepage:JSON.stringify({heroTitle:'Informasi properti pilihan CMS',heroSubtitle:'Konten beranda dari administrator.'}),banners:JSON.stringify([{title:'Pengumuman CMS',description:'Lihat panduan publikasi.',href:'/cara-kerja',label:'Baca panduan'}])}}});
  });
  await page.goto(base);
  await page.waitForFunction(()=>document.querySelector('.hero h1')?.textContent==='Informasi properti pilihan CMS',{},{timeout:10000});
  assert.equal(await page.locator('.hero p').first().textContent(),'Konten beranda dari administrator.');
  assert.equal(await page.getByRole('heading',{name:'Pengumuman CMS'}).count(),1);
  assert.equal(await page.getByRole('link',{name:'Baca panduan'}).getAttribute('href'),'/cara-kerja');
  assert.match(await page.locator('body').innerText(),/Periksa sebelum bertransaksi/);
  assert.match(await page.locator('body').innerText(),/bukan pemilik properti/);
 }finally{for(const context of browser.contexts())for(const page of context.pages())await page.unrouteAll({behavior:'wait'});await browser.close();}
});

test('browser renders hostile CMS text inertly with no unsafe URLs or hydration errors',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&/hydrat/i.test(message.text()))errors.push(message.text());});
  await page.route('**/api/bootstrap',async route=>{
   const response=await route.fetch();const data=await response.json();
   await route.fulfill({response,json:{...data,settings:{...data.settings,homepage:JSON.stringify({heroTitle:'<img src=x onerror="window.cmsExecuted=true">',heroSubtitle:'<script>window.cmsExecuted=true</script>',ctaHref:'javascript:window.cmsExecuted=true',heroImage:'data:image/svg+xml,<svg onload=alert(1)>'}),banners:JSON.stringify([{title:'CMS safety banner',description:'<iframe src="javascript:alert(1)"></iframe>',href:'//evil.test',image:'https://evil.test/tracker.jpg'}])}}});
  });
  const response=await page.goto(base);
  assert.match(await response!.text(),/Temukan Properti Terbaik/);
  await page.waitForFunction(()=>document.querySelector('.hero h1')?.textContent?.startsWith('<img'));
  assert.equal(await page.locator('.hero h1 img,.hero p script,.cms-banners iframe,.cms-banners a,.cms-banners img').count(),0);
  assert.equal(await page.locator('.hero-links>a').first().getAttribute('href'),'/properti');
  assert.equal(await page.evaluate(()=>Boolean((window as unknown as {cmsExecuted?:boolean}).cmsExecuted)),false);
  assert.deepEqual(errors,[]);
 }finally{for(const context of browser.contexts())for(const page of context.pages())await page.unrouteAll({behavior:'wait'});await browser.close();}
});

test('region photos are explicitly illustrative and mobile card/form text and controls remain usable',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(base);
  await page.locator('.location-card').first().waitFor();
  const regionImages:Record<string,string>={Asmat:'/images/location-asmat.jpg','Boven Digoel':'/images/location-boven-digoel.jpg',Mappi:'/images/location-mappi.jpg',Merauke:'/images/location-merauke.jpg'};
  assert.equal(await page.locator('.location-card').count(),4);
  for(const card of await page.locator('.location-card').all()){
   const name=(await card.locator('h3').innerText()).trim();
   assert.equal(await card.locator('img').getAttribute('src'),regionImages[name],name);
  }
  for(const card of await page.locator('.location-card').all())assert.match(await card.innerText(),/Foto ilustrasi/);
  await page.locator('.property-card').first().waitFor();
  const metadata=await page.locator('.property-card').first().locator('.card-location,.card-specs,.card-footer,.card-price small').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,size:parseFloat(getComputedStyle(n).fontSize)})));
  for(const node of metadata)assert.ok(node.size>=13,`${node.text}: ${node.size}px`);
  const heroLabels=await page.locator('.hero-search label>span').evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
  for(const size of heroLabels)assert.ok(size>=13,`hero label ${size}px`);
  await page.goto(base+'/kontak');
  const labels=await page.locator('.contact-form label').evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
  for(const size of labels)assert.ok(size>=14,`contact label ${size}px`);
  const controls=await page.locator('.contact-form input:not([type=checkbox]),.contact-form select,.contact-form button').evaluateAll(nodes=>nodes.map(n=>({tag:n.tagName,height:n.getBoundingClientRect().height})));
  for(const control of controls)assert.ok(control.height>=44,`${control.tag}: ${control.height}px`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await browser.close();}
});
