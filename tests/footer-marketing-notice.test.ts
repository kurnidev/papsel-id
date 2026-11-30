import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const base=process.env.CMS_TEST_URL||'http://127.0.0.1:3003';
test('public footer important information matches the approved About notice',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  await page.goto(base+'/tentang');
  const about=page.locator('main .legal');
  const title=await about.locator('strong').innerText();
  const message=await about.locator('p').innerText();
  assert.equal(title,'Informasi Penting');
  assert.match(message,/komisi pemasaran/);
  assert.equal(message.split('\n\n').length,3);
  await page.goto(base);
  const footer=page.locator('footer .legal');
  assert.equal(await footer.locator('strong').innerText(),title);
  assert.equal(await footer.locator('p').innerText(),message);
  assert.equal(await footer.locator('p').evaluate(p=>getComputedStyle(p).whiteSpace),'pre-line');
  assert.equal(await footer.getAttribute('class'),'legal compact');
 }finally{await browser.close();}
});
