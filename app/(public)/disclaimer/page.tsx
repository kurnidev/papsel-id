import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Disclaimer',description:'Disclaimer — Gerbang Properti Papua Selatan.',alternates:{canonical:'/disclaimer'}};
export default function Page(){return <Information page="disclaimer"/>;}
