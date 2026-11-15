import type {Metadata} from 'next';
import './globals.css';
import './themes.css';
import './theme-tokens.css';
import {preferenceInitScript} from '@/lib/i18n';
import {PreferencesProvider,SkipLink} from '@/components/shared/Preferences';

export const metadata:Metadata={metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000'),title:{default:'PAPSEL.ID — Gerbang Properti Papua Selatan',template:'%s | PAPSEL.ID'},description:'Jelajahi tanah, rumah, ruko, bangunan, kebun, dan sawah di Papua Selatan. Platform informasi dan iklan properti.',icons:{icon:'/favicon.png',apple:'/favicon.png'},openGraph:{siteName:'PAPSEL.ID',locale:'id_ID',type:'website',title:'PAPSEL.ID — Gerbang Properti Papua Selatan',description:'Temukan informasi properti di Papua Selatan.',images:[{url:'/brand/logo.png',width:1536,height:1024,alt:'PAPSEL.ID'}]}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="id" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:preferenceInitScript}}/></head><body><PreferencesProvider><SkipLink/>{children}</PreferencesProvider></body></html>;}
