import {test} from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {buildReport} from '../lib/reports';
import {translate} from '../lib/i18n';

async function chineseInventory(run:(app:Backend,c:{token:string})=>Promise<void>){
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
  const register=(name:string)=>app.action('register',{name,email:`${name}@example.test`,password:'LongPassword!123',acceptTerms:true},{});
  const owner=await register('ChineseOwner'),other=await register('ChineseOther');
  await db.query('UPDATE user_profiles SET preferences=$2 WHERE user_id=$1',[owner.user.id,JSON.stringify({language:'zh',theme:'system'})]);
  for(const [id,user,title] of [['chinese-owner',owner,'=私人土地 Café'],['chinese-other',other,'OTHER PRIVATE INVENTORY']] as const){
   await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status,transaction_type,price_unit,rental_period,created_at) VALUES($1,$2,$1,$3,'Tanah','merauke','地址不应翻译',1250.5,1234567,'原始描述保持不变','SHM','Aspal','rented','rent','hectare','season','2026-11-14T16:00:00Z')",[id,user.user.id,title]);
  }
  await run(app,{token:owner.sessionToken});
 }finally{await db.close()}
}

test('Chinese CSV bytes preserve Unicode UGC and ownership with localized rental metadata and WIT dates',async()=>{
 await chineseInventory(async(app,c)=>{
  const report=await buildReport(app,c,{type:'listings',format:'csv',from:'2026-11-01',to:'2026-11-30',language:'en',role:'admin'});
  const bytes=Buffer.from(report.bytes),csv=bytes.toString('utf8');
  assert.equal(report.mime,'text/csv; charset=utf-8');assert.deepEqual([...bytes.subarray(0,3)],[0xef,0xbb,0xbf]);
  assert.notEqual(translate('Judul','zh'),'Judul');assert.ok(bytes.includes(Buffer.from(`"${translate('Judul','zh')}"`,'utf8')));
  for(const label of ['交易类型','价格单位','租期','报价','出租','每公顷','种植季','已出租'])assert.ok(csv.includes(`"${label}"`),label);
  assert.ok(bytes.includes(Buffer.from("'=私人土地 Café",'utf8')));assert.doesNotMatch(csv,/OTHER PRIVATE INVENTORY/);
  assert.ok(csv.includes(new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(1250.5)));
  assert.ok(csv.includes(new Intl.NumberFormat('zh-CN',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(1234567)));
  assert.ok(csv.includes(new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Jayapura',day:'numeric',month:'short',year:'numeric'}).format(new Date('2026-11-14T16:00:00Z'))));
 });
});

test('Chinese XLSX bytes round-trip localized sheet names, labels, literal Unicode cells and quoted prices',async()=>{
 await chineseInventory(async(app,c)=>{
  const report=await buildReport(app,c,{type:'performance',format:'xlsx',from:'2026-11-01',to:'2026-11-30'});
  const bytes=Buffer.from(report.bytes);assert.equal(bytes.subarray(0,2).toString(),'PK');
  assert.equal(report.mime,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const book=new ExcelJS.Workbook();await book.xlsx.load(bytes as any);
  const sheet=book.worksheets[0];assert.equal(sheet.name,translate('Laporan','zh'));assert.notEqual(sheet.name,'Laporan');
  const headers=sheet.getRow(1).values as string[];
  for(const label of [translate('Judul','zh'),'交易类型','价格单位','租期','报价'])assert.ok(headers.includes(label),label);
  const cell=(label:string)=>sheet.getRow(2).getCell(headers.indexOf(label));
  assert.equal(cell(translate('Judul','zh')).value,"'=私人土地 Café");
  assert.equal(cell(translate('Judul','zh')).type,ExcelJS.ValueType.String);
  assert.equal(cell('交易类型').value,'出租');assert.equal(cell('价格单位').value,'每公顷');assert.equal(cell('租期').value,'种植季');
  assert.equal(cell('报价').value,new Intl.NumberFormat('zh-CN',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(1234567)+' /ha /种植季');
  assert.equal(sheet.rowCount,2);assert.doesNotMatch(JSON.stringify(sheet.getSheetValues()),/OTHER PRIVATE INVENTORY/);
 });
});

// Decode actual drawing operators using the emitted ToUnicode CMap, not merely metadata.
function embeddedPdfText(pdf:string){
 const glyphs=new Map<string,string>();
 for(const block of pdf.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)){
  for(const pair of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)){
   const units=pair[2].match(/.{4}/g)||[];
   glyphs.set(pair[1].toLowerCase(),units.map(unit=>String.fromCharCode(parseInt(unit,16))).join(''));
  }
 }
 return [...pdf.matchAll(/<([0-9a-f]+)>\s*Tj/gi)].map(text=>(text[1].match(/.{4}/g)||[]).map(id=>glyphs.get(id.toLowerCase())??'\ufffd').join('')).join('');
}

test('Chinese PDF embeds a real CJK TrueType font and draws localized labels plus intact Unicode UGC',async()=>{
 await chineseInventory(async(app,c)=>{
  const report=await buildReport(app,c,{type:'listings',format:'pdf',from:'2026-11-01',to:'2026-11-30'});
  const pdf=Buffer.from(report.bytes).toString('latin1');
  assert.equal(report.mime,'application/pdf');assert.ok(pdf.startsWith('%PDF'));
  assert.match(pdf,/\/FontFile2\s+\d+\s+0\s+R/);assert.match(pdf,/\/BaseFont \/NotoSansSC/);
  const fontObject=pdf.match(/\/FontFile2\s+(\d+)\s+0\s+R/)![1];
  const fontStream=pdf.slice(pdf.indexOf(`\n${fontObject} 0 obj\n`)).match(/stream\r?\n([\s\S]*?)endstream/)![1];
  assert.deepEqual([...Buffer.from(fontStream.slice(0,4),'latin1')],[0,1,0,0]);assert.ok(fontStream.length>1000);
  assert.match(pdf,/\/Subtype \/Type0/);assert.match(pdf,/\/Encoding \/Identity-H/);assert.match(pdf,/\/ToUnicode \d+ 0 R/);
  const text=embeddedPdfText(pdf);
  assert.doesNotMatch(text,/\ufffd/);
  for(const value of ['PAPSEL.ID',translate('Laporan','zh'),'交易类型','已出租',"'=私人土地Café",'WIT','1,234,567'])assert.ok(text.replace(/\s/g,'').includes(value.replace(/\s/g,'')),value);
  assert.doesNotMatch(text,/OTHER PRIVATE INVENTORY/);
 });
});