import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {translate,formatDate,type Language} from '../lib/i18n';

const dateOptions:Intl.DateTimeFormatOptions={day:'numeric',month:'short',year:'numeric'};
const expired={propertyId:'expired',title:'Tanah Merauke',expiresAt:'2030-01-02T00:00:00Z',expired:true};
function render(reminders:unknown,language:Language='id'){
 const filename='components/dashboard/ExpiryReminders.tsx';
 assert.ok(fs.existsSync(filename),'ExpiryReminders must render account expiry reminders');
 const source=fs.readFileSync(filename,'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const require=createRequire(import.meta.url),module={exports:{} as Record<string,any>};
 const localRequire=(id:string):any=>{
  if(id==='@/components/shared/Preferences')return {useI18n:()=>({t:(message:string)=>translate(message,language),formatDate:(value:string,options?:Intl.DateTimeFormatOptions)=>formatDate(value,language,options)})};
  if(id==='next/link')return {__esModule:true,default:({children,...props}:any)=>React.createElement('a',props,children)};
  return require(id);
 };
 new Function('require','module','exports',code)(localRequire,module,module.exports);
 return renderToStaticMarkup(React.createElement(module.exports.ExpiryReminders,{reminders}));
}

test('Indonesian expiry banner renders the real reminder, localized date and listing-management link',()=>{
 const html=render([expired]);
 for(const text of ['Pengingat masa berlaku iklan','Tanah Merauke','Kedaluwarsa','Kelola iklan',formatDate(expired.expiresAt,'id',dateOptions)])assert.ok(html.includes(text),text);
 assert.match(html,/href="\/dashboard\/iklan"/);
 assert.match(html,/<time dateTime="2030-01-02T00:00:00Z"/);
});

test('both languages distinguish expired listings from listings expiring within seven days',()=>{
 const upcoming={propertyId:'upcoming',title:'Rumah',expiresAt:'2030-01-07T00:00:00Z',expired:false};
 for(const language of ['id','en'] as const){
  const html=render([expired,upcoming],language);
  const expected=language==='id'?['Pengingat masa berlaku iklan','Kedaluwarsa','Berakhir dalam 7 hari','Kelola iklan']:['Listing expiry reminders','Expired','Expires within 7 days','Manage listings'];
  for(const text of [...expected,formatDate(upcoming.expiresAt,language,dateOptions)])assert.ok(html.includes(text),`${language}: ${text}`);
  assert.match(html,/Rumah/);
  assert.doesNotMatch(html,/land\./);
 }
});

test('missing, null and empty reminders render no banner',()=>{
 for(const reminders of [[],null,undefined])assert.equal(render(reminders),'');
});

test('reminder titles are escaped UGC and never become translations or executable markup',()=>{
 for(const language of ['id','en'] as const){
  const html=render([{...expired,title:'Rumah <img src=x onerror="alert(1)"> & Tanah'}],language);
  assert.ok(html.includes('Rumah &lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Tanah'));
  assert.doesNotMatch(html,/<img|<script/);
  assert.doesNotMatch(html,/email|notification|notifikasi|dikirim/i);
 }
});

test('dashboard mounts expiry reminders once in overview between the welcome and existing statistics',()=>{
 const source=fs.readFileSync('components/dashboard/Dashboard.tsx','utf8');
 assert.match(source,/import\s*\{ExpiryReminders\}\s*from\s*'\.\/ExpiryReminders'/);
 assert.equal([...source.matchAll(/<ExpiryReminders\b/g)].length,1);
 const overview=source.slice(source.indexOf('function Overview('),source.indexOf('export function ListingAvailabilityActions('));
 assert.match(overview,/<ExpiryReminders reminders=\{d\.expiryReminders\}\s*\/>/);
 assert.ok(overview.indexOf('db-welcome')<overview.indexOf('<ExpiryReminders'));
 assert.ok(overview.indexOf('<ExpiryReminders')<overview.indexOf('<Stats'));
});