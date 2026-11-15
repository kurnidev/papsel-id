import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Hubungi Kami',description:'Hubungi Kami — Gerbang Properti Papua Selatan.',alternates:{canonical:'/kontak'}};
export default function Page(){return <Information page="kontak"/>;}
