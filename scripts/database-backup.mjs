import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {isPostgresUrl} from './production-check.mjs';

const repository=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function parse(args){
 const [operation,...rest]=args;
 if(!['backup','restore'].includes(operation))throw new Error('Use backup or restore with explicit paths; see docs/PRODUCTION-OPERATIONS.md.');
 const options={operation};
 for(let index=0;index<rest.length;index++){
  const key=rest[index];
  if(!['--output','--input','--target-database','--sha256','--dry-run','--confirm-restore'].includes(key)||key in options)throw new Error('Unknown or duplicate argument.');
  if(['--dry-run','--confirm-restore'].includes(key))options[key]=true;
  else{if(!rest[index+1]||rest[index+1].startsWith('--'))throw new Error('Missing argument value.');options[key]=rest[++index]}
 }
 return options;
}
async function outsideRepository(file,output=false){
 if(typeof file!=='string'||!path.isAbsolute(file))throw new Error('An explicit absolute file path is required.');
 const resolved=path.resolve(file);
 const canonical=output?path.join(await fs.realpath(path.dirname(resolved)),path.basename(resolved)):await fs.realpath(resolved);
 const relative=path.relative(await fs.realpath(repository),canonical);
 if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw new Error('Backup artifacts must be outside the repository.');
 return canonical;
}
function childEnvironment(env,postgres){
 const child={};
 for(const key of ['PATH','Path','SystemRoot','SYSTEMROOT','WINDIR','HOME','USERPROFILE','TMP','TEMP'])if(env[key])child[key]=env[key];
 return {...child,...postgres,PGCONNECT_TIMEOUT:'15',PGAPPNAME:'papsel-operations'};
}
async function executeProcess(command,args,options){
 await new Promise((resolve,reject)=>{
  const child=spawn(command,args,{...options,shell:false,windowsHide:true});
  child.once('error',reject);
  child.once('close',code=>code===0?resolve():reject(new Error('Executable failed.')));
 });
}
async function archiveInfo(file){
 const stat=await fs.lstat(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size===0)throw new Error('Archive must be a regular nonempty file.');
 const handle=await fs.open(file,'r');
 try{const magic=Buffer.alloc(5);await handle.read(magic,0,5,0);if(magic.toString()!=='PGDMP')throw new Error('Archive must use PostgreSQL custom format.')}finally{await handle.close()}
 const hash=createHash('sha256');
 for await(const chunk of createReadStream(file))hash.update(chunk);
 return {bytes:stat.size,sha256:hash.digest('hex')};
}
export async function runDatabaseTool(args,env=process.env,{execute=executeProcess}={}){
 const options=parse(args);
 if(options.operation==='backup'){
  if(options['--input']||options['--target-database']||options['--confirm-restore']||options['--sha256'])throw new Error('Restore options are not valid for backup.');
  if(!isPostgresUrl(env.DATABASE_URL))throw new Error('DATABASE_URL must identify PostgreSQL; PGlite cannot be dumped by this tool.');
  const output=await outsideRepository(options['--output'],true);
  try{await fs.lstat(output);throw new Error('Output already exists; refusing to overwrite.')}catch(error){if(error.code!=='ENOENT')throw error}
  if(options['--dry-run'])return {operation:'backup',status:'configuration-only',verifiedRestore:false,message:'No executable, database connection or backup file was verified.'};
  const handle=await fs.open(output,'wx',0o600);
  try{
   try{await execute('pg_dump',['--format=custom','--no-password'],{env:childEnvironment(env,{PGDATABASE:env.DATABASE_URL}),stdio:['ignore',handle.fd,'ignore']})}catch{throw new Error('pg_dump failed; diagnostic output suppressed. Check installation, credentials, network and client/server compatibility privately.');}
   await handle.sync();
   const info=await archiveInfo(output);
   return {operation:'backup',status:'backup-created',...info,verifiedRestore:false,message:'Archive bytes and SHA256 checked, not database recoverability. Record checksum in protected storage; NTFS ACLs require separate review.'};
  }catch(error){await handle.close();await fs.unlink(output).catch(()=>{});throw error}finally{await handle.close().catch(()=>{})}
 }
 if(options['--output'])throw new Error('Output is not a restore option.');
 if(!options['--confirm-restore']||env.RESTORE_TARGET_ISOLATED!=='true')throw new Error('Restore requires --confirm-restore and RESTORE_TARGET_ISOLATED=true after operator review.');
 for(const key of ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGSSLMODE'])if(typeof env[key]!=='string'||!env[key].trim())throw new Error('Explicit PostgreSQL target environment parameters are required.');
 if(!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(env.PGDATABASE)||options['--target-database']!==env.PGDATABASE)throw new Error('Explicit target database must match PGDATABASE and must be a plain database name.');
 if(!/^[a-zA-Z0-9.:[\]-]+$/.test(env.PGHOST)||!/^\d+$/.test(env.PGPORT)||Number(env.PGPORT)<1||Number(env.PGPORT)>65535)throw new Error('Target host and port are invalid.');
 const local=['localhost','127.0.0.1','::1','[::1]'].includes(env.PGHOST);
 if(env.PGSSLMODE!=='verify-full'&&!(local&&['disable','require'].includes(env.PGSSLMODE)))throw new Error('Remote restore requires PGSSLMODE=verify-full.');
 if(isPostgresUrl(env.DATABASE_URL)){
  const source=new URL(env.DATABASE_URL);
  if(source.hostname.toLowerCase()===env.PGHOST.toLowerCase()&&(source.port||'5432')===env.PGPORT&&decodeURIComponent(source.pathname.slice(1))===env.PGDATABASE)throw new Error('Restore target must not equal the configured source database.');
 }
 const original=options['--input'];
 if(typeof original!=='string'||!path.isAbsolute(original))throw new Error('An explicit absolute input path is required.');
 if(!(await fs.lstat(original)).isFile())throw new Error('Restore input must be a regular file, not a link or directory.');
 const input=await outsideRepository(original);
 const info=await archiveInfo(input);
 if(!/^[a-fA-F0-9]{64}$/.test(options['--sha256']||'')||info.sha256!==options['--sha256'].toLowerCase())throw new Error('A matching trusted --sha256 is required.');
 if(options['--dry-run'])return {operation:'restore',status:'configuration-only',...info,verifiedRestore:false,message:'No executable or target database was inspected. Isolation is an operator assertion, not a verified fact.'};
 const target={};
 for(const key of ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGSSLMODE','PGSSLROOTCERT'])if(env[key])target[key]=env[key];
 const handle=await fs.open(input,'r');
 try{
  try{await execute('pg_restore',['--dbname=','--format=custom','--single-transaction','--exit-on-error','--no-owner','--no-privileges','--no-password'],{env:childEnvironment(env,target),stdio:[handle.fd,'ignore','ignore']})}catch{throw new Error('pg_restore failed; diagnostic output suppressed. Review target state privately before retrying.');}
 }finally{await handle.close()}
 return {operation:'restore',status:'restore-command-completed',...info,verifiedRestore:false,message:'pg_restore exited successfully. Recoverability and application behavior still require independent validation.'};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{console.log(JSON.stringify(await runDatabaseTool(process.argv.slice(2)),null,2))}catch{console.error('Database operation failed; details suppressed. Check required safety flags, paths, checksum, environment, PostgreSQL client installation and private diagnostics. See docs/PRODUCTION-OPERATIONS.md.');process.exitCode=1}
}
