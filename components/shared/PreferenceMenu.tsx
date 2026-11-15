'use client';
import {useEffect,useRef,useState} from 'react';
import {Settings2} from 'lucide-react';
import {AppearanceSettings} from './AppearanceSettings';
import {useI18n} from './Preferences';
/** Visitor access to the same saved/draft controls, without making an account. */
export function PreferenceMenu(){const [open,setOpen]=useState(false),{t}=useI18n(),trigger=useRef<HTMLButtonElement>(null);useEffect(()=>{if(!open)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus()}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)},[open]);return <div className="preference-menu"><button ref={trigger} type="button" className="icon-button" aria-label={t('Tampilan (Tema) & Bahasa')} aria-expanded={open} onClick={()=>setOpen(!open)}><Settings2 size={18}/></button>{open&&<div className="preference-menu-panel" role="region" aria-label={t('Tampilan (Tema) & Bahasa')}><button className="preference-menu-close" aria-label={t('Tutup')} onClick={()=>{setOpen(false);trigger.current?.focus()}} type="button">×</button><AppearanceSettings/></div>}</div>}
