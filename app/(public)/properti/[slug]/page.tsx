import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {cookies} from 'next/headers';
import {cache} from 'react';
import {backend,COOKIE} from '@/lib/http';
import {propertyRows,staff,publicListingPredicate} from '@/lib/listings';
import Detail from '@/components/public/Detail';
import type {Property} from '@/lib/types';
export const dynamic='force-dynamic';
const load=cache(async(slug:string)=>{const app=await backend();const jar=await cookies();const user=await app.user(jar.get(COOKIE)?.value);return (await propertyRows(app,`p.slug=$1 AND ((${publicListingPredicate}) OR p.owner_id=$2 OR $3)`,[slug,user?.id||'',staff.includes(user?.role||'')],'',{userId:user?.id,role:user?.role}))[0];});
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const p=await load(slug);if(!p)return {title:'Properti tidak ditemukan',robots:{index:false,follow:false}};return {title:p.title,description:p.description.slice(0,160),alternates:{canonical:'/properti/'+encodeURIComponent(slug)},...(p.status!=='published'||p.demo?{robots:{index:false,follow:false}}:{}),openGraph:{title:p.title,description:p.description.slice(0,160),images:p.images.map(i=>({url:i.url,alt:i.alt}))}};}
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const p=await load(slug);if(!p)notFound();const structured={"@context":"https://schema.org","@type":"RealEstateListing",name:p.title,description:p.description,image:p.images.map(i=>i.url),datePosted:p.publishedAt,...(!p.demo&&(p.transactionType||'sale')==='sale'&&(p.priceUnit||'total')==='total'?{offers:{"@type":"Offer",price:p.price,priceCurrency:'IDR'}}:{}),...(p.demo?{disambiguatingDescription:'Iklan demo; foto bersifat ilustratif, bukan penawaran transaksi.'}:{})};return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,'\\u003c')}}/><Detail slug={slug} initialProperty={p as Property}/></>;}
