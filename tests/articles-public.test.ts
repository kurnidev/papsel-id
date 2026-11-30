import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {cmsHref} from '../components/public/Cms';
import fs from 'node:fs';
import ts from 'typescript';
import * as React from 'react';
import {createRequire} from 'node:module';

async function components(){const m=await import('../components/public/Articles').catch(()=>null);assert.ok(m,'Wawasan components must exist');return m}
const article={id:'real',slug:'panduan-asli',category:'land-guide',status:'published',coverImage:'',coverAlt:'',content:{id:{title:'Panduan <Merauke>',excerpt:'Informasi dari redaksi',body:'## Sebelum memulai\n\nPeriksa <script>alert(1)</script>\n\n- Dokumen\n- Lokasi'}},sources:[{label:'Sumber resmi',url:'https://www.atrbpn.go.id/'}],publishedAt:'2026-11-29T00:00:00.000Z',updatedAt:'2026-11-29T00:00:00.000Z'} as const;

test('Wawasan list renders real records, category search controls and clearly separate example',async()=>{
 const {ArticlesIndex}=await components();const html=renderToStaticMarkup(createElement(ArticlesIndex,{items:[article] as any}));
 assert.match(html,/Informasi &amp; Panduan Properti/);assert.match(html,/href="\/wawasan\/panduan-asli"/);
 assert.match(html,/Panduan &lt;Merauke&gt;/);assert.match(html,/type="search"/);assert.match(html,/aria-pressed="true"/);
 assert.match(html,/contoh/);assert.match(html,/belum diterbitkan/);
});
test('article template renders safe structured text, dates, references and reading navigation',async()=>{
 const {ArticleDetail}=await components();const html=renderToStaticMarkup(createElement(ArticleDetail,{article:article as any,related:[]}));
 assert.match(html,/<h2 id="bagian-0">Sebelum memulai<\/h2>/);assert.match(html,/href="#bagian-0"/);
 assert.match(html,/<li>Dokumen<\/li>/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
 assert.match(html,/https:\/\/www.atrbpn.go.id\//);assert.match(html,/Diperbarui/);assert.match(html,/bukan jaminan legalitas/);
});
test('untranslated authored content is preserved and clearly labelled rather than machine-translated',async()=>{
 const {articleContent}=await import('../lib/article-presentation').catch(()=>({articleContent:null}));assert.ok(articleContent);
 const selected=articleContent(article as any,'zh');assert.equal(selected.language,'id');assert.equal(selected.fallback,true);assert.equal(selected.content.title,article.content.id.title);
});
test('existing CMS banners can link safely to Wawasan without accepting external or script URLs',()=>{
 assert.equal(cmsHref('/wawasan'),'/wawasan');
 assert.equal(cmsHref('/wawasan/panduan-asli'),'/wawasan/panduan-asli');
 assert.equal(cmsHref('javascript:alert(1)'),undefined);
 assert.equal(cmsHref('//evil.test/wawasan'),undefined);
});
test('loading does not claim the published inventory is empty',()=>{
 const source=fs.readFileSync('components/public/Articles.tsx','utf8');const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const require=createRequire(process.cwd()+'/components/public/Articles.tsx');const module={exports:{} as any};let index=0;
 new Function('require','module','exports',code)((name:string)=>name==='react'?{...React,useEffect:()=>{},useState:(initial:any)=>[index++===4?true:initial,()=>{}]}:require(name),module,module.exports);
 const html=renderToStaticMarkup(React.createElement(module.exports.ArticlesIndex,{items:[]}));
 assert.match(html,/role="status"/);assert.doesNotMatch(html,/class="insight-empty"/);
});
