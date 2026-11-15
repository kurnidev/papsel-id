import {test} from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {buildReport} from '../lib/reports';

test('reports use account locale in CSV XLSX PDF with IDR WIT, preserve UGC and enforce ownership and authorization',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const register=(email:string)=>app.action('register',{name:'Nama pengguna',email,password:'LongPassword!123',acceptTerms:true},{});
  const owner=await register('report-owner@example.test'),other=await register('report-other@example.test');const c={token:owner.sessionToken};
  for(const u of [owner,other])await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,created_at) VALUES($1,$2,$1,$3,'Tanah','merauke','Alamat tetap',1250.5,1234567,'Deskripsi tidak diterjemahkan','SHM','Aspal','published','2026-11-15T00:00:00Z')",[u.user.id,u.user.id,u===owner?'=Nama Tanah Tetap':'OTHER SECRET']);
  await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[owner.user.id,JSON.stringify({language:'en',theme:'dark'})]);
  const csv=Buffer.from((await buildReport(app,c,{type:'listings',language:'id',theme:'light',role:'admin'})).bytes).toString('utf8');
  assert.match(csv,/"Title"/);assert.match(csv,/"Price"/);assert.match(csv,/IDR/);assert.match(csv,/1,234,567/);assert.match(csv,/'=Nama Tanah Tetap/);assert.doesNotMatch(csv,/OTHER SECRET/);assert.match(csv,/"Land"/);
  const summary=Buffer.from((await buildReport(app,c,{type:'summary'})).bytes).toString('utf8');assert.match(summary,/Total listings/);assert.doesNotMatch(summary,/totalListings/);
  const book=new ExcelJS.Workbook();await book.xlsx.load(Buffer.from((await buildReport(app,c,{type:'listings',format:'xlsx'})).bytes) as any);assert.equal(book.worksheets[0].name,'Report');assert.equal(book.worksheets[0].getRow(1).getCell(2).value,'Title');
  const pdf=Buffer.from((await buildReport(app,c,{type:'listings',format:'pdf',from:'2026-10-15',to:'2026-10-15'})).bytes).toString('latin1');assert.match(pdf,/Report/);assert.match(pdf,/15 Oct 2026/);assert.match(pdf,/WIT/);
  await app.action('updatePreferences',{preferences:{language:'id'}},c);
  const id=Buffer.from((await buildReport(app,c,{type:'listings'})).bytes).toString('utf8');assert.match(id,/"Judul"/);assert.match(id,/Rp/);assert.match(id,/1\.234\.567/);assert.match(id,/'=Nama Tanah Tetap/);
  await db.query("UPDATE properties SET created_at='2026-11-14T16:00:00Z' WHERE owner_id=$1",[owner.user.id]);
  const wit=Buffer.from((await buildReport(app,c,{type:'listings'})).bytes).toString('utf8');assert.match(wit,/15 Nov 2026/);
  await db.query("UPDATE users SET role='moderator' WHERE id=$1",[owner.user.id]);await assert.rejects(()=>buildReport(app,c,{role:'admin'}),/Akses ditolak/);
 }finally{await db.close()}
});
