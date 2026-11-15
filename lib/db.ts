import fs from 'node:fs/promises';
import path from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {Pool} from 'pg';
export interface Database {query<T=any>(sql:string,params?:any[]):Promise<{rows:T[];rowCount?:number}>; exec(sql:string):Promise<void>; transaction<T>(fn:(db:Database)=>Promise<T>):Promise<T>; close():Promise<void>}
export async function createDatabase(options:{memory?:boolean;url?:string;dataDir?:string}={}):Promise<Database>{
 const url=options.url||process.env.DATABASE_URL;
 if(process.env.NODE_ENV==='production'&&!url&&!options.memory) throw new Error('DATABASE_URL wajib untuk produksi');
 let db:Database;
 if(url&&!options.memory){
  const pool=new Pool({connectionString:url,max:10});
  db={query:async(sql,params)=>{const r=await pool.query(sql,params);return {rows:r.rows,rowCount:r.rowCount??0}},exec:async sql=>{await pool.query(sql)},transaction:async fn=>{const client=await pool.connect();const tx:Database={...db,query:async(sql,params)=>{const r=await client.query(sql,params);return {rows:r.rows,rowCount:r.rowCount??0}},exec:async sql=>{await client.query(sql)}};try{await client.query('BEGIN');const value=await fn(tx);await client.query('COMMIT');return value}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}},close:()=>pool.end()};
 }else{
  const dir=options.memory?undefined:options.dataDir||process.env.PGLITE_DATA_DIR||path.join(process.cwd(),'.data','papsel');
  if(dir) await fs.mkdir(dir,{recursive:true});
  const pg=new PGlite(dir); await pg.waitReady;
  let queue=Promise.resolve();
  const lock=<T>(f:()=>Promise<T>):Promise<T>=>{const p=queue.then(f,f);queue=p.then(()=>{},()=>{});return p};
  const plain:Database={query:async(sql,params)=>{const r=await pg.query<any>(sql,params);return {rows:r.rows,rowCount:r.affectedRows}},exec:async sql=>{await pg.exec(sql)},transaction:async fn=>fn(plain),close:()=>pg.close()};
  db={...plain,query:(sql,params)=>lock(()=>plain.query(sql,params)),exec:sql=>lock(()=>plain.exec(sql)),transaction:fn=>lock(async()=>{await pg.exec('BEGIN');try{const v=await fn(plain);await pg.exec('COMMIT');return v}catch(e){await pg.exec('ROLLBACK');throw e}})};
 }
 await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
 const files=(await fs.readdir(path.join(process.cwd(),'migrations'))).filter(f=>f.endsWith('.sql')).sort();
 for(const file of files){if(!(await db.query('SELECT name FROM schema_migrations WHERE name=$1',[file])).rows.length) await db.transaction(async tx=>{await tx.exec(await fs.readFile(path.join(process.cwd(),'migrations',file),'utf8'));await tx.query('INSERT INTO schema_migrations(name) VALUES($1)',[file])})}
 return db;
}
const root=globalThis as typeof globalThis & {papselDb?:Promise<Database>};
export function getDatabase(){return root.papselDb??=(createDatabase().catch(e=>{root.papselDb=undefined;throw e}))}
