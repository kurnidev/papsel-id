import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Cara Kerja',description:'Cara Kerja — Gerbang Properti Papua Selatan.',alternates:{canonical:'/cara-kerja'}};
export default function Page(){return <Information page="cara-kerja"/>;}
