import type {Metadata} from 'next';
import {Suspense} from 'react';
import {AuthForm} from '@/components/public/Forms';
import {PublicLoading} from '@/components/public/UI';
export const metadata:Metadata={title:'Buat Akun',description:'Buat Akun akun PAPSEL.ID.',alternates:{canonical:'/daftar'},robots:{index:false,follow:false}};
export default function Page(){return <Suspense fallback={<PublicLoading message="Memuat formulir…"/>}><AuthForm mode="register"/></Suspense>;}
