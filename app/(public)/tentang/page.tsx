import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Tentang PAPSEL.ID',description:'Tentang PAPSEL.ID — Gerbang Properti Papua Selatan.',alternates:{canonical:'/tentang'}};
export default function Page(){return <Information page="tentang"/>;}
