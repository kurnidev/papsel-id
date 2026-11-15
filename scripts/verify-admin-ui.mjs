import {chromium} from '@playwright/test';
const base=process.env.BASE_URL||'http://127.0.0.1:3001';
if(!process.env.QA_ADMIN_EMAIL||!process.env.QA_ADMIN_PASSWORD)throw Error('Provide QA_ADMIN_EMAIL and QA_ADMIN_PASSWORD');
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const context=await browser.newContext();const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/masuk');
 await page.getByLabel(/email/i).first().fill(process.env.QA_ADMIN_EMAIL);
 await page.getByLabel(/kata sandi/i).first().fill(process.env.QA_ADMIN_PASSWORD);
 await page.getByRole('button',{name:/masuk/i}).click();
 await page.waitForURL(/\/(admin|dashboard)/);
 const bootstrap=await context.request.get(base+'/api/bootstrap');const b=await bootstrap.json();
 if(b.user?.role!=='super_admin')throw Error('Expected super_admin session');console.log('PASS admin browser login/session');
 for(const section of ['overview','users','listings','inquiries','agents','locations','cms','settings','logs']) {
  await page.goto(base+(section==='overview'?'/admin':'/admin/'+section));
  await page.locator('h1').first().waitFor();
  await page.waitForTimeout(200);
  const r=await context.request.get(base+'/api/admin?section='+section);
  if(r.status()!==200)throw Error('Admin API '+section+' '+r.status());
  if(await page.getByText('403 — Akses terbatas',{exact:true}).count())throw Error('Admin UI forbidden '+section);
  console.log('PASS admin section',section,await page.locator('h1').first().innerText());
 }
 if(errors.length)throw Error('Browser errors: '+errors.join('; '));
 console.log('PASS all admin sections without JS page errors');
 await context.close();
}finally{await browser.close();}
