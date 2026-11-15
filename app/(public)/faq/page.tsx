import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Pusat Bantuan & FAQ',description:'Pusat Bantuan & FAQ — Gerbang Properti Papua Selatan.',alternates:{canonical:'/faq'}};
export default function Page(){return <Information page="faq"/>;}
