import {test} from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {buildReport,safeCell} from '../lib/reports';

test('spreadsheet cells neutralize formula prefixes without changing ordinary values',()=>{
 for(const value of ['=HYPERLINK("https://example.test")','+SUM(1,2)','-1+2','@SUM(1,2)',' \t=SUM(1,2)','\r=1','\n=1','\tplain text'])assert.equal(safeCell(value),"'"+value);
 for(const value of ['ordinary text','1200','IDR 1,200','Sewa'])assert.equal(safeCell(value),value);
 assert.equal(safeCell(null),'');assert.equal(safeCell(undefined),'');
});

test('listing reports retain expired scoped inventory and quoted numeric prices with translated rental metadata',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const register=(name:string)=>app.action('register',{name,email:`${name}@example.test`,password:'LongPassword!123',acceptTerms:true},{});
  const owner=await register('Owner'),other=await register('Other'),admin=await register('Admin');
  await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);
  for(const user of [owner,admin])await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[user.user.id,JSON.stringify({language:'en',theme:'system'})]);
  for(const [id,user,title] of [['expired-rental',owner,'=Private title'],['other-rental',other,'OTHER INVENTORY']] as const){
   await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,transaction_type,price_unit,rental_period,expires_at) VALUES($1,$2,$1,$3,'Tanah','merauke','Alamat',20000,1200,'Deskripsi tanah untuk pengujian','SHM','Aspal','rented','rent','hectare','season',now()-interval '1 day')",[id,user.user.id,title]);
  }
  const c={token:owner.sessionToken};
  const csv=Buffer.from((await buildReport(app,c,{type:'listings'})).bytes).toString('utf8');
  assert.match(csv,/'=Private title/);assert.doesNotMatch(csv,/OTHER INVENTORY/);
  for(const label of ['Transaction','Price unit','Rental period','Quoted price'])assert.ok(csv.includes(`"${label}"`),label);
  assert.match(csv,/"Rent"/);assert.match(csv,/"Per hectare"/);assert.match(csv,/"Growing season"/);assert.match(csv,/"Rented"/);
  assert.match(csv,/IDR.*1,200.*\/ha \/growing season/);assert.doesNotMatch(csv,/2,400/);
  const book=new ExcelJS.Workbook();await book.xlsx.load(Buffer.from((await buildReport(app,c,{type:'performance',format:'xlsx'})).bytes) as any);
  const sheet=book.worksheets[0],headers=sheet.getRow(1).values as string[];
  assert.equal(sheet.getRow(2).getCell(headers.indexOf('Price')).value,'IDR 1,200');
  assert.equal(sheet.getRow(2).getCell(headers.indexOf('Transaction')).value,'Rent');
  assert.equal(sheet.getRow(2).getCell(headers.indexOf('Title')).value,"'=Private title");
  assert.equal(sheet.getRow(2).getCell(headers.indexOf('Quoted price')).value,'IDR 1,200 /ha /growing season');
  assert.equal(sheet.getRow(2).getCell(headers.indexOf('Title')).type,ExcelJS.ValueType.String);
  const all=Buffer.from((await buildReport(app,{token:admin.sessionToken},{type:'listings'})).bytes).toString('utf8');assert.match(all,/expired-rental/);assert.match(all,/OTHER INVENTORY/);
  await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[owner.user.id,JSON.stringify({language:'id',theme:'system'})]);
  const id=Buffer.from((await buildReport(app,c,{type:'listings'})).bytes).toString('utf8');
  for(const label of ['Transaksi','Satuan harga','Periode sewa','Harga penawaran','Sewa','Per hektare','Musim tanam','Disewakan'])assert.ok(id.includes(`"${label}"`),label);
  assert.match(id,/1\.200.*\/ha \/musim tanam/);
  const pdf=Buffer.from((await buildReport(app,c,{type:'listings',format:'pdf'})).bytes).toString('latin1');assert.match(pdf,/\(Harga\) Tj\s+T\* \(penawaran\) Tj/);assert.match(pdf,/\(Sewa\) Tj/);
 }finally{await db.close()}
});