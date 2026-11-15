import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Kebijakan Privasi',description:'Kebijakan Privasi — Gerbang Properti Papua Selatan.',alternates:{canonical:'/kebijakan-privasi'}};
export default function Page(){return <Information page="kebijakan-privasi"/>;}
