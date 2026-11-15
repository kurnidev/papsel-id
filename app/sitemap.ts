import type {MetadataRoute} from 'next';
import {backend} from '@/lib/http';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{const base=process.env.NEXT_PUBLIC_SITE_URL;if(!base)return [];const app=await backend();const result=await app.db.query("SELECT slug,published_at FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.status='published' AND p.deleted_at IS NULL AND NOT p.demo AND NOT u.suspended ORDER BY p.published_at DESC");return [...['','/properti','/peta','/tentang','/cara-kerja','/kontak','/faq','/syarat-ketentuan','/kebijakan-privasi','/disclaimer','/agen'].map(p=>({url:base+p})),...result.rows.map(p=>({url:base+'/properti/'+encodeURIComponent(p.slug),...(p.published_at?{lastModified:new Date(p.published_at)}:{})}))];}

