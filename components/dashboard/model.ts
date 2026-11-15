import {getLanguage,translate,formatCurrency,formatNumber,formatDate,type Language} from '@/lib/i18n';
export function validateListingStep(step:number, d:Record<string,any>,language:Language=getLanguage()):string {
  const t=(message:string)=>translate(message,language);
  if(step===0) { if(!d.title?.trim() || !d.category) return t('Lengkapi judul dan kategori properti.'); if(d.title.trim().length<8) return t('Judul minimal 8 karakter.'); if(!d.locationId || !d.address?.trim()) return t('Lengkapi lokasi dan alamat properti.'); }
  if(step===1 && (!Number.isFinite(Number(d.landArea)) || Number(d.landArea)<=0)) return t('Luas tanah harus lebih dari 0 m².');
  if(step===1 && ['Rumah','Ruko','Bangunan'].includes(d.category) && !(Number(d.buildingArea)>0)) return t('Luas bangunan harus lebih dari 0 m².');
  if(step===1 && !d.certificate?.trim()) return t('Pilih informasi sertifikat.');
  if(step===2 && (!(Number(d.price)>0) || (d.description?.trim().length||0)<20)) return t('Harga harus lebih dari 0 dan deskripsi minimal 20 karakter.');
  if(step===3 && !d.images?.length) return t('Unggah setidaknya satu foto properti.');
  if(step===4 && !d.acceptDisclaimer) return t('Persetujuan pernyataan tanggung jawab diperlukan.');
  return '';
}
export function listingPayload<T extends Record<string,any>>(d:T, submit:boolean) : Omit<T,'images'|'documents'|'regencyId'|'districtId'|'landArea'|'buildingArea'|'price'|'latitude'|'longitude'|'facilities'|'acceptDisclaimer'> & {landArea:number;buildingArea:number|null;price:number;latitude:number|null;longitude:number|null;imageIds:string[];documentIds:string[];facilities:string[];submit:boolean;acceptDisclaimer:boolean}  { const {images,documents,regencyId,districtId,landArea,buildingArea,price,latitude,longitude,facilities,acceptDisclaimer,...fields}=d; return {...fields,landArea:Number(d.landArea)||0,buildingArea:d.buildingArea?Number(d.buildingArea):null,price:Number(d.price)||0,latitude:d.latitude!==''&&d.latitude!=null?Number(d.latitude):null,longitude:d.longitude!==''&&d.longitude!=null?Number(d.longitude):null,imageIds:(d.images||[]).map((x:any)=>x.id),documentIds:(d.documents||[]).map((x:any)=>x.id),facilities:Array.isArray(d.facilities)?d.facilities:[],submit,acceptDisclaimer:!!d.acceptDisclaimer}; }
export function filterListings<T extends {status:string;title:string}>(items:T[], status:string, q:string) {return items.filter(p=>(status==='all'||p.status===status||(status==='review'&&['submitted','pending_review','approved'].includes(p.status)))&&p.title.toLowerCase().includes(q.toLowerCase()));}
export function moveUpload<T>(items:T[],from:number,to:number):T[] { if(to<0||to>=items.length) return items; const next=[...items]; const [item]=next.splice(from,1);next.splice(to,0,item);return next; }
export function canAdminSection(role:string,section:string) {return ['super_admin','admin'].includes(role)||(role==='moderator'&&['overview','listings','inquiries'].includes(section));}
export const statusLabels:Record<string,string>={draft:'Draf',submitted:'Diajukan',pending_review:'Menunggu review',approved:'Disetujui — belum tayang',published:'Aktif',revision_required:'Perlu revisi',rejected:'Ditolak',inactive:'Nonaktif',sold:'Terjual',new:'Baru',processing:'Diproses',forwarded:'Diteruskan ke pemasang',waiting:'Menunggu respons',completed:'Selesai',cancelled:'Dibatalkan',pending:'Menunggu verifikasi',verified:'Terverifikasi',suspended:'Ditangguhkan',open:'Terbuka',resolved:'Terselesaikan',closed:'Ditutup'};
export const detailLabels:Record<string,string>={bedrooms:'Kamar tidur',bathrooms:'Kamar mandi',floors:'Lantai',electricity:'Listrik',water:'Air',parking:'Parkir',plantationType:'Jenis tanaman',productivePlants:'Tanaman produktif',soilCondition:'Kondisi tanah',waterAvailability:'Ketersediaan air',suitability:'Kesesuaian',length:'Panjang',width:'Lebar',condition:'Kondisi'};
export const money=(n:number)=>formatCurrency(n||0);
export const number=(n:number)=>formatNumber(n||0);
export const date=(v:string)=>v?formatDate(v,getLanguage(),{day:'numeric',month:'short',year:'numeric'}):'—';
