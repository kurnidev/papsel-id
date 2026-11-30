import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase,type Database} from '../lib/db';
import {Backend,ApiError,hash} from '../lib/backend';

const input={slug:'authorization-race',category:'land-guide',status:'published',coverImage:'',coverAlt:'',content:{id:{title:'Panduan tanah',excerpt:'Informasi tanah.',body:'Periksa dokumen tanah.'}},sources:[]};

// Delay entry to the real transaction, not its queued callback: calling the
// outer PGlite connection from a transaction callback would deadlock its queue.
function beforeTransaction(db:Database,before:()=>Promise<void>):Database{
 return {...db,transaction:async fn=>{await before();return db.transaction(fn)}};
}

test('article creation rejects an administrator demoted after preflight authorization',async()=>{
 const db=await createDatabase({memory:true});
 try{
  await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES('admin','Admin','admin@example.test','unused','admin')");
  const original=new Backend(db);const token=await original.session('admin');
  const app=new Backend(beforeTransaction(db,async()=>{await db.query("UPDATE users SET role='user' WHERE id='admin'")}));
  await assert.rejects(()=>app.action('saveArticle',input,{token}),(error:unknown)=>error instanceof ApiError&&error.status===403);
  assert.deepEqual((await db.query('SELECT id FROM articles')).rows,[]);
  assert.deepEqual((await db.query("SELECT id FROM audit_logs WHERE action='saveArticle'")).rows,[]);
 }finally{await db.close()}
});

test('article archive rejects an administrator suspended after preflight authorization',async()=>{
 const db=await createDatabase({memory:true});
 try{
  await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES('admin','Admin','admin@example.test','unused','admin')");
  const original=new Backend(db);const token=await original.session('admin');
  const saved=await original.action('saveArticle',input,{token});
  const before=(await db.query('SELECT * FROM articles WHERE id=$1',[saved.id])).rows;
  const audits=(await db.query('SELECT * FROM audit_logs')).rows;
  const app=new Backend(beforeTransaction(db,async()=>{await db.query("UPDATE users SET suspended=true WHERE id='admin'")}));
  await assert.rejects(()=>app.action('archiveArticle',{id:saved.id},{token}),(error:unknown)=>error instanceof ApiError&&error.status===401);
  assert.deepEqual((await db.query('SELECT * FROM articles WHERE id=$1',[saved.id])).rows,before);
  assert.deepEqual((await db.query('SELECT * FROM audit_logs')).rows,audits);
 }finally{await db.close()}
});

for(const mutation of ['create','edit','archive'] as const){
 for(const change of ['demoted','suspended','revoked','expired'] as const){
  test(`article ${mutation} rejects a ${change} actor between preflight and transaction without writes`,async()=>{
   const db=await createDatabase({memory:true});
   try{
    await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES('admin','Admin','admin@example.test','unused','super_admin'),('other','Other','other@example.test','unused','super_admin')");
    const original=new Backend(db);const token=await original.session('admin');
    const saved=await original.action('saveArticle',{...input,status:'draft'},{token});
    const before=(await db.query('SELECT * FROM articles ORDER BY id')).rows;
    const audits=(await db.query('SELECT * FROM audit_logs ORDER BY id')).rows;
    const app=new Backend(beforeTransaction(db,async()=>{
     if(change==='demoted')await db.query("UPDATE users SET role='moderator' WHERE id='admin'");
     else if(change==='suspended')await db.query("UPDATE users SET suspended=true WHERE id='admin'");
     else if(change==='revoked')await db.query('DELETE FROM sessions WHERE token_hash=$1',[hash(token)]);
     else await db.query("UPDATE sessions SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",[hash(token)]);
    }));
    const action=mutation==='archive'?'archiveArticle':'saveArticle';
    const payload=mutation==='create'?{...input,slug:'second-article'}:mutation==='edit'?{...input,id:saved.id}:{id:saved.id};
    await assert.rejects(()=>app.action(action,payload,{token}),(error:unknown)=>error instanceof ApiError&&error.status===(change==='demoted'?403:401));
    assert.deepEqual((await db.query('SELECT * FROM articles ORDER BY id')).rows,before);
    assert.deepEqual((await db.query('SELECT * FROM audit_logs ORDER BY id')).rows,audits);
   }finally{await db.close()}
  });
 }
}

for(const mutation of ['create','edit','archive'] as const){
 test(`article ${mutation} locks the actual actor and session rows in its mutation transaction`,async()=>{
  const db=await createDatabase({memory:true});
  try{
   await db.query("INSERT INTO users(id,name,email,password_hash,role) VALUES('admin','Admin','admin@example.test','unused','admin')");
   const original=new Backend(db);const token=await original.session('admin');
   const saved=await original.action('saveArticle',input,{token});
   const locks:string[]=[];
   const app=new Backend({...db,transaction:fn=>db.transaction(async tx=>fn({...tx,query:async(sql,params)=>{
    if(/\bFOR UPDATE\b/i.test(sql)){
     // EXPLAIN must see an actual row-lock plan, not just a comment containing SQL.
     const plan=await tx.query(`EXPLAIN (FORMAT JSON) ${sql}`,params);
     assert.match(JSON.stringify(plan.rows),/LockRows/);
     if(/FROM users/i.test(sql)){assert.deepEqual(params,['admin']);locks.push('user')}
     if(/FROM sessions/i.test(sql)){assert.deepEqual(params,[hash(token),'admin']);locks.push('session')}
    }
    if(/^(INSERT INTO|UPDATE) articles/i.test(sql))assert.deepEqual(locks,['user','session']);
    return tx.query(sql,params);
   }}))});
   await app.action(mutation==='archive'?'archiveArticle':'saveArticle',mutation==='create'?{...input,slug:'second-article'}:mutation==='edit'?{...input,id:saved.id}:{id:saved.id},{token});
   assert.deepEqual(locks,['user','session']);
  }finally{await db.close()}
 });
}
