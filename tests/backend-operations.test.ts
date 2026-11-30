import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {createDatabase} from '../lib/db';
import {bootstrapAdmin,seedDemo} from '../lib/operations';

test('migrations upgrade existing v1 and repeat without data loss; demo seed is explicit idempotent without fake activity',async()=>{
 const migrations=(await fs.readdir('migrations')).filter(name=>name.endsWith('.sql')).sort();
 const dir=await fs.mkdtemp(path.join(process.env.TMPDIR||os.tmpdir(),'papsel-migration-'));
 try{
 const old=new PGlite(dir);await old.waitReady;await old.exec(await fs.readFile('migrations/001_core.sql','utf8'));await old.exec("CREATE TABLE schema_migrations(name text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now());INSERT INTO schema_migrations(name) VALUES('001_core.sql');INSERT INTO users(id,name,email,password_hash) VALUES('legacy','Legacy','legacy@example.test','not-a-real-password')");await old.close();
 const db=await createDatabase({dataDir:dir});assert.equal((await db.query('SELECT id FROM users WHERE id=$1',['legacy'])).rows.length,1);assert.deepEqual((await db.query('SELECT name FROM schema_migrations ORDER BY name')).rows.map(row=>row.name),migrations);
 await assert.rejects(()=>bootstrapAdmin(db,{}),/ADMIN_EMAIL/);await bootstrapAdmin(db,{ADMIN_EMAIL:'root@example.test',ADMIN_PASSWORD:'BootstrapStrong!123',ADMIN_NAME:'Administrator'});assert.equal((await db.query("SELECT role FROM users WHERE email='root@example.test'")).rows[0].role,'super_admin');
 await seedDemo(db);await seedDemo(db);assert.equal((await db.query('SELECT id FROM properties WHERE demo')).rows.length,6);assert.equal((await db.query('SELECT id FROM analytics_events')).rows.length,0);await db.close();
 const reopened=await createDatabase({dataDir:dir});assert.equal((await reopened.query('SELECT id FROM properties')).rows.length,6);assert.deepEqual((await reopened.query('SELECT name FROM schema_migrations ORDER BY name')).rows.map(row=>row.name),migrations);await reopened.close();
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});
