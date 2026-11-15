'use client';
import {useEffect,useState} from 'react';
import {Check,Monitor,Palette,Languages,Info,Undo2} from 'lucide-react';
import {useI18n,usePreferences} from './Preferences';
import type {Language,Theme} from '@/lib/i18n';
const themes=[['light','Terang (Light)','Tampilan standar dengan latar belakang cerah.'],['dark','Gelap (Dark)','Tampilan gelap yang nyaman, terutama pada malam hari.'],['system','Otomatis (Sistem)','Mengikuti pengaturan tema perangkat Anda.']] as const;
export function AppearanceSettings(){const saved=usePreferences(),{t}=useI18n();const [language,setLanguage]=useState<Language>(saved.language),[theme,setTheme]=useState<Theme>(saved.theme),[success,setSuccess]=useState(false);
 useEffect(()=>{setLanguage(saved.language);setTheme(saved.theme)},[saved.language,saved.theme]);
 return <form className="appearance-settings" onSubmit={async e=>{e.preventDefault();setSuccess(false);try{await saved.save({language,theme});setSuccess(true)}catch{}}}>
 <div className="appearance-intro"><Monitor size={27}/><div><h3>{t('Tampilan (Tema) & Bahasa')}</h3><p>{t('Atur tampilan antarmuka PAPSEL.ID dan pilih bahasa yang Anda gunakan.')}</p></div></div>
 <fieldset><legend><Palette size={20}/>{t('Tema Tampilan')}</legend><p>{t('Pilih mode tampilan yang paling nyaman untuk Anda.')}</p><div className="theme-options">{themes.map(([value,label,description])=><label key={value} className={'theme-option '+(theme===value?'selected':'')}><span className={'theme-preview preview-'+value} aria-hidden="true"><span/><i/><i/><i/>{theme===value&&<b><Check size={14}/></b>}</span><span className="option-title"><input type="radio" name="theme" value={value} checked={theme===value} onChange={()=>{setTheme(value);setSuccess(false)}}/>{t(label)}</span><small>{t(description)}</small></label>)}</div></fieldset>
 <fieldset><legend><Languages size={20}/>{t('Bahasa')}</legend><p>{t('Pilih bahasa yang digunakan di seluruh PAPSEL.ID.')}</p><div className="language-options">{([['id','🇮🇩','Bahasa Indonesia','Bahasa utama (disarankan)'],['en','🇬🇧','English','Gunakan PAPSEL.ID dalam bahasa Inggris.']] as const).map(([value,flag,label,description])=><label key={value} className={'language-option '+(language===value?'selected':'')}><input className="sr-only" type="radio" name="language" value={value} checked={language===value} onChange={()=>{setLanguage(value);setSuccess(false)}}/><span className="language-flag" aria-hidden="true">{flag}</span><span><strong>{label}</strong><small>{t(description)}</small></span>{language===value&&<Check size={18}/>}</label>)}</div></fieldset>
 <p className="appearance-notice"><Info size={18}/>{t('Pilihan diterapkan ke seluruh halaman setelah Anda menyimpan perubahan.')}</p>
 {saved.error&&<div role="alert" className="db-alert">{saved.error}</div>}{success&&<div role="status" className="db-alert success">{t('Preferensi berhasil diperbarui.')}</div>}
 <div className="appearance-actions"><button className="db-btn secondary" type="button" disabled={saved.saving} onClick={()=>{setLanguage(saved.language);setTheme(saved.theme);setSuccess(false)}}><Undo2 size={16}/>{t('Batal')}</button><button className="db-btn" disabled={saved.saving}><Check size={17}/>{t(saved.saving?'Menyimpan…':'Simpan Perubahan')}</button></div>
 </form>
}
