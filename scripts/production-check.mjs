import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const present=value=>typeof value==='string'&&value.trim().length>0;
function httpsUrl(value,originOnly=false){
 try{const url=new URL(value);return typeof value==='string'&&value===value.trim()&&url.protocol==='https:'&&!url.username&&!url.password&&(!originOnly||(/^https:\/\/[^/?#\\\s]+\/?$/i.test(value)&&!url.search&&!url.hash&&url.pathname==='/'))}catch{return false}
}
export function isPostgresUrl(value){
 try{const url=new URL(value);return ['postgres:','postgresql:'].includes(url.protocol)&&Boolean(url.hostname)&&url.pathname.length>1&&!url.hash}catch{return false}
}
export async function inspectProduction(env=process.env,{root=process.cwd(),platform=process.platform}={}){
 const checks=[];
 const add=(id,status,message)=>checks.push({id,status,message});
 add('runtime',env.NODE_ENV==='production'?'pass':'fail','NODE_ENV must select the deployment runtime.');
 add('app-url',httpsUrl(env.APP_URL,true)?'pass':'fail','APP_URL must be an HTTPS origin without credentials, query, fragment or path.');
 add('database',isPostgresUrl(env.DATABASE_URL)?'pass':'fail','DATABASE_URL must identify PostgreSQL; local PGlite is not accepted. Connectivity and TLS remain untested.');
 add('rate-limit-salt',present(env.RATE_LIMIT_SALT)&&env.RATE_LIMIT_SALT.length>=32?'pass':'fail','RATE_LIMIT_SALT must contain at least 32 characters; entropy requires operator review.');
 const mailUrl=present(env.MAIL_HTTP_URL),mailToken=present(env.MAIL_HTTP_TOKEN);
 add('email',mailUrl&&mailToken&&httpsUrl(env.MAIL_HTTP_URL)?'pass':'fail','MAIL_HTTP_URL and MAIL_HTTP_TOKEN are both required; endpoint must use HTTPS. No message was sent.');
 try{
  const directory=path.join(root,'.data','private');
  const stat=await fs.lstat(directory);
  if(!stat.isDirectory()||stat.isSymbolicLink())add('private-uploads','fail','Private upload location must be a real directory, not a link.');
  else if(platform==='win32')add('private-uploads','manual','Inspect NTFS ACLs for the actual private upload directory; mode bits do not establish ACL safety.');
  else add('private-uploads',(stat.mode&0o077)===0?'pass':'fail','Private upload directory must deny group/other permissions; inspect ancestors, mount and service ownership separately.');
 }catch{add('private-uploads','fail','Private upload directory is missing or cannot be inspected. Provision it outside this read-only check.');}
 add('official-contact','manual','Official contact settings must be reviewed in admin and independently tested; no contact was read or verified.');
 add('retention','manual','Approve document/backup retention, deletion, legal holds and encryption; record owner and evidence.');
 add('restore-drill','manual','An isolated PostgreSQL restore drill with application checks is required; configuration inspection is not a verified restore.');
 add('external-services','manual','Verify TLS, mail delivery, distributed rate limiting, monitoring, inventory rights and legal approval in staging.');
 const failed=checks.some(check=>check.status==='fail');
 return {status:failed?'blocked':'manual-verification-required',exitCode:failed?1:2,scope:'Read-only configuration and filesystem metadata inspection; no secrets, network requests or database connections.',checks};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 if(process.argv.length>2){console.error('No arguments accepted. Supply settings through the environment; .env files are not loaded.');process.exitCode=1}
 else try{const report=await inspectProduction();console.log(JSON.stringify(report,null,2));process.exitCode=report.exitCode}catch{console.error('Configuration inspection failed; details suppressed.');process.exitCode=1}
}
