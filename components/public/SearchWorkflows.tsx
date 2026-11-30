'use client';
import Link from 'next/link';
import {useState,type FormEvent} from 'react';
import {useI18n} from '@/components/shared/Preferences';
import {act,api} from '@/components/shared/Api';
import type {User} from '@/lib/types';
export function savedSearchFilters(query:string):Record<string,string>{const source=new URLSearchParams(query),result:Record<string,string>={};for(const key of ['q','category','regency','district','village','certificate','minPrice','maxPrice','minArea','maxArea','transactionType','priceUnit','rentalPeriod','irrigationType','vehicleAccess','waterSource']){const value=source.get(key)?.trim();if(value)result[key]=value;}
 // Keep the public search's effective quote basis when price comparison implies defaults.
 if(result.minPrice||result.maxPrice||['price_asc','price_desc'].includes(source.get('sort')||'')){
  result.transactionType||=result.rentalPeriod?'rent':'sale';
  result.priceUnit||='total';
 }
 return result;}
export function SurveyLink({propertyId}:{propertyId:string}){const {t}=useI18n();return <Link className="button outline full" href={'/dashboard/permintaan?propertyId='+encodeURIComponent(propertyId)}>{t('landPublic.survey')}</Link>;}
export function SaveSearch({query,user}:{query:string;user:User|null|undefined}){
 const {t}=useI18n();const [name,setName]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 async function save(e:FormEvent){e.preventDefault();if(!user||busy)return;setBusy(true);setError('');setMessage('');try{const result=await act<{id:string}>('saveSearch',{name:name.trim(),filters:savedSearchFilters(query)});const data=await api<{savedSearches?:{id:string;name:string}[]}>('/api/dashboard?section=favorites');if(!data.savedSearches?.some(search=>search.id===result.id&&search.name===name.trim()))throw Error(t('landPublic.saveUnconfirmed'));setMessage('landPublic.saved');}catch(e){setError(e instanceof Error?e.message:t('landPublic.saveFailed'));}finally{setBusy(false);}}
 return <section style={{margin:'16px 0'}} aria-label={t('landPublic.saveSearch')}><h2 style={{fontSize:'1.1rem'}}>{t('landPublic.saveSearch')}</h2><p className="muted">{t('landPublic.saveHint')}</p>{user?<form onSubmit={save} style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end'}}><label style={{flex:'1 1 220px'}}>{t('landPublic.searchName')}<input name="savedSearchName" required maxLength={100} value={name} onChange={e=>{setName(e.target.value);setMessage('');}}/></label><button className="button outline small" type="submit" disabled={busy||!name.trim()}>{t(busy?'landPublic.saving':'landPublic.saveSearch')}</button></form>:<Link href={'/masuk?next='+encodeURIComponent('/properti?'+query)}>{t('landPublic.loginToSave')}</Link>}{message&&<p role="status">{t(message)} <Link href="/dashboard/favorit">{t('landPublic.manageSearches')}</Link></p>}{error&&<p role="alert">{error}</p>}</section>;
}
