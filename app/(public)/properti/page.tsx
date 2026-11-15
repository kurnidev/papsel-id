import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Explore} from '@/components/public/Discovery';
import {PublicLoading} from '@/components/public/UI';
export const metadata:Metadata={title:'Cari Properti',description:'Jelajahi tanah, rumah, ruko, bangunan, kebun, dan sawah di Papua Selatan.',alternates:{canonical:'/properti'}};
export default function Page(){return <Suspense fallback={<PublicLoading message="Memuat pencarian…"/>}><Explore/></Suspense>;}
