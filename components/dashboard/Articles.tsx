'use client';
import {useId,useState,type ReactNode,type FormEvent} from 'react';
import {api,act,useBootstrap} from '@/components/shared/Api';
import {useI18n} from '@/components/shared/Preferences';
import {articleSchema} from '@/lib/article-model';
import {Field,Panel,Alert,useResource} from './ui';

const newArticle=():ArticleEditorValue=>({slug:'',category:'announcement',status:'draft',coverImage:'',coverAlt:'',content:{id:emptyText()},sources:[]});
export function Articles(){
 const {t}=useI18n();const bootstrap=useBootstrap();
 const allowed=bootstrap.data?.user&&['admin','super_admin'].includes(bootstrap.data.user.role);
 return <><div className="db-page-heading"><div><h1>{t('articles.manage')}</h1><p>{t('articles.manageHint')}</p></div></div>{bootstrap.error?<Alert>{t(bootstrap.error)}</Alert>:bootstrap.loading?<p role="status">{t('articles.loading')}</p>:!allowed?<Alert>{t('articles.forbidden')}</Alert>:<ArticleCollection/>}</>;
}
function ArticleCollection(){
 const {t,formatDate}=useI18n();const resource=useResource<{items:AdminArticle[]}>('/api/admin/articles');
 const [verified,setVerified]=useState<AdminArticle[]|null>(null),[edit,setEdit]=useState<ArticleEditorValue|null>(null),[busy,setBusy]=useState(false),[failure,setFailure]=useState(''),[message,setMessage]=useState(''),[status,setStatus]=useState(''),[query,setQuery]=useState('');
 const items=verified||resource.data?.items||[];
 const visible=items.filter(item=>(!status||item.status===status)&&`${item.content.id.title} ${item.slug}`.toLowerCase().includes(query.toLowerCase()));
 async function archive(original:AdminArticle){
  if(busy||!window.confirm(t('articles.confirmArchive')))return;
  setBusy(true);setFailure('');setMessage('');
  try{const result=await archiveArticleVerified(original,act,api);setVerified(result.items);setMessage('articles.archived');}catch(cause){setFailure(cause instanceof Error?cause.message:'articles.saveFailed');}finally{setBusy(false);}
 }
 return <>
  {resource.error&&<Alert>{t(resource.error)} <button className="db-btn secondary small" onClick={()=>{setVerified(null);resource.refresh();}}>{t('articles.retry')}</button></Alert>}
  {failure&&<Alert>{t(failure)}</Alert>}{message&&<Alert success>{t(message)}</Alert>}
  {!edit?<>
   <Panel title={t('articles.list')} action={<button className="db-btn" disabled={busy||resource.loading||!!resource.error} onClick={()=>{setEdit(newArticle());setMessage('');setFailure('');}}>{t('articles.create')}</button>}>
    <div className="db-list-toolbar"><input aria-label={t('articles.search')} value={query} onChange={event=>setQuery(event.target.value)}/><select aria-label={t('articles.statusFilter')} value={status} onChange={event=>setStatus(event.target.value)}><option value="">{t('articles.allStatuses')}</option>{(['draft','published','archived'] as const).map(value=><option key={value} value={value}>{t('articles.status.'+value)}</option>)}</select></div>
    {resource.loading&&!resource.data?<p role="status">{t('articles.loading')}</p>:!resource.error&&(!visible.length?<p className="db-empty">{t('articles.empty')}</p>:<div className="db-table-wrap"><table><thead><tr><th>{t('articles.fieldTitle')}</th><th>{t('articles.category')}</th><th>{t('articles.status')}</th><th>{t('articles.updatedAt')}</th><th>{t('articles.actions')}</th></tr></thead><tbody>{visible.map(item=><tr key={item.id}><td><strong>{item.content.id.title}</strong><small>{item.slug}</small></td><td>{t('articles.category.'+item.category)}</td><td><span className={`db-badge status-${item.status}`}>{t('articles.status.'+item.status)}</span></td><td>{formatDate?formatDate(item.updatedAt):item.updatedAt}</td><td><div className="db-inline"><button className="db-btn secondary small" disabled={busy} onClick={()=>{setEdit(structuredClone(item));setFailure('');setMessage('');}}>{t('articles.edit')}</button>{item.status!=='archived'&&<button className="db-btn secondary small" disabled={busy} onClick={()=>void archive(item)}>{t('articles.archive')}</button>}</div></td></tr>)}</tbody></table></div>)}
   </Panel>
  </>:<ArticleEditor key={edit.id||'new'} initial={edit} onCancel={()=>setEdit(null)} onVerified={setVerified}/>}
 </>;
}

export function ArticleEditor({initial,onVerified,onCancel}:{initial:ArticleEditorValue;onVerified:(items:AdminArticle[])=>void;onCancel:()=>void}){
 const {t}=useI18n();const [value,setValue]=useState(initial),[language,setLanguage]=useState<EditorLanguage>('id'),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 function change(next:ArticleEditorValue){setValue(next);setPreview('');setMessage('');}
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;
  const status=((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value||'draft';
  setError('');setMessage('');
  try{
   const payload=articlePayload(value,status==='published'?'published':'draft');
   if(payload.status==='published'&&preview!==JSON.stringify(value))throw Error('articles.previewRequired');
   setBusy(true);
   const result=await saveArticleVerified(payload,act,api);
   setValue(result.article);setPreview('');onVerified(result.items);setMessage('articles.saved');
  }catch(cause){setError(cause instanceof Error?cause.message:'articles.saveFailed');}finally{setBusy(false);}
 }
 return <Panel title={t(value.id?'articles.edit':'articles.create')}><form className="db-form-pad" onSubmit={submit} aria-busy={busy}>
  {error&&<Alert>{t(error)}</Alert>}{message&&<Alert success>{t(message)}</Alert>}
  <ArticleFields value={value} onChange={change} language={language} onLanguage={setLanguage} busy={busy}/>
  <div className="db-inline" style={{flexWrap:'wrap',marginTop:20}}>
   <button type="button" data-action="preview" className="db-btn secondary" disabled={busy} onClick={()=>{setPreview(JSON.stringify(value));setError('');}}>{t('articles.preview')}</button>
   <button type="submit" name="intent" value="draft" className="db-btn secondary" disabled={busy}>{t('articles.saveDraft')}</button>
   <button type="submit" name="intent" value="published" className="db-btn" disabled={busy}>{t(value.status==='published'?'articles.savePublished':'articles.publish')}</button>
   <button type="button" className="db-btn secondary" disabled={busy} onClick={onCancel}>{t('articles.close')}</button>
  </div>
  {busy&&<p role="status">{t('articles.saving')}</p>}
  {preview&&<div style={{marginTop:24}}><ArticlePreview value={value} language={language}/></div>}
 </form></Panel>;
}

type EditorLanguage='id'|'en'|'zh';
const emptyText=():ArticleText=>({title:'',excerpt:'',body:''});
const categories:ArticleCategory[]=['announcement','land-guide','property-tips'];
export function ArticleFields({value,onChange,language,onLanguage,busy}:{value:ArticleEditorValue;onChange:(value:ArticleEditorValue)=>void;language:EditorLanguage;onLanguage:(language:EditorLanguage)=>void;busy:boolean}){
 const {t}=useI18n();const tabId=useId();const text=value.content[language]||emptyText();
 const updateText=(field:keyof ArticleText,next:string)=>onChange({...value,content:{...value.content,[language]:{...text,[field]:next}}});
 return <fieldset disabled={busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
  <div className="db-form-grid">
   <Field label={t('articles.slug')} hint={t('articles.slugHint')}><input name="slug" maxLength={100} required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={value.slug} onChange={e=>onChange({...value,slug:e.target.value})}/></Field>
   <Field label={t('articles.category')}><select name="category" value={value.category} onChange={e=>onChange({...value,category:e.target.value as ArticleCategory})}>{categories.map(category=><option key={category} value={category}>{t('articles.category.'+category)}</option>)}</select></Field>
   <Field label={t('articles.coverImage')} hint={t('articles.coverHint')}><input name="coverImage" maxLength={500} value={value.coverImage} onChange={e=>onChange({...value,coverImage:e.target.value})}/></Field>
   <Field label={t('articles.coverAlt')}><input name="coverAlt" maxLength={300} value={value.coverAlt} onChange={e=>onChange({...value,coverAlt:e.target.value})}/></Field>
  </div>
  <div className="db-inline" role="tablist" aria-label={t('articles.contentLanguage')}>{(['id','en','zh'] as const).map(lang=><button type="button" role="tab" id={`${tabId}-${lang}`} aria-controls={`${tabId}-panel-${lang}`} aria-selected={lang===language} className={`db-btn ${lang===language?'':'secondary'}`} key={lang} onClick={()=>onLanguage(lang)}>{t('articles.language.'+lang)}</button>)}</div>
  <div role="tabpanel" id={`${tabId}-panel-${language}`} aria-labelledby={`${tabId}-${language}`}>
   <p className="db-muted">{t(language==='id'?'articles.indonesianRequired':'articles.optionalTranslation')}</p>
   <Field label={t('articles.fieldTitle')}><input name={`title-${language}`} maxLength={180} required={language==='id'} value={text.title} onChange={e=>updateText('title',e.target.value)}/></Field>
   <Field label={t('articles.excerpt')}><textarea name={`excerpt-${language}`} maxLength={400} rows={3} required={language==='id'} value={text.excerpt} onChange={e=>updateText('excerpt',e.target.value)}/></Field>
   <Field label={t('articles.body')} hint={t('articles.bodyHint')}><textarea name={`body-${language}`} maxLength={16000} rows={14} required={language==='id'} value={text.body} onChange={e=>updateText('body',e.target.value)}/></Field>
  </div>
  <h3>{t('articles.sources')}</h3><p className="db-muted">{t('articles.sourcesHint')}</p>
  {value.sources.map((source,index)=><div className="db-form-grid" key={index}>
   <Field label={t('articles.sourceLabel')}><input name={`source-label-${index}`} maxLength={180} value={source.label} onChange={e=>onChange({...value,sources:value.sources.map((row,i)=>i===index?{...row,label:e.target.value}:row)})}/></Field>
   <Field label={t('articles.sourceUrl')}><input name={`source-url-${index}`} maxLength={2048} type="url" pattern="https://.*" value={source.url} onChange={e=>onChange({...value,sources:value.sources.map((row,i)=>i===index?{...row,url:e.target.value}:row)})}/></Field>
   <button className="db-btn secondary small" type="button" onClick={()=>onChange({...value,sources:value.sources.filter((_,i)=>i!==index)})}>{t('articles.removeSource')}</button>
  </div>)}
  <button className="db-btn secondary" type="button" disabled={value.sources.length>=10} onClick={()=>onChange({...value,sources:[...value.sources,{label:'',url:''}]})}>{t('articles.addSource')}</button>
 </fieldset>;
}
export function ArticlePreview({value,language}:{value:ArticleEditorValue;language:EditorLanguage}){
 const {t}=useI18n();const text=value.content[language]?.title?value.content[language]!:value.content.id;
 const body:ReactNode[]=[];const lines=text.body.replace(/\r\n/g,'\n').split('\n');
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(line.startsWith('## ')){body.push(<h2 key={i}>{line.slice(3)}</h2>);continue;}
  if(line.startsWith('- ')){const start=i,items:string[]=[];while(i<lines.length&&lines[i].startsWith('- '))items.push(lines[i++].slice(2));i--;body.push(<ul key={start}>{items.map((item,index)=><li key={index}>{item}</li>)}</ul>);continue;}
  if(line.trim())body.push(<p key={i} style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{line}</p>);
 }
 let cover='';try{const clean=value.coverImage.trim();if(/^\/(?!\/)[^\\\s]*$/.test(clean)||new URL(clean).protocol==='https:')cover=clean}catch{/* Do not render invalid preview URLs. */}
 return <Panel title={t('articles.localPreview')}><article className="db-form-pad" style={{overflowWrap:'anywhere'}}><p className="db-muted">{t('articles.previewNotice')}</p>{cover&&<img src={cover} alt={value.coverAlt} style={{maxWidth:'100%',maxHeight:360,objectFit:'cover'}}/>}<h1>{text.title}</h1><p>{text.excerpt}</p>{body}{value.sources.length>0&&<><h2>{t('articles.sources')}</h2><ul>{value.sources.map((source,index)=>{let safe=false;try{safe=new URL(source.url).protocol==='https:'}catch{}return <li key={index}>{safe?<a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>:source.label}</li>})}</ul></>}</article></Panel>;
}

type ArticleText={title:string;excerpt:string;body:string};
type ArticleStatus='draft'|'published'|'archived';
type ArticleCategory='announcement'|'land-guide'|'property-tips';
export type ArticleEditorValue={id?:string;slug:string;category:ArticleCategory;status:ArticleStatus;coverImage:string;coverAlt:string;content:{id:ArticleText;en?:ArticleText;zh?:ArticleText};sources:{label:string;url:string}[]};
export type AdminArticle=ArticleEditorValue&{id:string;publishedAt:string|null;updatedAt:string};

type Mutate=(action:string,payload:Record<string,unknown>)=>Promise<{ok:boolean;id:string}>;
type Read=(url:string)=>Promise<{items:AdminArticle[]}>;
function editable(value:ArticleEditorValue){
 const text=(content:ArticleText|undefined)=>content?{title:content.title,excerpt:content.excerpt,body:content.body}:undefined;
 return {slug:value.slug,category:value.category,status:value.status,coverImage:value.coverImage,coverAlt:value.coverAlt,content:{id:text(value.content.id),en:text(value.content.en),zh:text(value.content.zh)},sources:value.sources.map(source=>({label:source.label,url:source.url}))};
}
export async function saveArticleVerified(payload:ArticleEditorValue,mutate:Mutate,read:Read){
 const response=await mutate('saveArticle',payload);
 if(response.ok!==true||!response.id||(payload.id&&response.id!==payload.id))throw Error('articles.verificationFailed');
 const {items}=await read('/api/admin/articles');
 const article=items.find(item=>item.id===response.id);
 if(!article||JSON.stringify(editable(article))!==JSON.stringify(editable(payload)))throw Error('articles.verificationFailed');
 return {items,article};
}

export async function archiveArticleVerified(original:AdminArticle,mutate:Mutate,read:Read){
 const response=await mutate('archiveArticle',{id:original.id});
 if(response.ok!==true||response.id!==original.id)throw Error('articles.verificationFailed');
 const {items}=await read('/api/admin/articles');
 const article=items.find(item=>item.id===original.id);
 if(!article||JSON.stringify(editable(article))!==JSON.stringify(editable({...original,status:'archived'})))throw Error('articles.verificationFailed');
 return {items,article};
}

export function articlePayload(value:ArticleEditorValue,status:ArticleStatus):ArticleEditorValue{
 const clean=(text:ArticleText):ArticleText=>({title:text.title.trim(),excerpt:text.excerpt.trim(),body:text.body.trim()});
 const id=clean(value.content.id);
 if(!id.title||!id.excerpt||!id.body)throw Error('articles.requiredIndonesian');
 const content:ArticleEditorValue['content']={id};
 for(const language of ['en','zh'] as const){
  const text=value.content[language];if(!text)continue;
  const next=clean(text);if(!next.title&&!next.excerpt&&!next.body)continue;
  if(!next.title||!next.excerpt||!next.body)throw Error('articles.incompleteTranslation');
  content[language]=next;
 }
 const slug=value.slug.trim();
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('articles.invalidSlug');
 const https=(url:string)=>{try{const parsed=new URL(url);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password}catch{return false}};
 const coverImage=value.coverImage.trim();
 if(!articleSchema.shape.coverImage.safeParse(coverImage).success)throw Error('articles.invalidCover');
 const sources=value.sources.map(source=>({label:source.label.trim(),url:source.url.trim()})).filter(source=>source.label||source.url);
 if(sources.some(source=>!source.label||!https(source.url)))throw Error('articles.invalidSource');
 const result=articleSchema.safeParse({...((value.id)?{id:value.id}:{}),slug,category:value.category,status,coverImage,coverAlt:value.coverAlt.trim(),content,sources});
 if(!result.success)throw Error('articles.invalidArticle');
 return result.data;
}
