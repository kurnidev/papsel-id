'use client';
import {useI18n} from '@/components/shared/Preferences';
import React, {type ReactNode} from 'react';
import Link from 'next/link';
import {Icon} from './UI';

/** Public CMS schema: homepage {heroTitle,heroSubtitle,heroImage,heroImageAlt,
 * ctaLabel,ctaHref}; banners [{title,description,image,alt,href,label,enabled}].
 * Unknown keys are ignored. CMS values are text, never HTML, CSS or scripts.
 * Only public/internal destinations and local raster media are supported.
 * Parsing is deterministic in SSR and hydration; no window or database access.
 */
type Settings=Record<string,unknown>|null|undefined;
function parse(value:unknown):unknown{if(typeof value!=='string'||value.length>20000)return null;try{return JSON.parse(value);}catch{return null;}}
function record(value:unknown):Record<string,unknown>{return value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};}
function text(value:unknown,max=500){return typeof value==='string'&&value.trim()&&value.length<=max?value.trim():'';}
export function cmsHref(value:unknown):string|undefined{
 const href=text(value,1000);
 if(typeof value!=='string'||/[\u0000-\u001f\u007f]/.test(value))return;
 if(!href.startsWith('/')||href.startsWith('//')||/[\\\u0000-\u0020\u007f]/.test(href))return;
 try{const url=new URL(href,'https://papsel.invalid');if(url.origin!=='https://papsel.invalid')return;
  if(/^\/(?:properti(?:\/[a-zA-Z0-9_-]+)?|wawasan(?:\/[a-zA-Z0-9_-]+)?|peta|tentang|cara-kerja|kontak|faq|syarat-ketentuan|kebijakan-privasi|disclaimer|agen(?:\/[a-zA-Z0-9_-]+)?|daftar|masuk|dashboard\/pasang-iklan)?$/.test(url.pathname))return href;
 }catch{return;}
}
export function cmsImage(value:unknown):string|undefined{const image=text(value,500);return /^\/(?:images|uploads)\/[a-zA-Z0-9/_-]+\.(?:jpe?g|png|webp|avif)$/i.test(image)?image:undefined;}
export function homepageContent(settings:Settings){const home=record(parse(settings?.homepage));return {
 heroTitle:text(home.heroTitle,180),heroSubtitle:text(home.heroSubtitle,600),
 heroImage:cmsImage(home.heroImage)||'/images/hero-papua-sunset.png',
 heroImageAlt:text(home.heroImageAlt,200)||'Foto ilustrasi lanskap; bukan dokumentasi lokasi atau properti Papua Selatan',
 ctaLabel:text(home.ctaLabel,80)||'Jelajahi Properti',ctaHref:cmsHref(home.ctaHref)||'/properti'
};}
export function CmsHero({settings,children}:{settings?:Settings;children?:ReactNode}){const {t,language,formatNumber,formatCurrency,formatDate}=useI18n();
 const home=homepageContent(settings);const authored=record(parse(settings?.homepage));
 return <section className="hero"><img className="hero-photo" src={home.heroImage} alt={text(authored.heroImageAlt,200)?home.heroImageAlt:t("Foto ilustrasi lanskap; bukan dokumentasi lokasi atau properti Papua Selatan")} fetchPriority="high"/><div className="hero-shade"/><div className="container hero-content"><div className="hero-kicker"><span/>{t("SELAMAT DATANG DI PAPSEL.ID")}</div><h1>{home.heroTitle||<>{t("Temukan Properti Terbaik")}{' '}<br/>{t("di")}{' '}<span>{t("Papua Selatan.")}</span></>}</h1><p>{home.heroSubtitle||<>{t("Jelajahi tanah, rumah, ruko, kebun, dan berbagai peluang properti")}<br className="desktop-only"/>  {t("di Papua Selatan melalui PAPSEL.ID.")}</>}</p><div className="hero-links"><Link href={home.ctaHref} className="button">{text(authored.ctaLabel,80)?home.ctaLabel:t("Jelajahi Properti")} <Icon name="arrow"/></Link><Link href="/cara-kerja" className="hero-secondary">{t("Kenali PAPSEL.ID")} <span>↗</span></Link></div>{children}<div className="hero-note"><Icon name="shield" size={17}/>  {t("Temukan informasi. Kenali lokasinya. Periksa sebelum bertransaksi.")}</div><p className="hero-legal" style={{fontSize:13,lineHeight:1.6,maxWidth:760}}>{t("PAPSEL.ID adalah platform informasi iklan, bukan pemilik properti atau perantara transaksi. Verifikasi identitas bukan jaminan legalitas properti.")}</p><small>{t("Foto ilustrasi · bukan dokumentasi lokasi atau penawaran properti nyata.")}</small></div></section>;
}
export function CmsBanners({settings}:{settings?:Settings}){const {t,language,formatNumber,formatCurrency,formatDate}=useI18n();
 const parsed=parse(settings?.banners);if(!Array.isArray(parsed))return null;
 const banners=parsed.slice(0,12).map(record).filter(b=>b.enabled!==false&&text(b.title,180));
 if(!banners.length)return null;
 return <section className="container section cms-banners" aria-label={t("Pengumuman PAPSEL.ID")}>{banners.map((banner,i)=>{
  const href=cmsHref(banner.href),image=cmsImage(banner.image);
  return <article className="publish-banner" key={i}>{image&&<img src={image} alt={text(banner.alt,200)||t("Ilustrasi pengumuman PAPSEL.ID")} loading="lazy" style={{width:160,maxWidth:'100%',height:'auto',borderRadius:8}}/>}<div><h2>{text(banner.title,180)}</h2>{text(banner.description,1500)&&<p>{text(banner.description,1500)}</p>}</div>{href&&<Link className="button" href={href}>{text(banner.label,80)||t("Selengkapnya")}</Link>}</article>;
 })}</section>;
}
