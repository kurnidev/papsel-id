import {test} from 'node:test';
import assert from 'node:assert/strict';

import {z} from 'zod';
import {failure,handleAction,context,guard,requestLanguage} from '../lib/http';
import {ApiError} from '../lib/backend';

test('structured validation errors localize explicitly without echoing submitted input and retain stable keys and variables',async()=>{
 const schema=z.object({email:z.email(),count:z.number().min(3),accept:z.literal(true),name:z.string()});
 const result=schema.safeParse({email:'secret bad input',count:1,accept:false});assert.equal(result.success,false);if(result.success)return;
 const response=failure(result.error);assert.equal(response.status,400);const id=await response.json();
 assert.equal(id.fields.email[0],'Email tidak valid');
 assert.equal(id.error,'Periksa data yang diisi');assert.equal(id.fields.count[0],'Minimal 3');
 assert.equal(id.fields.accept[0],'Pilih nilai yang diizinkan');assert.equal(id.fields.name[0],'Kolom ini wajib diisi');
 assert.ok(Array.isArray(id.issues));assert.deepEqual(id.issues[0].path,['email']);assert.equal(JSON.stringify(id).includes('secret bad input'),false);
 assert.equal((await failure(new ApiError('Akses ditolak',403)).json()).error,'Akses ditolak');
 const dynamic=await failure(new ApiError('Pengaturan tidak diizinkan: {key}',400,{key:'privateName'})).json();assert.equal(dynamic.error,'Pengaturan tidak diizinkan: privateName');assert.equal(dynamic.errorKey,'Pengaturan tidak diizinkan: {key}');
 const nested=z.object({preferences:z.record(z.string(),z.boolean())}).safeParse({preferences:{bad:'secret'}});if(!nested.success){const body=await failure(nested.error).json();assert.equal(body.fields.preferences[0],'Data tidak valid');assert.equal(JSON.stringify(body).includes('secret'),false)}
 const en=await failure(result.error,'en').json();assert.equal(en.error,'Check the entered data');assert.equal(en.errorKey,id.errorKey);
 assert.equal(en.fields.email[0],'Invalid email');assert.equal(en.fields.count[0],'Minimum 3');assert.deepEqual(en.issues[1].vars,{minimum:'3'});
 assert.equal(JSON.stringify(en).includes('secret bad input'),false);
 const denied=await failure(new ApiError('Akses ditolak',403),'en').json();assert.equal(denied.error,'Access denied');assert.equal(denied.errorKey,'Akses ditolak');
 const translated=await failure(new ApiError('Pengaturan tidak diizinkan: {key}',400,{key:'Tanah {maximum}'}),'en').json();assert.equal(translated.error,'Setting not allowed: Tanah {maximum}');assert.deepEqual(translated.errorVars,{key:'Tanah {maximum}'});
 const pollution=z.record(z.string(),z.boolean()).safeParse(JSON.parse('{"__proto__":"private input"}'));if(!pollution.success){const body=await failure(pollution.error,'en').json();assert.ok(body.fields.__proto__);assert.equal(JSON.stringify(body).includes('private input'),false)}
});

test('HTTP request errors use explicit language without changing another request locale or trusting payload language',async()=>{
 const origin=new URL(process.env.APP_URL||'http://localhost').origin;
 const request=(language:string)=>new Request(origin+'/api/action',{method:'POST',headers:{'accept-language':language,origin,'content-type':'application/json'},body:'not-json'});
 const en=request('en-GB,en;q=0.9');assert.equal(context(en).language,'en');
 const responses=await Promise.all([handleAction(en),handleAction(request('id')),handleAction(request('zh')),handleAction(request('xx'))]);
 const bodies=await Promise.all(responses.map(r=>r.json()));assert.equal(bodies[0].error,'Invalid JSON');assert.equal(bodies[1].error,'JSON tidak valid');assert.equal(bodies[2].error,'JSON 无效');assert.equal(bodies[3].error,'JSON tidak valid');
 const denied=await guard(async()=>{throw new ApiError('Akses ditolak',403)},en);assert.equal((await denied.json()).error,'Access denied');
});

test('request language negotiation respects quality and explicitly validated display language',()=>{
 const request=(headers:Record<string,string>)=>new Request('http://localhost/api/action',{headers});
 assert.equal(requestLanguage(request({'accept-language':'en;q=0.1,id;q=1'})),'id');
 assert.equal(requestLanguage(request({'accept-language':'id;q=0,en-GB;q=0.8'})),'en');
 assert.equal(requestLanguage(request({'accept-language':'en','x-papsel-language':'id'})),'id');
 assert.equal(requestLanguage(request({'accept-language':'en','x-papsel-language':'EN'})),'id');
});
