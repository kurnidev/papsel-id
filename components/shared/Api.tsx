'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Bootstrap } from '@/lib/types';
import {getLanguage,translate} from '@/lib/i18n';
export async function api<T = any>(url:string, init?:RequestInit):Promise<T> {
  const headers=new Headers(init?.headers);headers.set('Accept-Language',getLanguage());
  const response=await fetch(url,{credentials:'same-origin',...init,headers});
  const body=await response.json().catch(()=>({error:'Respons server tidak dapat dibaca.'}));
  if(!response.ok) throw Object.assign(new Error(translate(body.errorKey||body.error||'Permintaan tidak dapat diproses.',getLanguage(),body.errorVars)),{status:response.status,fields:body.fields});
  return body as T;
}
export async function act<T = any>(action:string,payload:Record<string,any>={}):Promise<T> {
  const result=await api<T>('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
  if(['login','register','logout','changePassword','resetPassword'].includes(action))window.dispatchEvent(new Event('papsel:auth'));
  return result;
}
export function useBootstrap() {
  const [data,setData]=useState<Bootstrap|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const refresh=useCallback(async()=>{setLoading(true);try{setData(await api<Bootstrap>('/api/bootstrap'));setError(null);}catch(e){setError(e instanceof Error?e.message:'Koneksi gagal.');}finally{setLoading(false);}},[]);
  useEffect(()=>{void refresh();},[refresh]);
  return {data,loading,error,refresh};
}
