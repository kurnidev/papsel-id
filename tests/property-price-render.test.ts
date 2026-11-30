import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {formatPropertyPrice,formatLandArea} from '../lib/property-presentation';

test('dashboard cards and tables retain rental unit and period in displayed prices',()=>{
 const require=createRequire(import.meta.url);
 const source=fs.readFileSync('components/dashboard/ui.tsx','utf8');
 const code=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const module={exports:{} as Record<string,any>};
 const localRequire=(id:string):any=>{
  if(id==='@/components/shared/Preferences')return {useI18n:()=>({language:'en',t:(s:string)=>s})};
  if(id==='@/components/shared/Api')return {};
  if(id==='@/lib/property-presentation')return {formatPropertyPrice,formatLandArea};
  if(id==='next/link')return {__esModule:true,default:({children,...props}:any)=>React.createElement('a',props,children)};
  if(id==='./model')return require(path.resolve('components/dashboard/model.ts'));
  return require(id);
 };
 vm.runInNewContext('(function(require,module,exports){'+code+'\n})')(localRequire,module,module.exports);
 const property={id:'rental',slug:'rental',title:'Sawah milik pemasang',category:'Sawah',price:12000000,transactionType:'rent',priceUnit:'hectare',rentalPeriod:'season',landArea:15000,images:[],status:'published',views:0,favorites:0,regency:'Merauke',createdAt:'2026-01-01'};
 for(const [component,props]of [['PropertyCard',{property}],['PropertyTable',{properties:[property]}]] as const){
  const html=renderToStaticMarkup(React.createElement(module.exports[component],props));
  assert.match(html,/12,000,000.*\/ha.*growing season/);
  assert.match(html,/Sawah milik pemasang/);
 }
});
