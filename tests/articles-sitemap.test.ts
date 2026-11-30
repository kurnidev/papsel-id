import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {createDatabase} from '../lib/db';
import {publicListingPredicate} from '../lib/listings';

test('sitemap includes only published due articles, never drafts, archived, future or display examples',async()=>{
 const db=await createDatabase({memory:true});const previous=process.env.NEXT_PUBLIC_SITE_URL;
 try{
  for(const [slug,status,when] of [['guide','published','2000-01-01'],['draft','draft',null],['old','archived','2000-01-01'],['scheduled','published','2999-01-01']])await db.query('INSERT INTO articles(id,slug,category,status,content,sources,published_at) VALUES($1,$1,$2,$3,$4,$5,$6)',[slug,'land-guide',status,JSON.stringify({id:{title:slug,excerpt:'Summary',body:'Body'}}),'[]',when]);
  const source=fs.readFileSync('app/sitemap.ts','utf8');const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;const exports:any={};
  new Function('require','exports',output)((id:string)=>{if(id==='@/lib/http')return {backend:async()=>({db})};if(id==='@/lib/listings')return {publicListingPredicate};throw Error(id)},exports);
  process.env.NEXT_PUBLIC_SITE_URL='https://example.test';const entries=await exports.default();
  assert.ok(entries.some((row:any)=>row.url==='https://example.test/wawasan'));
  assert.deepEqual(entries.filter((row:any)=>row.url.startsWith('https://example.test/wawasan/')).map((row:any)=>row.url),['https://example.test/wawasan/guide']);
  assert.ok(entries.find((row:any)=>row.url.endsWith('/wawasan/guide')).lastModified instanceof Date);
 }finally{if(previous===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=previous;await db.close()}
});
