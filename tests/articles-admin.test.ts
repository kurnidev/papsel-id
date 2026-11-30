import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';

function load(file='components/dashboard/Articles.tsx',overrides:Record<string,unknown>={}){
 assert.ok(fs.existsSync(file),'article administration frontend exists');
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const require=createRequire(`${process.cwd()}/${file}`),module={exports:{} as Record<string,any>};
 const localRequire=(name:string):any=>{
  if(name in overrides)return overrides[name];
  if(name==='@/components/shared/Preferences')return {useI18n:()=>({language:'id',t:(key:string)=>key})};
  if(name==='@/components/shared/Api')return {api:async()=>{throw Error('Unexpected network request')},act:async()=>{throw Error('Unexpected mutation')},useBootstrap:()=>({loading:false,data:{user:{role:'admin'}}})};
  return require(name);
 };
 new Function('require','module','exports',code)(localRequire,module,module.exports);
 return module.exports;
}
test('archive checks the exact target is archived without changing persisted content',async()=>{
 const {archiveArticleVerified,articlePayload}=load();const original=saved(articlePayload(draft(),'published'));
 let called:unknown;
 const mutate=async(action:string,payload:any)=>{called=[action,payload];return {ok:true,id:original.id}};
 const result=await archiveArticleVerified(original,mutate,async()=>({items:[{...original,status:'archived'}]}));
 assert.equal(result.article.status,'archived');assert.deepEqual(called,['archiveArticle',{id:original.id}]);
 for(const target of [{...original}, {...original,id:'other',status:'archived'},{...original,status:'archived',content:{id:{...text,title:'changed'}}}])await assert.rejects(()=>archiveArticleVerified(original,mutate,async()=>({items:[target]})),/articles.verificationFailed/);
});

test('real editor renders normal labeled fields, optional language tabs and repeatable source controls',()=>{
 const {ArticleFields}=load();
 assert.equal(typeof ArticleFields,'function');
 for(const language of ['id','en','zh']){
  const value={...draft(),sources:[{label:'BPN',url:'https://example.com'}]};
  const html=renderToStaticMarkup(React.createElement(ArticleFields,{value,language,busy:false,onChange:()=>{},onLanguage:()=>{}}));
  for(const name of ['slug','category','coverImage','coverAlt',`title-${language}`,`excerpt-${language}`,`body-${language}`,'source-label-0','source-url-0'])assert.ok(html.includes(`name="${name}"`),name);
  assert.match(html,/role="tablist"/);assert.equal((html.match(/role="tab"/g)||[]).length,3);
  assert.match(html,/articles.addSource/);assert.match(html,/articles.removeSource/);
  assert.doesNotMatch(html,/JSON|dangerouslySetInnerHTML/);
 }
 const busy=renderToStaticMarkup(React.createElement(ArticleFields,{value:draft(),language:'id',busy:true,onChange:()=>{},onLanguage:()=>{}}));
 assert.match(busy,/<fieldset disabled=""/);
});

test('editor exposes backend content limits and prevents adding more than ten source rows',()=>{
 const {ArticleFields}=load();const value={...draft(),sources:Array.from({length:10},()=>({label:'BPN',url:'https://example.com'}))};
 const html=renderToStaticMarkup(React.createElement(ArticleFields,{value,language:'id',busy:false,onChange:()=>{},onLanguage:()=>{}}));
 for(const [name,limit] of [['slug',100],['title-id',180],['excerpt-id',400],['body-id',16000],['coverAlt',300],['coverImage',500],['source-label-0',180],['source-url-0',2048]])assert.match(html,new RegExp(`<(?:input|textarea)(?=[^>]*name="${name}")(?=[^>]*maxLength="${limit}")[^>]*>`));
 assert.match(html,/<button[^>]*disabled=""[^>]*>articles.addSource<\/button>/);
});

test('local preview displays safe headings, lists and escaped text without interpreting HTML',()=>{
 const {ArticlePreview}=load();assert.equal(typeof ArticlePreview,'function');
 const value={...draft(),content:{id:{title:'<img src=x onerror=alert(1)>',excerpt:'<script>alert(1)</script>',body:'## Heading\n- First\n- <img src=x>\n\nPlain <b>body</b>'}},sources:[{label:'Official <site>',url:'https://example.com'}]};
 const html=renderToStaticMarkup(React.createElement(ArticlePreview,{value,language:'en'}));
 assert.match(html,/<h2>Heading<\/h2>/);assert.match(html,/<ul><li>First<\/li><li>&lt;img src=x&gt;<\/li><\/ul>/);
 assert.match(html,/Plain &lt;b&gt;body&lt;\/b&gt;/);assert.doesNotMatch(html,/<script|<img src="x"|<b>body/);
 assert.match(html,/href="https:\/\/example.com"/);assert.match(html,/articles.localPreview/);
});

function editorHarness(initial:any,apiBoundary:Record<string,unknown>){
 const state:any[]=[];let cursor=0;
 const hooks={...React,useState:(value:any)=>{const index=cursor++;if(!(index in state))state[index]=typeof value==='function'?value():value;return [state[index],(next:any)=>{state[index]=typeof next==='function'?next(state[index]):next}]},useRef:React.useRef};
 const component=load('components/dashboard/Articles.tsx',{'react':hooks,'@/components/shared/Api':apiBoundary}).ArticleEditor;
 assert.equal(typeof component,'function');
 let verified=0;
 const tree=()=>{cursor=0;return component({initial,onVerified:()=>verified++,onCancel:()=>{}})};
 function find(node:any,predicate:(node:any)=>boolean):any{if(!node||typeof node!=='object')return null;if(predicate(node))return node;for(const child of React.Children.toArray(node.props?.children)){const result=find(child,predicate);if(result)return result}return null;}
 return {tree,find,verified:()=>verified};
}

test('editor preserves entered content and reports failure when exact save readback differs',async()=>{
 const initial=saved({...draft(),content:{id:{...text}}});let mutations=0;
 const h=editorHarness(initial,{act:async()=>{mutations++;return {ok:true,id:initial.id}},api:async()=>({items:[{...initial,slug:'stale'}]})});
 const before=h.tree();const form=h.find(before,node=>node.type==='form');assert.ok(form);
 await form.props.onSubmit({preventDefault:()=>{},nativeEvent:{submitter:{value:'draft'}}});
 const after=h.tree();assert.equal(mutations,1);assert.equal(h.verified(),0);
 const fields=h.find(after,node=>node.type?.name==='ArticleFields');assert.deepEqual(fields.props.value,initial);
 const html=renderToStaticMarkup(after);assert.match(html,/articles.verificationFailed/);assert.doesNotMatch(html,/articles.saved/);
});

test('publication requires a current local preview and succeeds only after verified readback',async()=>{
 const initial=saved({...draft(),content:{id:{...text}}});let payload:any;let mutations=0;
 const h=editorHarness(initial,{act:async(_action:string,value:any)=>{payload=value;mutations++;return {ok:true,id:initial.id}},api:async()=>({items:[saved(payload,initial.id)]})});
 let tree=h.tree();let form=h.find(tree,node=>node.type==='form');
 await form.props.onSubmit({preventDefault:()=>{},nativeEvent:{submitter:{value:'published'}}});
 assert.equal(mutations,0);assert.match(renderToStaticMarkup(h.tree()),/articles.previewRequired/);
 tree=h.tree();const preview=h.find(tree,node=>node.type==='button'&&node.props['data-action']==='preview');assert.ok(preview);preview.props.onClick();
 tree=h.tree();assert.ok(h.find(tree,node=>node.type?.name==='ArticlePreview'));
 form=h.find(tree,node=>node.type==='form');await form.props.onSubmit({preventDefault:()=>{},nativeEvent:{submitter:{value:'published'}}});
 assert.equal(payload.status,'published');assert.equal(h.verified(),1);assert.match(renderToStaticMarkup(h.tree()),/articles.saved/);
});

test('admin article collection mounts editor and exposes persisted draft, published and archived statuses',()=>{
 const article=saved({...draft(),content:{id:text}});
 const {Articles}=load('components/dashboard/Articles.tsx',{'./ui':{...load('components/dashboard/ui.tsx'),useResource:()=>({data:{items:[article]},loading:false,error:'',refresh:()=>{}})}});
 assert.equal(typeof Articles,'function');
 const html=renderToStaticMarkup(React.createElement(Articles));
 assert.match(html,/articles.manage/);assert.match(html,/articles.create/);assert.match(html,/Panduan tanah/);assert.match(html,/articles.status.draft/);assert.match(html,/articles.archive/);assert.match(html,/articles.edit/);
 for(const role of ['moderator','user']){
  const denied=load('components/dashboard/Articles.tsx',{'@/components/shared/Api':{useBootstrap:()=>({data:{user:{role}},loading:false})}}).Articles;
  const rendered=renderToStaticMarkup(React.createElement(denied));assert.match(rendered,/articles.forbidden/);assert.doesNotMatch(rendered,/articles.create/);
 }
});

test('static article route mounts article management inside inherited admin shell',()=>{
 const {Articles}=load();
 const page=load('app/admin/artikel/page.tsx',{'@/components/dashboard/Articles':{Articles}}).default;
 const html=renderToStaticMarkup(React.createElement(page));assert.match(html,/articles.manage/);
 const shell=fs.readFileSync('components/dashboard/Shell.tsx','utf8');
 assert.match(shell,/\['artikel','Wawasan',FileText\]/);
 const layout=fs.readFileSync('app/admin/layout.tsx','utf8');assert.match(layout,/<Shell admin>/);
});

function saved(value:any,id='article-1'){return {...value,id,publishedAt:value.status==='published'?'2026-11-29T00:00:00Z':null,updatedAt:'2026-11-29T00:00:00Z'};}
const text={title:'  Panduan tanah  ',excerpt:'  Ringkasan  ',body:'## Persiapan\n- Periksa dokumen'};
function draft(){return {id:'',slug:'panduan-tanah',category:'land-guide',status:'draft',coverImage:'',coverAlt:'',content:{id:{...text},en:{title:'',excerpt:'',body:''},zh:{title:'',excerpt:'',body:''}},sources:[]};}

test('article payload requires Indonesian text and omits wholly blank optional languages',()=>{
 const {articlePayload}=load();
 const value=draft();
 const result=articlePayload(value,'draft');
 assert.deepEqual(result.content,{id:{...text,title:'Panduan tanah',excerpt:'Ringkasan'}});
 assert.equal(result.status,'draft');assert.ok(!('id' in result));
 assert.equal(value.content.id.title,'  Panduan tanah  ','normalization must not mutate the retained form');
 for(const field of ['title','excerpt','body'] as const){const bad=draft();bad.content.id[field]=' ';assert.throws(()=>articlePayload(bad,'published'),/articles.requiredIndonesian/);}
 const partial=draft();partial.content.en.title='Guide';assert.throws(()=>articlePayload(partial,'draft'),/articles.incompleteTranslation/);
});

test('article metadata validates slugs, HTTPS source rows and safe optional cover locations',()=>{
 const {articlePayload}=load();
 assert.throws(()=>articlePayload({...draft(),slug:'Bad Slug'},'draft'),/articles.invalidSlug/);
 for(const url of ['http://example.com','javascript:alert(1)','//example.com','https://user:pass@example.com'])assert.throws(()=>articlePayload({...draft(),sources:[{label:'Source',url}]},'draft'),/articles.invalidSource/);
 assert.throws(()=>articlePayload({...draft(),sources:[{label:'',url:'https://example.com'}]},'draft'),/articles.invalidSource/);
 for(const coverImage of ['javascript:alert(1)','//example.com/a.png','http://example.com/a.png'])assert.throws(()=>articlePayload({...draft(),coverImage},'draft'),/articles.invalidCover/);
 for(const coverImage of ['', '/images/cover.png', '/uploads/articles/cover-1.webp'])assert.equal(articlePayload({...draft(),coverImage,coverAlt:'Cover'},'draft').coverImage,coverImage);
 const result=articlePayload({...draft(),sources:[{label:'  BPN  ',url:' https://example.com/source '},{label:'',url:''}]},'draft');
 assert.deepEqual(result.sources,[{label:'BPN',url:'https://example.com/source'}]);
});

test('editor rejects covers and sizes that the shared backend article contract rejects',()=>{
 const {articlePayload}=load();
 for(const coverImage of ['https://example.com/cover.png','/brand/logo.png','/images/../secret.png','/images/cover.svg'])assert.throws(()=>articlePayload({...draft(),coverImage},'draft'),/articles.invalidCover/);
 for(const value of [{...draft(),slug:'contoh-panduan'},{...draft(),slug:'a'.repeat(101)},{...draft(),coverAlt:'a'.repeat(301)},{...draft(),content:{id:{...text,title:'a'.repeat(181)}}},{...draft(),sources:Array.from({length:11},()=>({label:'BPN',url:'https://example.com'}))}])assert.throws(()=>articlePayload(value,'draft'),/articles.invalidArticle/);
});

test('save verifies exact returned target and every editable field before accepting success',async()=>{
 const {saveArticleVerified,articlePayload}=load();const payload=articlePayload(draft(),'published');
 const calls:unknown[]=[];
 const mutate=async(action:string,value:any)=>{calls.push([action,value]);return {ok:true,id:'article-1'}};
 const read=async(url:string)=>{calls.push(url);return {items:[saved(payload)]}};
 const result=await saveArticleVerified(payload,mutate,read);
 assert.equal(result.article.id,'article-1');assert.equal(result.items.length,1);
 assert.deepEqual(calls,[['saveArticle',payload],'/api/admin/articles']);
 const reordered={...payload,content:{id:{body:payload.content.id.body,excerpt:payload.content.id.excerpt,title:payload.content.id.title}}};
 assert.equal((await saveArticleVerified(payload,mutate,async()=>({items:[saved(reordered)]}))).article.id,'article-1','JSONB object-key order is not an editorial change');
 for(const target of [saved(payload,'wrong'),saved({...payload,status:'draft'}),saved({...payload,content:{id:{...payload.content.id,body:'stale'}}}),saved({...payload,slug:'wrong'}),saved({...payload,sources:[{label:'Unexpected',url:'https://example.com'}]})]){
  await assert.rejects(()=>saveArticleVerified(payload,mutate,async()=>({items:[target]})),/articles.verificationFailed/);
 }
 await assert.rejects(()=>saveArticleVerified(payload,async()=>({ok:false,id:'article-1'}),read),/articles.verificationFailed/);
 await assert.rejects(()=>saveArticleVerified({...payload,id:'existing'},mutate,async()=>({items:[saved(payload)]})),/articles.verificationFailed/);
 await assert.rejects(()=>saveArticleVerified(payload,async()=>{throw Error('denied')},read),/denied/);
});
