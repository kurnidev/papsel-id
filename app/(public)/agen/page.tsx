import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Agents} from '@/components/public/Information';
export const metadata:Metadata={title:'Agen Terverifikasi',description:'Profil publik agen dengan identitas yang telah ditinjau.',alternates:{canonical:'/agen'}};
export default function Page(){return <Agents/>;}
