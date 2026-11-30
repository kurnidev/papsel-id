import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import {Dashboard,Explore} from '@/components/dashboard/Dashboard';
import {ListingForm} from '@/components/dashboard/ListingForm';
import {PropertyWorkflows} from '@/components/dashboard/PropertyWorkflows';
export default async function Page({params}:{params:Promise<{section:string}>}){const {section}=await params;if(!['cari-properti','pasang-iklan','iklan','favorit','permintaan','statistik','pengunjung','laporan','agen','bantuan','pengaturan'].includes(section))notFound();return <Suspense fallback={<p>Memuat halaman…</p>}>{section==='cari-properti'?<Explore/>:section==='pasang-iklan'?<ListingForm/>:<Dashboard section={section}/>} {['favorit','permintaan'].includes(section)&&<PropertyWorkflows/>}</Suspense>}
