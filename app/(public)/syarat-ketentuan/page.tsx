import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Information} from '@/components/public/Information';
export const metadata:Metadata={title:'Syarat & Ketentuan',description:'Syarat & Ketentuan — Gerbang Properti Papua Selatan.',alternates:{canonical:'/syarat-ketentuan'}};
export default function Page(){return <Information page="syarat-ketentuan"/>;}
