import type {MetadataRoute} from 'next';
import {backend} from '@/lib/http';
import {publicListingPredicate} from '@/lib/listings';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{const base=process.env.NEXT_PUBLIC_SITE_URL;if(!base)return [];const app=await backend();const result=await app.db.query(`SELECT p.slug,p.published_at FROM properties p JOIN users u ON u.id=p.owner_id WHERE ${publicListingPredicate} AND NOT p.demo ORDER BY p.published_at DESC`);const articles=await app.db.query("SELECT slug,updated_at FROM articles WHERE status='published' AND published_at IS NOT NULL AND published_at<=now() ORDER BY published_at DESC,id");return [...['','/properti','/peta','/tentang','/cara-kerja','/kontak','/faq','/syarat-ketentuan','/kebijakan-privasi','/disclaimer','/agen','/wawasan'].map(p=>({url:base+p})),...result.rows.map(p=>({url:base+'/properti/'+encodeURIComponent(p.slug),...(p.published_at?{lastModified:new Date(p.published_at)}:{})})),...articles.rows.map(article=>({url:base+'/wawasan/'+encodeURIComponent(article.slug),lastModified:new Date(article.updated_at)}))];}

