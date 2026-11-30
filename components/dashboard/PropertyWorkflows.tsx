'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {act,api} from '@/components/shared/Api';
import {useI18n} from '@/components/shared/Preferences';
import {Alert,Empty,Field,Panel} from './ui';

type SavedSearch={id:string;name:string;filters:Record<string,string>;emailStatus:string};
type SearchMatch={id:string;searchId:string;searchName:string;propertyId:string;propertyTitle:string;propertySlug:string;createdAt:string};
type Survey={id:string;propertyId:string;propertyTitle:string;status:string;scheduledAt:string;timeZone:string;forwarded:boolean;name?:string;email?:string;phone?:string;message?:string;notes?:string};
export type PropertyWorkflowData={savedSearches?:SavedSearch[];searchMatches?:SearchMatch[];surveyRequests?:Survey[];user?:{name?:string;email?:string;phone?:string}};
type PublicProperty={id:string;title:string;slug:string};
const filterKeys=['q','category','regency','district','village','certificate','minPrice','maxPrice','minArea','maxArea','transactionType','priceUnit','rentalPeriod','irrigationType','vehicleAccess','waterSource'];
const statusKeys:Record<string,string>={requested:'Survei diajukan',confirmed:'Survei dikonfirmasi',completed:'Survei selesai',cancelled:'Survei dibatalkan'};

export function PropertyWorkflows({data,refresh,admin=false}:{data?:PropertyWorkflowData|null;refresh?:()=>void|Promise<void>;admin?:boolean}){
 const {t,language,formatDate}=useI18n();
 const [local,setLocal]=useState<PropertyWorkflowData|null>(null),[error,setError]=useState(''),[success,setSuccess]=useState(''),[busy,setBusy]=useState(false);
 const [properties,setProperties]=useState<PublicProperty[]>([]),[propertyId,setPropertyId]=useState(''),[propertyQuery,setPropertyQuery]=useState(''),[propertyError,setPropertyError]=useState('');
 const [search,setSearch]=useState<Record<string,string>>({name:'',category:'',transactionType:'',priceUnit:'total',rentalPeriod:''});
 const current=data||local;
 const reload=useCallback(async()=>{if(refresh)await refresh();if(!data)setLocal(await api<PropertyWorkflowData>(admin?'/api/admin':'/api/dashboard'));},[refresh,data,admin]);
 useEffect(()=>{if(data)return;let live=true;api<PropertyWorkflowData>(admin?'/api/admin':'/api/dashboard').then(value=>{if(live)setLocal(value)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[data,admin,language]);
 useEffect(()=>{
  if(admin)return;let live=true;
  const requestedId=new URLSearchParams(window.location.search).get('propertyId')||'';
  const query=new URLSearchParams(window.location.search);setSearch(value=>({...value,...Object.fromEntries(filterKeys.filter(key=>query.has(key)).map(key=>[key,query.get(key)!]))}));
  (async()=>{
   let page=1,pages=1,options:PublicProperty[]=[];
   do{const result=await api<{items:PublicProperty[];pages:number}>(`/api/properties?limit=100&page=${page}`);options=[...options,...result.items];pages=result.pages;page++;if(!requestedId||options.some(p=>p.id===requestedId))break;}while(page<=pages);
   if(!live)return;setProperties(options);
   // A URL id is only a hint: selection/title come from the actual public API.
   if(requestedId){if(options.some(p=>p.id===requestedId)){setPropertyId(requestedId);setPropertyError('')}else setPropertyError(t('Properti survei tidak tersedia'))}
  })().catch(e=>{if(live)setPropertyError(e.message)});return()=>{live=false};
 },[admin,language,t]);
 async function run(action:string,payload:Record<string,unknown>,after?:()=>void){setBusy(true);setError('');setSuccess('');try{await act(action,payload);await reload();after?.();setSuccess(t('Perubahan alur properti tersimpan'))}catch(e){setError(e instanceof Error?e.message:t('Alur properti gagal diproses'))}finally{setBusy(false)}}
 function save(event:FormEvent<HTMLFormElement>){event.preventDefault();const filters=Object.fromEntries(filterKeys.filter(key=>search[key]).map(key=>[key,search[key]]));void run('saveSearch',{id:search.id||undefined,name:search.name,filters,emailNotifications:false},()=>setSearch(value=>({...value,id:'',name:''})))}
 function request(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget,values=new FormData(form),when=String(values.get('scheduledAt'));if(!propertyId||!properties.some(p=>p.id===propertyId)){setError(t('Pilih properti publik untuk survei'));return}
  // datetime-local is a Jayapura wall time, never the browser's host timezone.
  const date=new Date(`${when}:00+09:00`);if(!Number.isFinite(date.getTime())){setError(t('Waktu survei tidak valid'));return}
  void run('requestSurvey',{propertyId,scheduledAt:date.toISOString(),timeZone:'Asia/Jayapura',name:values.get('name'),email:values.get('email'),phone:values.get('phone'),message:values.get('message'),consent:values.get('consent')==='on'},()=>form.reset());
 }
 async function findProperties(){setPropertyError('');try{const result=await api<{items:PublicProperty[]}>(`/api/properties?limit=100&q=${encodeURIComponent(propertyQuery)}`);setProperties(result.items);setPropertyId('')}catch(e){setPropertyError(e instanceof Error?e.message:t('Properti survei tidak tersedia'))}}
 const input=(key:string,label:string,type='text')=><Field key={key} label={t(label)}><input name={key} type={type} min={type==='number'?0:undefined} step={type==='number'?'any':undefined} maxLength={type==='text'?200:undefined} value={search[key]||''} onChange={e=>setSearch(v=>({...v,[key]:e.target.value}))}/></Field>;
 const select=(key:string,label:string,options:[string,string][]) => <Field key={key} label={t(label)}><select name={key} value={search[key]||''} onChange={e=>setSearch(v=>({...v,[key]:e.target.value}))}><option value="">{t('Semua')}</option>{options.map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></Field>;
 return <div className="db-workflows">
  {error&&<Alert>{error}</Alert>}{success&&<Alert success>{success}</Alert>}
  {!admin&&<>
   <Panel title={t('Pencarian tersimpan')}>
    <p className="db-muted">{t('Kecocokan diperiksa saat panel dibuka atau dimuat ulang. Notifikasi hanya di akun ini.')}</p>
    <p className="db-muted" data-email-status="not_configured">{t('Email notifikasi belum dikonfigurasi')}</p>
    <form onSubmit={save}>
     <div className="db-form-grid">
      <Field label={t('Nama pencarian')}><input name="searchName" required maxLength={100} value={search.name||''} onChange={e=>setSearch(v=>({...v,name:e.target.value}))}/></Field>
      {input('q','Kata kunci pencarian')}
      {select('category','Kategori properti',['Tanah','Rumah','Ruko','Bangunan','Kebun','Sawah'].map(v=>[v,v]))}
      {select('transactionType','Jenis transaksi',[['sale','Dijual'],['rent','Disewakan']])}
      {select('priceUnit','Satuan harga',[['total','Total'],['m2','Per m²'],['hectare','Per hektare']])}
      {select('rentalPeriod','Periode sewa',[['month','Bulanan'],['year','Tahunan'],['season','Musiman']])}
      {input('regency','Kabupaten pencarian')}{input('district','Distrik pencarian')}{input('village','Kampung pencarian')}
      {input('minPrice','Harga kutipan minimum','number')}{input('maxPrice','Harga kutipan maksimum','number')}
      {input('minArea','Luas minimum m²','number')}{input('maxArea','Luas maksimum m²','number')}
      {input('certificate','Sertifikat pencarian')}{input('irrigationType','Jenis irigasi')}{input('vehicleAccess','Akses kendaraan')}{input('waterSource','Sumber air')}
     </div>
     <p className="db-muted">{t('Harga dibandingkan sesuai jenis transaksi, satuan, dan periode yang dipilih. Harga tanpa pilihan menggunakan jual total.')}</p>
     <button className="db-btn primary" disabled={busy}>{t(search.id?'Perbarui pencarian':'Simpan pencarian')}</button>
     {search.id&&<button type="button" className="db-btn" onClick={()=>setSearch({name:'',priceUnit:'total'})}>{t('Batal edit pencarian')}</button>}
    </form>
    {!current?.savedSearches?.length?<Empty title={t('Belum ada pencarian tersimpan')}/>:<div className="db-table-wrap"><table><thead><tr><th>{t('Nama pencarian')}</th><th>{t('Filter pencarian')}</th><th>{t('Tindakan')}</th></tr></thead><tbody>{current.savedSearches.map(s=><tr key={s.id}><td>{s.name}</td><td>{Object.entries(s.filters).map(([key,value])=>`${key}: ${value}`).join(' · ')||t('Semua')}</td><td><button className="db-btn" disabled={busy} onClick={()=>setSearch({...s.filters,id:s.id,name:s.name})}>{t('Edit pencarian')}</button><button className="db-btn" disabled={busy} onClick={()=>void run('deleteSavedSearch',{id:s.id})}>{t('Hapus pencarian')}</button></td></tr>)}</tbody></table></div>}
   </Panel>
   <Panel title={t('Notifikasi kecocokan properti')} action={<button type="button" className="db-btn" disabled={busy} onClick={()=>{setBusy(true);setError('');void reload().catch(e=>setError(e.message)).finally(()=>setBusy(false))}}>{t('Periksa kecocokan')}</button>}>
    {!current?.searchMatches?.length?<Empty title={t('Belum ada properti yang cocok')}/>:<ul>{current.searchMatches.map(m=><li key={m.id}><a className="db-text-link" href={`/properti/${m.propertySlug}`}>{m.propertyTitle}</a><small> · {m.searchName} · {formatDate(m.createdAt)}</small></li>)}</ul>}
   </Panel>
   <Panel title={t('Ajukan survei melalui PAPSEL.ID')}>
    <p className="db-muted">{t('Permintaan dikoordinasikan administrator, bukan janji jadwal atau sertifikasi legalitas.')}</p>
    <div className="db-form-grid"><Field label={t('Cari judul properti')}><input value={propertyQuery} onChange={e=>setPropertyQuery(e.target.value)} maxLength={200}/></Field><button type="button" className="db-btn" disabled={busy} onClick={()=>void findProperties()}>{t('Cari properti survei')}</button></div>
    {propertyError&&<Alert>{propertyError}</Alert>}
    <form onSubmit={request}>
     <Field label={t('Properti survei')}><select required name="propertyId" value={propertyId} onChange={e=>setPropertyId(e.target.value)}><option value="">{t('Pilih properti publik untuk survei')}</option>{properties.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></Field>
     <div className="db-form-grid">
      <Field label={t('Nama pemohon survei')}><input required name="name" minLength={2} maxLength={100} defaultValue={current?.user?.name||''}/></Field>
      <Field label={t('Email koordinasi survei')}><input required type="email" name="email" maxLength={254} defaultValue={current?.user?.email||''}/></Field>
      <Field label={t('Telepon koordinasi survei')}><input required type="tel" name="phone" minLength={6} maxLength={30} defaultValue={current?.user?.phone||''}/></Field>
      <Field label={t('Usulan waktu survei')} hint={t('Asia/Jayapura (WIT, UTC+09:00), maksimal 180 hari mendatang')}><input required type="datetime-local" name="scheduledAt"/></Field>
     </div>
     <Field label={t('Pesan koordinasi survei')}><textarea name="message" maxLength={2000}/></Field>
     <label className="db-check"><input required name="consent" type="checkbox"/>{t('Saya setuju PAPSEL.ID menggunakan kontak ini untuk koordinasi survei. Kontak tidak ditampilkan kepada pemasang.')}</label>
     <button className="db-btn primary" disabled={busy||!propertyId}>{t('Kirim permintaan survei')}</button>
    </form>
   </Panel>
  </>}
  <Panel title={t('Permintaan survei')}>
   {!current?.surveyRequests?.length?<Empty title={t('Belum ada permintaan survei')}/>:<div className="db-table-wrap"><table><thead><tr><th>{t('Properti survei')}</th><th>{t('Usulan waktu survei')}</th><th>{t('Status survei')}</th><th>{t('Koordinasi survei')}</th></tr></thead><tbody>{current.surveyRequests.map(s=><tr key={s.id}><td>{s.propertyTitle}</td><td>{formatDate(s.scheduledAt,{dateStyle:'medium',timeStyle:'short'})}<small>Asia/Jayapura</small></td><td>{t(statusKeys[s.status]||s.status)}{s.forwarded&&<small>{t('Diteruskan kepada pemasang')}</small>}</td><td>
    {s.name&&<p>{s.name} · {s.email} · {s.phone}</p>}{s.message&&<p>{s.message}</p>}
    {admin&&<form onSubmit={event=>{event.preventDefault();const v=new FormData(event.currentTarget);void run('updateSurvey',{id:s.id,status:v.get('status'),notes:v.get('notes'),forward:v.get('forward')==='on'})}}>
     <Field label={t('Status survei')}><select name="status" defaultValue={s.status}>{[s.status,...(s.status==='requested'?['confirmed','cancelled']:s.status==='confirmed'?['completed','cancelled']:[])].map(status=><option key={status} value={status}>{t(statusKeys[status]||status)}</option>)}</select></Field>
     <Field label={t('Catatan internal survei')}><textarea name="notes" maxLength={5000} defaultValue={s.notes||''}/></Field>
     <label className="db-check"><input name="forward" type="checkbox" defaultChecked={s.forwarded}/>{t('Teruskan ringkasan jadwal kepada pemasang tanpa kontak dan catatan internal')}</label>
     <button disabled={busy} className="db-btn primary">{t('Simpan koordinasi survei')}</button>
    </form>}
   </td></tr>)}</tbody></table></div>}
  </Panel>
 </div>;
}
export default PropertyWorkflows;
