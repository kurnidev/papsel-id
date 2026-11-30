import idCommon from './locales/id/common.json';
import enCommon from './locales/en/common.json';
import idPublic from './locales/id/public.json';
import enPublic from './locales/en/public.json';
import idDashboard from './locales/id/dashboard.json';
import enDashboard from './locales/en/dashboard.json';
import idErrors from './locales/id/errors.json';
import enErrors from './locales/en/errors.json';
import idLand from './locales/id/land.json';
import enLand from './locales/en/land.json';
import idLandPublic from './locales/id/land-public.json';
import enLandPublic from './locales/en/land-public.json';
import idWorkflows from './locales/id/workflows.json';
import enWorkflows from './locales/en/workflows.json';
import zhCommon from './locales/zh/common.json';
import zhPublic from './locales/zh/public.json';
import zhDashboard from './locales/zh/dashboard.json';
import zhErrors from './locales/zh/errors.json';
import zhLand from './locales/zh/land.json';
import zhLandPublic from './locales/zh/land-public.json';
import zhWorkflows from './locales/zh/workflows.json';
export type Language='id'|'en'|'zh';
export type Theme='light'|'dark'|'system';
export type Preferences={language:Language;theme:Theme};
export type TranslationVariables=Record<string,string|number>;
const dictionaries:Record<Language,Record<string,string>>={id:{...idPublic,...idDashboard,...idLand,...idLandPublic,...idWorkflows,...idErrors,...idCommon},en:{...enPublic,...enDashboard,...enLand,...enLandPublic,...enWorkflows,...enErrors,...enCommon},zh:{...zhPublic,...zhDashboard,...zhLand,...zhLandPublic,...zhWorkflows,...zhErrors,...zhCommon}};
export const missingTranslations=new Set<string>();
export function normalisePreferences(raw:unknown):Preferences{const v=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};return {language:v.language==='en'||v.language==='zh'?v.language:'id',theme:v.theme==='dark'||v.theme==='system'?v.theme:'light'}}
export function resolveTheme(theme:Theme,systemDark:boolean):'light'|'dark'{return theme==='system'?(systemDark?'dark':'light'):theme}
export function getLanguage():Language{return typeof document!=='undefined'?normalisePreferences({language:document.documentElement.lang}).language:'id'}
export function translate(message:string,language:Language,vars?:TranslationVariables):string{const dictionary=dictionaries[language]||dictionaries.id;if(language!=='id'&&!Object.hasOwn(dictionary,message))missingTranslations.add(message);const value=Object.hasOwn(dictionary,message)?dictionary[message]:Object.hasOwn(dictionaries.id,message)?dictionaries.id[message]:message;return value.replace(/\{([^{}]+)\}/g,(token,key)=>vars&&Object.hasOwn(vars,key)?String(vars[key]):token)}
export function t(message:string,vars?:TranslationVariables,language:Language=getLanguage()){return translate(message,language,vars)}
export function localeFor(language:Language){return language==='en'?'en-GB':language==='zh'?'zh-CN':'id-ID'}
export function formatNumber(value:number,language:Language=getLanguage(),options?:Intl.NumberFormatOptions){return new Intl.NumberFormat(localeFor(language),options).format(value)}
export function formatCurrency(value:number,language:Language=getLanguage()){return formatNumber(value,language,{style:'currency',currency:'IDR',maximumFractionDigits:0})}
export function formatDate(value:string|number|Date,language:Language=getLanguage(),options?:Intl.DateTimeFormatOptions){const date=new Date(value);return Number.isNaN(date.getTime())?'—':new Intl.DateTimeFormat(localeFor(language),{...options,timeZone:'Asia/Jayapura'}).format(date)}
/** Fixed allowlist only; old standalone language/theme keys are deliberately ignored. */
export const preferenceInitScript=`(()=>{try{let p={};try{p=JSON.parse(localStorage.getItem('papsel.visitor.preferences')||'{}')}catch{}let c=document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith('papsel.display='));if(c){try{p=JSON.parse(decodeURIComponent(c.slice(15)))}catch{}}if(!p||typeof p!=='object'||Array.isArray(p))p={};let l=['id','en','zh'].includes(p.language)?p.language:'id',t=['light','dark','system'].includes(p.theme)?p.theme:'light',r=t==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;document.documentElement.lang=l;document.documentElement.dataset.theme=r;document.documentElement.dataset.themePreference=t;document.documentElement.style.colorScheme=r}catch{}})();`;
