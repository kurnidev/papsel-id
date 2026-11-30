import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {translate,formatNumber,formatCurrency,formatDate,type Language} from '../lib/i18n';

// Execute the real dashboard TSX with deterministic network/router boundaries.
// Preference context is injected so both languages exercise the same render tree.
function dashboardModules(language:Language){
 const cache=new Map<string,any>();const require=createRequire(import.meta.url);
 function load(name:string):any{
  if(cache.has(name))return cache.get(name);
  const filename=path.resolve('components/dashboard',name+'.tsx');
  const source=fs.readFileSync(filename,'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  const module={exports:{}};cache.set(name,module.exports);
  const localRequire=(id:string):any=>{
   if(id==='@/components/shared/Preferences')return {useI18n:()=>({language,t:(message:string,vars?:Record<string,string|number>)=>translate(message,language,vars),formatNumber:(v:number)=>formatNumber(v,language),formatCurrency:(v:number)=>formatCurrency(v,language),formatDate:(v:string)=>formatDate(v,language)})};
   if(id==='@/components/shared/Api')return {useBootstrap:()=>({data:{user:{role:'super_admin',name:'Rumah',email:'person@example.com'},categories:['Tanah','Rumah'],locations:[],settings:{}},loading:false}),api:async()=>({}),act:async()=>({})};
   if(id==='@/components/shared/AppearanceSettings')return {AppearanceSettings:()=>React.createElement('form',{'data-appearance':true})};
   if(id==='next/link')return {__esModule:true,default:({children,...props}:any)=>React.createElement('a',props,children)};
   if(id==='next/navigation')return {usePathname:()=>'/dashboard',useRouter:()=>({}),useSearchParams:()=>new URLSearchParams()};
   if(id.endsWith('.css'))return {};
   if(id.startsWith('./')&&id!=='./model')return load(id.slice(2));
   if(id==='./model')return require(path.resolve('components/dashboard/model.ts'));
   if(id==='@/lib/property-presentation')return require(path.resolve('lib/property-presentation.ts'));
   return require(id);
  };
  vm.runInNewContext('(function(require,module,exports){'+code+'\n})',{console,URLSearchParams})(localRequire,module,module.exports);
  return module.exports;
 }
 return load;
}
test('real shared widgets render localized labels/status and retain property UGC',()=>{
 const load=dashboardModules('en'),ui=load('ui');
 const badge=renderToStaticMarkup(React.createElement(ui.Badge,{status:'pending_review'}));
 assert.match(badge,/Awaiting review/);
 const empty=renderToStaticMarkup(React.createElement(ui.Empty,{}));assert.match(empty,/No data yet/);
 const stats=renderToStaticMarkup(React.createElement(ui.Stats,{items:[{label:'Iklan Aktif',value:2}]}));assert.match(stats,/Active Listings/);
 const table=renderToStaticMarkup(React.createElement(ui.PropertyTable,{properties:[{id:'p',title:'Rumah',slug:'rumah',price:1,status:'draft',views:0,favorites:0,regency:'Tanah',createdAt:''}]}));
 assert.match(table,/>Rumah<\/a>/);assert.match(table,/Tanah/);assert.match(table,/Draft/);assert.ok(table.includes('>'+translate('Properti','en')+'</th>'));
 const id=dashboardModules('id')('ui');assert.match(renderToStaticMarkup(React.createElement(id.Badge,{status:'draft'})),/>Draf<\/span>/);
});
test('real listing form translates steps and categories while preserving stored category identifiers',()=>{
 const form=dashboardModules('en')('ListingForm');
 const markup=renderToStaticMarkup(React.createElement(form.ListingForm,{}));
 assert.match(markup,/Basic Information/);assert.match(markup,/List a Property/);assert.match(markup,/>Land<\/button>/);assert.match(markup,/>House<\/button>/);
});
test('real administrator section renders translated moderation labels and keeps content/reasons untouched',()=>{
 const modules=dashboardModules('en'),ui=modules('ui');
 ui.useResource=()=>({data:{user:{role:'super_admin'},users:[],properties:[{id:'p',title:'Rumah',price:10,regency:'Tanah',advertiser:{name:'Rumah'},status:'pending_review',createdAt:''}],locations:[]},loading:false,error:'',refresh:()=>{}});
 const admin=modules('Admin');
 const markup=renderToStaticMarkup(React.createElement(admin.Admin,{section:'listings'}));
 assert.match(markup,/Listing Moderation/);assert.match(markup,/Review Listing/);assert.match(markup,/Awaiting review/);assert.match(markup,/>Rumah<\/strong>/);assert.match(markup,/Tanah/);
 const listing=modules('ListingForm');
 const reason=renderToStaticMarkup(React.createElement(listing.ListingModerationNotice,{reason:'Rumah Tanah'}));
 assert.match(reason,/Moderation notes/);assert.match(reason,/>Rumah Tanah<\/p>/);
});
test('real workspace shell translates navigation and notification controls without translating account names',()=>{
 const markup=renderToStaticMarkup(React.createElement(dashboardModules('en')('Shell').Shell,{children:React.createElement('input',{defaultValue:'Rumah'})}));
 assert.match(markup,/MAIN MENU/);assert.match(markup,/My Listings/);assert.match(markup,/Notifications/);assert.match(markup,/>Rumah<\/strong>/);assert.match(markup,/value="Rumah"/);
});
test('real account profile renders translated navigation and retains user name/address fields',()=>{
 const account=dashboardModules('en')('Account');
 const markup=renderToStaticMarkup(React.createElement(account.SettingsPage,{data:{user:{name:'Rumah',email:'name@example.com',role:'user'},profile:{address:'Tanah',preferences:{}}},refresh:()=>{}}));
 assert.match(markup,/Appearance &amp; Language/);assert.match(markup,/Account Security/);assert.match(markup,/value="Rumah"/);assert.match(markup,/>Tanah<\/textarea>/);assert.match(markup,/Save Changes/);
});
