'use client';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {formatCurrency,formatDate,formatNumber,normalisePreferences,resolveTheme,translate,type Language,type Preferences,type Theme,type TranslationVariables} from '@/lib/i18n';
const defaults:Preferences={language:'id',theme:'light'};
type Value=Preferences&{resolvedTheme:'light'|'dark';save:(p:Preferences)=>Promise<void>;saving:boolean;error:string|null};
const Context=createContext<Value>({...defaults,resolvedTheme:'light',save:async()=>{throw Error('PreferencesProvider tidak tersedia')},saving:false,error:null});
const visitorKey='papsel.visitor.preferences';
function cookiePreferences(name:string):Preferences|null{try{const item=document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));return item?normalisePreferences(JSON.parse(decodeURIComponent(item.slice(name.length+1)))):null}catch{return null}}
function visitor():Preferences{try{const stored=localStorage.getItem(visitorKey);if(stored)return normalisePreferences(JSON.parse(stored))}catch{}return cookiePreferences('papsel.visitor')||defaults}
function apply(p:Preferences){const root=document.documentElement;root.lang=p.language;root.dataset.theme=resolveTheme(p.theme,window.matchMedia('(prefers-color-scheme: dark)').matches);root.dataset.themePreference=p.theme;root.style.colorScheme=root.dataset.theme;document.cookie=`papsel.display=${encodeURIComponent(JSON.stringify(p))}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;}
export function PreferencesProvider({children}:{children:ReactNode}){
 const [prefs,setPrefs]=useState<Preferences>(defaults),[resolved,setResolved]=useState<'light'|'dark'>('light'),[saving,setSaving]=useState(false),[error,setError]=useState<string|null>(null);
 const current=useRef(defaults),userId=useRef<string|null>(null),version=useRef(0),pending=useRef<Promise<void>>(Promise.resolve()),mounted=useRef(false),writes=useRef<Promise<void>>(Promise.resolve()),bootstrapReady=useRef(false);
 const update=useCallback((p:Preferences)=>{current.current=p;apply(p);setPrefs(p);setResolved(document.documentElement.dataset.theme as 'light'|'dark');},[]);
 useEffect(()=>{mounted.current=true;update(cookiePreferences('papsel.display')||visitor());const media=window.matchMedia('(prefers-color-scheme: dark)');const mediaChanged=()=>update(current.current);media.addEventListener('change',mediaChanged);
  const sync=()=>{const generation=++version.current;bootstrapReady.current=false;userId.current=null;pending.current=fetch('/api/bootstrap',{credentials:'same-origin'}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(!mounted.current||generation!==version.current)return;bootstrapReady.current=true;userId.current=data.user?.id||null;update(data.user?normalisePreferences(data.user.preferences):visitor());}).catch(()=>{});};
  sync();window.addEventListener('papsel:auth',sync);
  const storage=(event:StorageEvent)=>{if((event.key===visitorKey||event.key===null)&&!userId.current)update(visitor());};window.addEventListener('storage',storage);
  return()=>{mounted.current=false;version.current++;media.removeEventListener('change',mediaChanged);window.removeEventListener('papsel:auth',sync);window.removeEventListener('storage',storage);};
 },[update]);
 const save=useCallback((input:Preferences)=>{
  const next=normalisePreferences(input),generation=version.current;
  const operation=writes.current.catch(()=>{}).then(async()=>{
   if(mounted.current){setSaving(true);setError(null)}
   try{
    await pending.current;
    if(!mounted.current||version.current!==generation||!bootstrapReady.current)throw Error(translate('Preferensi gagal disimpan.',current.current.language));
    if(userId.current){
     const r=await fetch('/api/action',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','Accept-Language':current.current.language},body:JSON.stringify({action:'updatePreferences',preferences:next})});
     const body=await r.json();
     if(!r.ok)throw Error(translate(body.errorKey||body.error||'Preferensi gagal disimpan.',current.current.language,body.errorVars));
    }else{
     try{localStorage.setItem(visitorKey,JSON.stringify(next))}catch{/* Cookie fallback remains active. */}
     document.cookie=`papsel.visitor=${encodeURIComponent(JSON.stringify(next))}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;
    }
    if(version.current!==generation)throw Error(translate('Sesi akun berubah.',current.current.language));
    update(next);window.dispatchEvent(new Event('papsel:preferences'));
   }catch(e){const message=e instanceof Error?e.message:'Preferensi gagal disimpan.';if(mounted.current)setError(message);throw e}
   finally{if(mounted.current)setSaving(false)}
  });
  writes.current=operation;return operation;
 },[update]);
 return <Context.Provider value={{...prefs,resolvedTheme:resolved,save,saving,error}}>{children}</Context.Provider>;
}
export function usePreferences(){return useContext(Context)}
export function useI18n(){const {language}=usePreferences();const t=useCallback((message:string,vars?:TranslationVariables)=>translate(message,language,vars),[language]);const number=useCallback((value:number,options?:Intl.NumberFormatOptions)=>formatNumber(value,language,options),[language]);const currency=useCallback((value:number)=>formatCurrency(value,language),[language]);const date=useCallback((value:string|number|Date,options?:Intl.DateTimeFormatOptions)=>formatDate(value,language,options),[language]);return {language,t,formatNumber:number,formatCurrency:currency,formatDate:date}}
export function SkipLink(){const {t}=useI18n();return <a href="#main-content" className="skip-link">{t('Langsung ke konten')}</a>}
