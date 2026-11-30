import type {Metadata} from 'next';
import {backend} from '@/lib/http';
import {listArticles} from '@/lib/articles';
import {ArticlesIndex} from '@/components/public/Articles';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Wawasan — Informasi & Panduan Properti',description:'Pengumuman, panduan pertanahan, dan tips properti dari PAPSEL.ID.',alternates:{canonical:'/wawasan'}};
export default async function Page(){const result=await listArticles(await backend(),{limit:'12'});return <ArticlesIndex items={result.items} total={result.total} pages={result.pages}/>}
