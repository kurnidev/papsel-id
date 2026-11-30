import {z} from 'zod';
import {Backend,ApiError,hash,type Context} from './backend';
import {translate,type Language} from './i18n';
import {getDatabase} from './db';
export const COOKIE='papsel_session';
export async function backend(){return new Backend(await getDatabase())}
export function requestLanguage(request:Request):Language{
 const explicit=request.headers.get('x-papsel-language');if(explicit)return explicit==='en'||explicit==='zh'?explicit:'id';
 const candidates=(request.headers.get('accept-language')||'').slice(0,4096).split(',').map(entry=>{const [tag,...options]=entry.trim().toLowerCase().split(';');const quality=options.find(option=>option.trim().startsWith('q='));const q=quality?Number(quality.trim().slice(2)):1;return {tag,q}}).filter(({q})=>Number.isFinite(q)&&q>0&&q<=1).sort((a,b)=>b.q-a.q);
 for(const {tag}of candidates){if(/^en(?:-|$)/.test(tag))return 'en';if(/^zh(?:-|$)/.test(tag))return 'zh';if(/^id(?:-|$)/.test(tag))return 'id'}return 'id';
}
export function context(request:Request):Context{const cookie=request.headers.get('cookie')||'';const token=cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);const ip=process.env.TRUST_PROXY==='true'?request.headers.get('x-forwarded-for')?.split(',')[0].trim():'local';return {token,language:requestLanguage(request),rateKey:hash(`${process.env.RATE_LIMIT_SALT||'local-development'}:${ip||'local'}`)}}
export function originGuard(request:Request){const origin=request.headers.get('origin');const expected=new URL(process.env.APP_URL||request.url).origin;if(!origin||origin!==expected)throw new ApiError('Asal permintaan tidak diizinkan',403)}
export function json(value:any,status=200,headers:Record<string,string>={}){return Response.json(value,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff',...headers}})}
export function failure(error:unknown,language:Language='id'){
 if(error instanceof z.ZodError){
  const fields:Record<string,string[]>=Object.create(null);
  const issues=error.issues.map(issue=>{
   const i=issue as any;let key='Data tidak valid';const vars:Record<string,string|number>={};
   if(i.code==='custom')key=i.message;
   else if(i.code==='invalid_format')key=i.format==='email'?'Email tidak valid':'Format tidak valid';
   else if(i.code==='invalid_type')key=i.input===undefined&&/undefined/.test(i.message)?'Kolom ini wajib diisi':'Data tidak valid';
   else if(i.code==='invalid_value')key='Pilih nilai yang diizinkan';
   else if(i.code==='too_small'){key='Minimal {minimum}';vars.minimum=String(i.minimum)}
   else if(i.code==='too_big'){key='Maksimal {maximum}';vars.maximum=String(i.maximum)}
   const message=translate(key,language,vars);const field=String(issue.path[0]??'_form');(fields[field]??=[]).push(message);
   return {code:issue.code,path:issue.path,key,vars,message};
  });return json({error:translate('Periksa data yang diisi',language),errorKey:'Periksa data yang diisi',fields,issues},400);
 }
 if(error instanceof ApiError)return json({error:translate(error.key,language,error.vars),errorKey:error.key,errorVars:error.vars},error.status);
 console.error('[PAPSEL API]',error instanceof Error?error.message:'Unknown error');
 const key='Layanan sedang mengalami kendala. Silakan coba kembali.';return json({error:translate(key,language),errorKey:key,errorVars:{}},500);
}
export async function guard(fn:()=>Promise<Response>,request?:Request){try{return await fn()}catch(e){return failure(e,request?requestLanguage(request):'id')}}
export async function handleAction(request:Request,app?:Backend){return guard(async()=>{originGuard(request);if(!request.headers.get('content-type')?.includes('application/json'))throw new ApiError('Format permintaan harus JSON',415);if(Number(request.headers.get('content-length')||0)>65536)throw new ApiError('Permintaan terlalu besar',413);const text=new TextDecoder().decode(await readLimitedBody(request,65536));if(text.length>65536)throw new ApiError('Permintaan terlalu besar',413);let parsed;try{parsed=JSON.parse(text)}catch{throw new ApiError('JSON tidak valid')};const data=z.object({action:z.string().max(80)}).passthrough().parse(parsed);const svc=app||await backend();const result=await svc.action(data.action,data,context(request));const {sessionToken,clearSession,...publicResult}=result;const headers:Record<string,string>={};if(sessionToken||clearSession)headers['set-cookie']=`${COOKIE}=${sessionToken||''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clearSession?'0':'2592000'}${process.env.NODE_ENV==='production'?'; Secure':''}`;return json(publicResult,200,headers)},request)}
export const query=(request:Request)=>Object.fromEntries(new URL(request.url).searchParams.entries());
export async function readLimitedBody(request:Request,max:number){const reader=request.body?.getReader();if(!reader)return new Uint8Array();const parts:Uint8Array[]=[];let size=0;try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw new ApiError('Permintaan terlalu besar',413)}parts.push(value)}}finally{reader.releaseLock()}const body=new Uint8Array(size);let offset=0;for(const part of parts){body.set(part,offset);offset+=part.length}return body;}
