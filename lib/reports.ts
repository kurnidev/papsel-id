import ExcelJS from 'exceljs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {jsPDF} from 'jspdf';
import {z} from 'zod';
import {ApiError,type Backend,type Context} from './backend';
import {localeFor,translate} from './i18n';
import {dateRange,settings,inquiries} from './platform';
import {propertyRows} from './listings';
import {formatPropertyPrice} from './property-presentation';
// Export-specific metadata is localized without exposing raw enum values.
const landReportLabels:Record<string,[string,string,string]>={transactionType:['Transaksi','Transaction','交易类型'],priceUnit:['Satuan harga','Price unit','价格单位'],rentalPeriod:['Periode sewa','Rental period','租期'],quotedPrice:['Harga penawaran','Quoted price','报价'],sale:['Jual','Sale','出售'],rent:['Sewa','Rent','出租'],total:['Total','Total','总价'],m2:['Per m²','Per m²','每平方米'],hectare:['Per hektare','Per hectare','每公顷'],month:['Bulan','Month','月'],year:['Tahun','Year','年'],season:['Musim tanam','Growing season','种植季'],rented:['Disewakan','Rented','已出租']};
const headings:Record<string,string>={id:'ID',judul:'Judul',kategori:'Kategori',kabupaten:'Kabupaten',harga:'Harga',luas:'Luas tanah (m²)',status:'Status',demo:'Demo',dilihat:'Dilihat',favorit:'Favorit',permintaan:'Permintaan',tanggal:'Tanggal',perangkat:'Perangkat',peramban:'Peramban',tampilan:'Tampilan',pengunjung:'Pengunjung',metrik:'Metrik',nilai:'Nilai',keterangan:'Keterangan',properti:'Properti',propertyId:'ID properti',propertyTitle:'Properti',name:'Nama',email:'Email',phone:'Telepon',message:'Pesan',notes:'Catatan',assignedTo:'Penanggung jawab',createdAt:'Tanggal',amount:'Jumlah',currency:'Mata uang',user_id:'ID pengguna'};
const metrics:Record<string,string>={totalUsers:'Total pengguna',totalAdvertisers:'Total pemasang iklan',totalListings:'Total iklan',activeListings:'Iklan aktif',pendingListings:'Iklan menunggu',rejectedListings:'Iklan ditolak',totalInquiries:'Total permintaan',totalVisitors:'Total pengunjung',totalViews:'Total dilihat',totalFavorites:'Total favorit',pageViews:'Tampilan halaman',uniqueVisitors:'Pengunjung unik',avgSessionDuration:'Durasi sesi rata-rata (detik)',visitors:'Pengunjung',returningVisitors:'Pengunjung kembali'};
const states:Record<string,string>={draft:'Draf',submitted:'Diajukan',pending_review:'Menunggu peninjauan',approved:'Disetujui',published:'Dipublikasikan',rejected:'Ditolak',revision_required:'Perlu revisi',inactive:'Tidak aktif',sold:'Terjual',new:'Baru',processing:'Diproses',forwarded:'Diteruskan',waiting:'Menunggu',completed:'Selesai',cancelled:'Dibatalkan',paid:'Dibayar'};
const reportNames:Record<string,string>={summary:'Ringkasan',listings:'Iklan',performance:'Kinerja',inquiries:'Permintaan',visitors:'Pengunjung',revenue:'Pendapatan'};
export const safeCell=(v:unknown)=>{const s=String(v??'');return /^[\s]*[=+@\-\t\r]/.test(s)?"'"+s:s};
export async function buildReport(app:Backend,c:Context,filters:Record<string,string>){
 const user=await app.require(c);const language=user.preferences.language;const locale=localeFor(language);const t=(key:string,vars?:Record<string,string|number>)=>translate(key,language,vars);
 const date=(value:any)=>{const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat(locale,{timeZone:'Asia/Jayapura',day:'numeric',month:'short',year:'numeric'}).format(d):String(value??'')};
 const number=(value:any)=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(Number(value));
 const currency=(value:any)=>new Intl.NumberFormat(locale,{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(value));
 if(user.role==='moderator')throw new ApiError('Akses ditolak',403);
 const type=z.enum(['summary','listings','performance','inquiries','visitors','revenue']).parse(filters.type||'summary');const format=z.enum(['csv','xlsx','pdf']).parse(filters.format||'csv');const range=dateRange(filters);const isAdmin=['admin','super_admin'].includes(user.role);let rows:Record<string,any>[]=[];
 if(type==='revenue'){
  if((await settings(app)).monetizationEnabled!=='true')throw new ApiError('Monetisasi belum diaktifkan',409);
  rows=(await app.db.query(`SELECT id,amount,currency,status,created_at AS tanggal FROM payments WHERE ${isAdmin?'true':'user_id=$1'} AND status='paid' AND currency='IDR' AND created_at BETWEEN $${isAdmin?1:2} AND $${isAdmin?2:3}`,isAdmin?range:[user.id,...range])).rows;
  if(!rows.length)throw new ApiError('Belum ada pembayaran riil untuk laporan pendapatan',409);
 }else if(type==='summary'){
  if(isAdmin){const a=await app.admin(c);rows=Object.entries(a.stats).map(([metrik,nilai])=>({metrik,nilai}))}else{const d=await app.dashboard(c,filters);rows=Object.entries(d.stats).map(([metrik,nilai])=>({metrik,nilai}))}
 }else if(type==='inquiries'){
  if(isAdmin)rows=await inquiries(app,'i.created_at BETWEEN $1 AND $2',range,true);
  else{const d=await app.dashboard(c,filters);rows=d.inquiries.map(({id,propertyTitle,status,createdAt}:any)=>({id,properti:propertyTitle,status,tanggal:createdAt}))}
 }else if(type==='visitors'){
  const params=isAdmin?range:[user.id,...range];const index=isAdmin?1:2;
  rows=(await app.db.query(`SELECT e.created_at::date::text AS tanggal,e.device AS perangkat,e.browser AS peramban,count(*)::int AS tampilan,count(DISTINCT visitor_hash)::int AS pengunjung FROM analytics_events e LEFT JOIN properties p ON p.id=e.property_id WHERE ${isAdmin?'true':'p.owner_id=$1'} AND e.created_at BETWEEN $${index} AND $${index+1} GROUP BY e.created_at::date,e.device,e.browser ORDER BY e.created_at::date`,params)).rows;
 }else{
  const props=await propertyRows(app,isAdmin?'p.created_at BETWEEN $1 AND $2':'p.owner_id=$1 AND p.created_at BETWEEN $2 AND $3',isAdmin?range:[user.id,...range],'',{userId:user.id,role:user.role});
  rows=props.map(p=>({id:p.id,judul:p.title,kategori:p.category,kabupaten:p.regency,harga:p.price,luas:p.landArea,status:p.status,...type==='performance'?{dilihat:p.views,favorit:p.favorites,permintaan:p.inquiryCount}:{},demo:p.demo?'Ya':'Tidak',tanggal:p.createdAt,transactionType:p.transactionType,priceUnit:p.priceUnit,rentalPeriod:p.rentalPeriod,quotedPrice:formatPropertyPrice(p,language)}));
 }
 const keys=rows.length?Object.keys(rows[0]):['keterangan'];if(!rows.length)rows=[{keterangan:'Tidak ada data pada rentang ini'}];
 const landLabel=(key:string)=>landReportLabels[key]?.[language==='en'?1:language==='zh'?2:0]||key;
 const labels=keys.map(key=>landReportLabels[key]?landLabel(key):t(headings[key]||key));
 const display=(key:string,value:any)=>{
  if(value===null||value===undefined)return '';
  if(['tanggal','createdAt'].includes(key))return date(value);
  if(['harga','amount'].includes(key))return currency(value);
  if(key==='currency')return 'IDR';
  if(['transactionType','priceUnit','rentalPeriod'].includes(key))return landLabel(String(value));
  if(key==='status'&&value==='rented')return landLabel(value);
  if(key==='metrik')return metrics[String(value)]?t(metrics[String(value)]):String(value);
  if(key==='status')return states[String(value)]?t(states[String(value)]):String(value);
  if(key==='kategori'&&['Tanah','Rumah','Ruko','Bangunan','Kebun','Sawah'].includes(value))return t(value);
  if(key==='demo')return t(value);
  if(key==='keterangan'&&value==='Tidak ada data pada rentang ini')return t(value);
  if(typeof value==='number')return number(value);
  return String(value);
 };
 const clean=rows.map(row=>Object.fromEntries(keys.map(k=>[k,safeCell(display(k,row[k]))])));
 let bytes:Uint8Array,mime:string;
 if(format==='csv'){const escape=(v:string)=>'"'+v.replaceAll('"','""')+'"';bytes=Buffer.from('\ufeff'+[labels.map(escape).join(','),...clean.map(row=>keys.map(k=>escape(row[k])).join(','))].join('\r\n'));mime='text/csv; charset=utf-8'}
 else if(format==='xlsx'){const book=new ExcelJS.Workbook();book.creator='PAPSEL.ID';const sheet=book.addWorksheet(t('Laporan'));sheet.columns=keys.map((k,index)=>({header:labels[index],key:k,width:24}));sheet.addRows(clean);sheet.getRow(1).font={bold:true};bytes=new Uint8Array(await book.xlsx.writeBuffer());mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}
 else{
  const doc=new jsPDF({orientation:'landscape'});const chinese=language==='zh';
  if(chinese){
   // Fixed local asset only: neither request filters nor UGC can choose a file/URL.
   // Deploy public/fonts with the server; see its accompanying SIL OFL license.
   const font=await readFile(join(process.cwd(),'public','fonts','NotoSansSC-Regular.ttf'));
   doc.addFileToVFS('NotoSansSC-Regular.ttf',font.toString('base64'));
   doc.addFont('NotoSansSC-Regular.ttf','NotoSansSC','normal');doc.setFont('NotoSansSC','normal');
  }
  doc.setFontSize(15);doc.text('PAPSEL.ID — '+t('Laporan')+' '+t(reportNames[type]),12,15);
  doc.setFontSize(9);doc.text(t('Rentang {from} s.d. {to} | WIT',{from:date(range[0]),to:date(range[1])}),12,23);
  let y=32;const width=273/keys.length;
  const line=(values:string[],bold=false)=>{
   if(y>190){doc.addPage();y=15}
   doc.setFont(chinese?'NotoSansSC':'helvetica',!chinese&&bold?'bold':'normal');
   const lines=values.map(v=>doc.splitTextToSize(v,width-3));const height=Math.max(...lines.map(a=>a.length))*4+3;
   for(let i=0;i<values.length;i++)doc.text(lines[i],12+i*width,y);y+=height;
  };
  line(labels,true);for(const row of clean)line(keys.map(k=>row[k]));bytes=new Uint8Array(doc.output('arraybuffer'));mime='application/pdf';
 }
 await app.audit(user.id,'exportReport',undefined,{type,format,from:range[0],to:range[1],count:rows.length});return {bytes,mime,name:`papsel-${type}.${format}`};
}
