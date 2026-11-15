import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Home} from '@/components/public/Discovery';
export const metadata:Metadata={title:'Beranda',description:'Temukan properti di Papua Selatan.',alternates:{canonical:'/'}};
export default function Page(){return <Home/>;}
