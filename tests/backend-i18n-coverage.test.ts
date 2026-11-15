import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import en from '../lib/locales/en/errors.json';
import id from '../lib/locales/id/errors.json';
import {translate} from '../lib/i18n';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';

test('every static API error in backend and route handlers has explicit id/en dictionaries and matching placeholders',()=>{
 const files=(dir:string):string[]=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):entry.name.endsWith('.ts')?[path.join(dir,entry.name)]:[]);
 const keys=new Set([...files('lib').filter(file=>!file.includes('locales')),...files('app/api')].flatMap(file=>[...fs.readFileSync(file,'utf8').matchAll(/new ApiError\('([^']+)'/g)].map(match=>match[1])));
 const missing=[...keys].filter(key=>!Object.hasOwn(id,key)||!Object.hasOwn(en,key));assert.deepEqual(missing,[]);
 const vars=(s:string)=>[...s.matchAll(/\{([^{}]+)\}/g)].map(m=>m[1]).sort();
 assert.deepEqual(Object.keys(id).sort(),Object.keys(en).sort());
 for(const [key,value]of Object.entries(en)){assert.deepEqual(vars(value),vars(key),key);assert.equal(translate(key,'en'),value,key)}
});

test('password reset acknowledgement localizes from explicit context without revealing account existence',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const credentials={name:'Reset user',email:'reset-i18n@example.test',password:'LongPassword!123',acceptTerms:true};
  await app.action('register',credentials,{});
  const known=await app.action('forgotPassword',{email:credentials.email},{language:'en'});
  const unknown=await app.action('forgotPassword',{email:'missing@example.test'},{language:'en'});
  assert.deepEqual(known,unknown);assert.equal(known.message,'If an account exists and email delivery is enabled, a password reset link will be sent.');assert.equal(known.messageKey,'Jika akun ditemukan dan layanan email aktif, tautan pengaturan ulang akan dikirim.');
  assert.equal((await db.query('SELECT id FROM password_resets')).rows.length,0);
 }finally{await db.close()}
});

test('password reset email localizes static copy without translating or exposing its reset URL',async(t)=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 const original={url:process.env.MAIL_HTTP_URL,token:process.env.MAIL_HTTP_TOKEN,app:process.env.APP_URL};let delivery:any;
 try{
  process.env.MAIL_HTTP_URL='https://mail.invalid/send';process.env.MAIL_HTTP_TOKEN='fixture-only';process.env.APP_URL='https://papsel.example';
  t.mock.method(globalThis,'fetch',async(_url:any,init:any)=>{delivery=JSON.parse(init.body);return new Response('{}',{status:200})});
  await app.action('register',{name:'Email user',email:'mail-i18n@example.test',password:'LongPassword!123',acceptTerms:true},{});
  const response=await app.action('forgotPassword',{email:'mail-i18n@example.test'},{language:'en'});
  assert.equal(delivery.subject,'Reset your PAPSEL.ID password');assert.match(delivery.text,/Open https:\/\/papsel.example\/reset-password\?token=[a-f0-9]{64}\. The link expires in one hour\./);
  assert.equal(JSON.stringify(response).includes('token='),false);
  assert.equal((await db.query('SELECT id FROM password_resets')).rows.length,1);
 }finally{
  for(const [key,value]of Object.entries({MAIL_HTTP_URL:original.url,MAIL_HTTP_TOKEN:original.token,APP_URL:original.app})){if(value===undefined)delete process.env[key];else process.env[key]=value}
  await db.close();
 }
});