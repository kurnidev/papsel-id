import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {publicListingPredicate} from '../lib/listings';

test('actual sitemap excludes expired, suspended, deleted, draft and demo rows but indexes legacy and future listings',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);const oldBase=process.env.NEXT_PUBLIC_SITE_URL;
 try{
  const register=(name:string)=>app.action('register',{name,email:`${name}@example.test`,password:'LongPassword!123',acceptTerms:true},{});
  const owner=await register('Owner'),suspended=await register('Suspended');
  await db.query('UPDATE users SET suspended=true WHERE id=$1',[suspended.user.id]);
  for(const id of ['expired','suspended','deleted','draft','sold','rented','demo','legacy','future'])await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,published_at) VALUES($1,$2,$1,$1,'Tanah','merauke','Alamat',10000,1200,'Deskripsi tanah untuk pengujian','SHM','Aspal','published','2026-11-01T00:00:00Z')",[id,id==='suspended'?suspended.user.id:owner.user.id]);
  await db.query("UPDATE properties SET expires_at=now()-interval '1 second' WHERE id='expired'");
  await db.query("UPDATE properties SET expires_at=now()+interval '1 day' WHERE id='future'");
  await db.query("UPDATE properties SET deleted_at=now() WHERE id='deleted'");
  await db.query("UPDATE properties SET status='draft' WHERE id='draft'");
  for(const status of ['sold','rented'])await db.query('UPDATE properties SET status=$1 WHERE id=$1',[status]);
  await db.query("UPDATE properties SET demo=true WHERE id='demo'");
  // Inject only the application boundary; execute the actual route SQL against memory PostgreSQL.
  const source=await readFile('app/sitemap.ts','utf8');
  const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports:any={};new Function('require','exports',output)((id:string)=>{
   if(id==='@/lib/http')return {backend:async()=>app};
   if(id==='@/lib/listings')return {publicListingPredicate};
   throw new Error(`Unexpected route dependency: ${id}`);
  },exports);
  process.env.NEXT_PUBLIC_SITE_URL='https://example.test';
  const sitemap=await exports.default();
  assert.deepEqual(sitemap.filter((p:any)=>p.url.startsWith('https://example.test/properti/')).map((p:any)=>p.url).sort(),['https://example.test/properti/future','https://example.test/properti/legacy']);
  assert.ok(sitemap.some((p:any)=>p.url==='https://example.test/properti/future'&&p.lastModified.toISOString()==='2026-11-01T00:00:00.000Z'));
  delete process.env.NEXT_PUBLIC_SITE_URL;assert.deepEqual(await exports.default(),[]);
 }finally{if(oldBase===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=oldBase;await db.close()}
});