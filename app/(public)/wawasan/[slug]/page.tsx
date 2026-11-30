import type {Metadata} from 'next';
import {cache} from 'react';
import {notFound} from 'next/navigation';
import {backend} from '@/lib/http';
import {getArticle,listArticles} from '@/lib/articles';
import {ArticleDetail} from '@/components/public/Articles';
import {ARTICLE_EXAMPLE} from '@/lib/article-example';
export const dynamic='force-dynamic';
const load=cache(async(slug:string)=>slug==='contoh-panduan'?ARTICLE_EXAMPLE:getArticle(await backend(),slug));
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const article=await load(slug);if(!article)return {title:'Artikel tidak ditemukan',robots:{index:false,follow:false}};return {title:article.content.id.title,description:article.content.id.excerpt,alternates:{canonical:'/wawasan/'+encodeURIComponent(slug)},...(slug==='contoh-panduan'?{robots:{index:false,follow:false}}:{}),openGraph:{type:'article',title:article.content.id.title,description:article.content.id.excerpt,...(article.coverImage?{images:[{url:article.coverImage,alt:article.coverAlt}]}:{})}}}
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const article=await load(slug);if(!article)notFound();const related=slug==='contoh-panduan'?[]:(await listArticles(await backend(),{category:article.category,limit:'4'})).items.filter(item=>item.id!==article.id).slice(0,3);return <ArticleDetail article={article} related={related} example={slug==='contoh-panduan'}/>}
