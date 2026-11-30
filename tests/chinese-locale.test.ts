import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {normalisePreferences,preferenceInitScript,translate,formatDate,formatNumber} from '../lib/i18n';
import {requestLanguage} from '../lib/http';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {formatPropertyPrice} from '../lib/property-presentation';

test('Chinese runtime labels preserve land release and producing-plant meanings across namespaces',()=>{
 assert.equal(translate('Surat Pelepasan Tanah','zh'),'土地权利放弃书');
 assert.equal(translate('Tanaman produktif','zh'),'已投产作物');
});

test('Simplified Chinese survives preference normalization and before-paint initialization',()=>{
 assert.deepEqual(normalisePreferences({language:'zh',theme:'dark'}),{language:'zh',theme:'dark'});
 const root={lang:'',dataset:{} as Record<string,string>,style:{} as Record<string,string>};
 vm.runInNewContext(preferenceInitScript,{document:{documentElement:root,cookie:''},localStorage:{getItem:()=>JSON.stringify({language:'zh',theme:'dark'})},window:{matchMedia:()=>({matches:false})}});
 assert.equal(root.lang,'zh');assert.equal(root.dataset.theme,'dark');
 assert.equal(normalisePreferences({language:'xx'}).language,'id');
});
test('HTTP language negotiation supports Chinese tags and priorities without weakening fallback',()=>{
 for(const tag of ['zh','zh-CN','zh-Hans'])assert.equal(requestLanguage(new Request('http://localhost',{headers:{'accept-language':tag}})),'zh');
 assert.equal(requestLanguage(new Request('http://localhost',{headers:{'accept-language':'en;q=0.5,zh-CN;q=0.9'}})),'zh');
 assert.equal(requestLanguage(new Request('http://localhost',{headers:{'x-papsel-language':'zh','accept-language':'en'}})),'zh');
 assert.equal(requestLanguage(new Request('http://localhost',{headers:{'accept-language':'zh;q=0,en;q=0.5'}})),'en');
});
test('real appearance form offers Chinese without flags and retains existing language and save controls',()=>{
 const code=ts.transpileModule(fs.readFileSync('components/shared/AppearanceSettings.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const require=createRequire(import.meta.url),module={exports:{} as any};
 const localRequire=(id:string)=>id==='./Preferences'?{useI18n:()=>({t:(s:string)=>s}),usePreferences:()=>({language:'id',theme:'light',save:async()=>{},saving:false,error:null})}:require(id);
 new Function('require','module','exports',code)(localRequire,module,module.exports);
 const html=renderToStaticMarkup(React.createElement(module.exports.AppearanceSettings));
 for(const value of ['id','en','zh'])assert.match(html,new RegExp(`<input[^>]*name="language"[^>]*value="${value}"`),value);
 assert.match(html,/中文（简体）/);assert.match(html,/Simpan Perubahan/);assert.match(html,/Batal/);assert.doesNotMatch(html,/language-flag|🇮🇩|🇬🇧|🇨🇳/u);
});
test('Chinese rental quotes retain IDR and translate month year and growing-season basis',()=>{
 for(const [period,label] of [['month','月'],['year','年'],['season','种植季']]){
  const price=formatPropertyPrice({price:12345,transactionType:'rent',priceUnit:'hectare',rentalPeriod:period},'zh');
  assert.match(price,/IDR/);assert.match(price,/\/ha/);assert.ok(price.includes(label),price);
 }
});
test('every Chinese namespace covers exact source keys and interpolation placeholders with runtime precedence',()=>{
 const merged:Record<string,string>={};
 for(const namespace of ['public','dashboard','land','land-public','workflows','errors','common']){
  const en=JSON.parse(fs.readFileSync(`lib/locales/en/${namespace}.json`,'utf8'));
  const zh=JSON.parse(fs.readFileSync(`lib/locales/zh/${namespace}.json`,'utf8'));
  assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort(),namespace);
  for(const key of Object.keys(en)){
   assert.ok(typeof zh[key]==='string'&&zh[key].trim(),key);
   const tokens=(s:string)=>[...s.matchAll(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g)].map(m=>m[1]).sort();
   assert.deepEqual(tokens(zh[key]),tokens(en[key]),key);
  }
  Object.assign(merged,zh);
 }
 for(const [key,value] of Object.entries(merged))assert.equal(translate(key,'zh'),value,key);
 assert.equal(translate('Simpan Perubahan','zh'),'保存更改');
 assert.equal(translate('Nama properti UGC','zh'),'Nama properti UGC');
 assert.equal(formatNumber(12345.5,'zh'),new Intl.NumberFormat('zh-CN').format(12345.5));
 assert.equal(formatDate('2026-01-01T16:00:00Z','zh',{dateStyle:'long'}),new Intl.DateTimeFormat('zh-CN',{dateStyle:'long',timeZone:'Asia/Jayapura'}).format(new Date('2026-01-01T16:00:00Z')));
});
