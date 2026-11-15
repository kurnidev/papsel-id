import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Explore} from '@/components/public/Discovery';
import {PublicLoading} from '@/components/public/UI';
export const metadata:Metadata={title:'Peta Properti',description:'Jelajahi lokasi properti Papua Selatan melalui peta.',alternates:{canonical:'/peta'}};
export default function Page(){return <Suspense fallback={<PublicLoading message="Memuat peta…"/>}><Explore map/></Suspense>;}
