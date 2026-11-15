import type {MetadataRoute} from 'next';
export default function robots():MetadataRoute.Robots{const base=process.env.NEXT_PUBLIC_SITE_URL;return {rules:{userAgent:'*',allow:'/',disallow:['/dashboard','/admin','/api/','/masuk','/daftar','/lupa-password','/reset-password']},...(base?{sitemap:base+'/sitemap.xml'}:{})};}
