import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {homedir} from 'node:os';

const root=process.cwd();
// Never use os.tmpdir(): this host resolves it to a shared system temp directory.
const scratch=process.platform==='win32'?path.join(homedir(),'AppData','Local','hermes','cache','scratch'):path.join(homedir(),'.cache','hermes','scratch');
const readinessScript=path.join(root,'scripts','production-check.mjs');
const backupScript=path.join(root,'scripts','database-backup.mjs');
const backupBytes=Buffer.from('PGDMPmock-custom-archive-not-a-real-database');
function fakeExecutable(calls:any[],mode='success'){
 return async(command:string,args:string[],options:any)=>{
  calls.push({command,args,env:options.env});
  const code=mode==='fail'?'console.error(process.env.PGDATABASE);process.exit(9)':command==='pg_dump'?`process.stdout.write(Buffer.from(${JSON.stringify([...backupBytes])}))`:'process.exit(0)';
  const child=spawnSync(process.execPath,['-e',code],{env:options.env,stdio:options.stdio});
  if(child.error||child.status!==0)throw new Error('Mock executable failed with a sensitive detail');
 };
}
const importScript=async(file:string):Promise<any>=>import(pathToFileURL(file).href);
const validEnv={NODE_ENV:'production' as const,APP_URL:'https://properties.example.test',DATABASE_URL:'postgresql://operator:never-print-this@db.example.test:5432/properties?sslmode=verify-full',RATE_LIMIT_SALT:'never-print-this-salt-with-32-characters',MAIL_HTTP_URL:'https://mail.example.test/send',MAIL_HTTP_TOKEN:'never-print-this-token'};
async function temporary(){await fs.mkdir(scratch,{recursive:true});return fs.mkdtemp(path.join(scratch,'production-tooling-'))}

test('production configuration never treats configuration as verified infrastructure',async()=>{
 const {inspectProduction}=await importScript(readinessScript);
 const dir=await temporary();
 try{
  await fs.mkdir(path.join(dir,'.data','private'),{recursive:true,mode:0o700});
  const result=await inspectProduction(validEnv,{root:dir});
  assert.equal(result.status,'manual-verification-required');
  assert.equal(result.exitCode,2);
  assert.equal(result.checks.find((c:any)=>c.id==='database').status,'pass');
  assert.equal(result.checks.find((c:any)=>c.id==='official-contact').status,'manual');
  assert.equal(result.checks.find((c:any)=>c.id==='retention').status,'manual');
  for(const value of Object.values(validEnv))assert.ok(!JSON.stringify(result).includes(value));
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('production gates reject missing, insecure and mismatched environment without leaking values',async()=>{
 const {inspectProduction}=await importScript(readinessScript);
 const dir=await temporary();
 try{
  for(const change of [{APP_URL:''},{APP_URL:'http://unsafe.invalid'},{APP_URL:'https://safe.invalid/?'},{APP_URL:'https://safe.invalid/#'},{APP_URL:'https://safe.invalid/path'},{APP_URL:'https://user:secret@safe.invalid'},{DATABASE_URL:'pglite://local'},{DATABASE_URL:''},{MAIL_HTTP_TOKEN:''},{MAIL_HTTP_URL:''},{MAIL_HTTP_URL:'http://unsafe.invalid'},{RATE_LIMIT_SALT:''},{NODE_ENV:'development'}]){
   const report=await inspectProduction({...validEnv,...change},{root:dir});
   assert.equal(report.exitCode,1);
   if('APP_URL' in change)assert.equal(report.checks.find((c:any)=>c.id==='app-url').status,'fail');
   assert.ok(report.checks.some((c:any)=>c.status==='fail'));
   assert.ok(!JSON.stringify(report).includes('never-print-this'));
  }
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('private upload checks reject directory links and unsafe POSIX permissions; Windows remains manual',async()=>{
 const {inspectProduction}=await importScript(readinessScript);
 const dir=await temporary();
 try{
  await fs.mkdir(path.join(dir,'.data'));
  await fs.mkdir(path.join(dir,'target'));
  await fs.symlink(path.join(dir,'target'),path.join(dir,'.data','private'),process.platform==='win32'?'junction':'dir');
  let report=await inspectProduction(validEnv,{root:dir});
  assert.equal(report.checks.find((c:any)=>c.id==='private-uploads').status,'fail');
  await fs.unlink(path.join(dir,'.data','private'));
  await fs.mkdir(path.join(dir,'.data','private'),{mode:0o777});
  await fs.chmod(path.join(dir,'.data','private'),0o777);
  report=await inspectProduction(validEnv,{root:dir,platform:'linux'});
  assert.equal(report.checks.find((c:any)=>c.id==='private-uploads').status,'fail');
  report=await inspectProduction(validEnv,{root:dir,platform:'win32'});
  assert.equal(report.checks.find((c:any)=>c.id==='private-uploads').status,'manual');
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('backup dry-run validates explicit outside-repository destination without creating a file',async()=>{
 const {runDatabaseTool}=await importScript(backupScript);
 const dir=await temporary(),output=path.join(dir,'backup.dump');
 try{
  const report=await runDatabaseTool(['backup','--output',output,'--dry-run'],validEnv);
  assert.equal(report.status,'configuration-only');
  assert.equal(report.operation,'backup');
  assert.equal(report.verifiedRestore,false);
  await assert.rejects(fs.stat(output));
  assert.ok(!JSON.stringify(report).includes('never-print-this'));
  await assert.rejects(runDatabaseTool(['backup','--output',path.join(root,'forbidden.dump'),'--dry-run'],validEnv));
  await assert.rejects(runDatabaseTool(['backup','--output','relative.dump','--dry-run'],validEnv));
  await assert.rejects(runDatabaseTool(['backup','--output',output,'--dry-run'],{DATABASE_URL:'pglite://local'}));
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('MOCK pg_dump contract uses custom format, environment-only URL, private file and SHA256',async()=>{
 const {runDatabaseTool}=await importScript(backupScript);
 const dir=await temporary(),output=path.join(dir,'mock.dump'),calls:any[]=[];
 try{
  const report=await runDatabaseTool(['backup','--output',output],validEnv,{execute:fakeExecutable(calls)});
  assert.equal(report.status,'backup-created');
  assert.equal(report.verifiedRestore,false);
  assert.equal(calls[0].command,'pg_dump');
  assert.deepEqual(calls[0].args,['--format=custom','--no-password']);
  assert.equal(calls[0].env.PGDATABASE,validEnv.DATABASE_URL);
  assert.equal(calls[0].env.MAIL_HTTP_TOKEN,undefined);
  assert.ok(!JSON.stringify(calls[0].args).includes('never-print-this'));
  assert.deepEqual(await fs.readFile(output),backupBytes);
  const {createHash}=await import('node:crypto');
  assert.equal(report.sha256,createHash('sha256').update(backupBytes).digest('hex'));
  assert.equal(report.bytes,backupBytes.length);
  if(process.platform!=='win32')assert.equal((await fs.stat(output)).mode&0o777,0o600);
  await assert.rejects(runDatabaseTool(['backup','--output',output],validEnv,{execute:fakeExecutable(calls)}));
  assert.equal(calls.length,1);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('restore requires explicit isolation, matching target, checksum and confirmation before executing',async()=>{
 const {runDatabaseTool}=await importScript(backupScript);
 const dir=await temporary(),input=path.join(dir,'restore.dump');
 const {createHash}=await import('node:crypto');
 const checksum=createHash('sha256').update(backupBytes).digest('hex');
 const targetEnv={...validEnv,PGHOST:'localhost',PGPORT:'55432',PGDATABASE:'isolated_drill',PGUSER:'restore_operator',PGPASSWORD:'never-print-this-restore-password',PGSSLMODE:'disable',RESTORE_TARGET_ISOLATED:'true'};
 const args=['restore','--input',input,'--target-database','isolated_drill','--sha256',checksum,'--confirm-restore'];
 try{
  await fs.writeFile(input,backupBytes);
  const calls:any[]=[];
  for(const missing of ['PGHOST','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGSSLMODE','RESTORE_TARGET_ISOLATED']){
   await assert.rejects(runDatabaseTool(args,{...targetEnv,[missing]:''},{execute:fakeExecutable(calls)}));
  }
  await assert.rejects(runDatabaseTool(args.filter(a=>a!=='--confirm-restore'),targetEnv,{execute:fakeExecutable(calls)}));
  await assert.rejects(runDatabaseTool(args,{...targetEnv,PGDATABASE:'production'},{execute:fakeExecutable(calls)}));
  await assert.rejects(runDatabaseTool(args,{...targetEnv,PGPORT:'invalid'},{execute:fakeExecutable(calls)}));
  await assert.rejects(runDatabaseTool(args,{...targetEnv,PGHOST:'db.remote.test'},{execute:fakeExecutable(calls)}));
  await assert.rejects(runDatabaseTool(args,{...targetEnv,DATABASE_URL:'postgresql://restore_operator:secret@localhost:55432/isolated_drill'},{execute:fakeExecutable(calls)}));
  await assert.rejects(runDatabaseTool(args.map(a=>a===checksum?'0'.repeat(64):a),targetEnv,{execute:fakeExecutable(calls)}));
  assert.equal(calls.length,0);
  const dry=await runDatabaseTool([...args,'--dry-run'],targetEnv,{execute:fakeExecutable(calls)});
  assert.equal(dry.status,'configuration-only');assert.equal(dry.verifiedRestore,false);assert.equal(calls.length,0);
  const report=await runDatabaseTool(args,targetEnv,{execute:fakeExecutable(calls)});
  assert.equal(report.status,'restore-command-completed');assert.equal(report.verifiedRestore,false);
  assert.deepEqual(calls[0].args,['--dbname=','--format=custom','--single-transaction','--exit-on-error','--no-owner','--no-privileges','--no-password']);
  assert.equal(calls[0].command,'pg_restore');
  assert.equal(calls[0].env.PGDATABASE,'isolated_drill');
  assert.equal(calls[0].env.DATABASE_URL,undefined);
  assert.equal(calls[0].env.PGPASSWORD,targetEnv.PGPASSWORD);
  assert.ok(!JSON.stringify(report).includes('never-print-this'));
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('CLI failures never echo supplied arguments or environment values',()=>{
 const child=spawnSync(process.execPath,[backupScript,'backup','--output','never-print-this-secret-path','--dry-run'],{env:{...process.env,...validEnv},encoding:'utf8'});
 assert.equal(child.status,1);
 assert.ok(!(child.stdout+child.stderr).includes('never-print-this'));
 assert.match(child.stderr,/details suppressed/);
 const readiness=spawnSync(process.execPath,[readinessScript,'never-print-this'],{env:{...process.env,...validEnv},encoding:'utf8'});
 assert.equal(readiness.status,1);
 assert.ok(!(readiness.stdout+readiness.stderr).includes('never-print-this'));
});

test('failed or empty MOCK dump is removed and executable errors are redacted',async()=>{
 const {runDatabaseTool}=await importScript(backupScript);
 const dir=await temporary(),output=path.join(dir,'failed.dump');
 try{
  await assert.rejects(runDatabaseTool(['backup','--output',output],validEnv,{execute:fakeExecutable([],'fail')}),/pg_dump failed; diagnostic output suppressed/);
  await assert.rejects(fs.stat(output));
  await assert.rejects(runDatabaseTool(['backup','--output',output],validEnv,{execute:async()=>{}}),/empty/);
  await assert.rejects(fs.stat(output));
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});
