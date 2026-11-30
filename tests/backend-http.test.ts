import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend,uid} from '../lib/backend';
import {originGuard,handleAction} from '../lib/http';
import {buildReport} from '../lib/reports';
import {storeUpload,readDocument} from '../lib/uploads';

test('HTTP mutations require same origin and hide session token behind HttpOnly cookie',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 assert.throws(()=>originGuard(new Request('http://localhost/api/action',{method:'POST',headers:{origin:'https://evil.example'}})),/Asal/);
 assert.throws(()=>originGuard(new Request('http://localhost/api/upload',{method:'POST'})),/Asal/);
 const origin=new URL(process.env.APP_URL||'http://localhost').origin;
 const req=new Request(origin+'/api/action',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action:'register',name:'Account',email:'http@example.test',password:'LongPassword!123',acceptTerms:true})});
 const res=await handleAction(req,app);assert.equal(res.status,200);assert.match(res.headers.get('set-cookie')||'',/HttpOnly/);assert.match(res.headers.get('cache-control')||'',/no-store/);const json=await res.json();assert.equal(json.sessionToken,undefined);assert.equal(json.user.email,'http@example.test');
 }finally{await db.close()}
});

test('reports generate real CSV/XLSX/PDF and reject disabled revenue; private documents enforce ownership',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const u=await app.action('register',{name:'Account',email:'report@example.test',password:'LongPassword!123',acceptTerms:true},{});
 const other=await app.action('register',{name:'Other',email:'other@example.test',password:'LongPassword!123',acceptTerms:true},{});
 await assert.rejects(()=>storeUpload(app,{token:u.sessionToken},new File(['<script>alert(1)</script>'],'bad.jpg',{type:'image/jpeg'}),'image'),/Gambar/);
 const stored=await storeUpload(app,{token:u.sessionToken},new File(['%PDF-1.4\n test pdf bytes'],'identity.pdf',{type:'application/pdf'}),'document');assert.equal(stored.url,undefined);
 await assert.rejects(()=>readDocument(app,{token:other.sessionToken},stored.id),/Akses ditolak/);
 const doc=await readDocument(app,{token:u.sessionToken},stored.id);assert.equal(doc.mime,'application/pdf');
 for(const format of ['csv','xlsx','pdf']){const r=await buildReport(app,{token:u.sessionToken},{type:'summary',format});assert.ok(r.bytes.length>30);if(format==='pdf')assert.equal(Buffer.from(r.bytes).subarray(0,4).toString(),'%PDF');if(format==='xlsx')assert.equal(Buffer.from(r.bytes).subarray(0,2).toString(),'PK')}
 await assert.rejects(()=>buildReport(app,{token:u.sessionToken},{type:'revenue',format:'csv'}),/Monetisasi/);
 }finally{await db.close()}
});
