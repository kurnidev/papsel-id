import {Admin} from '@/components/dashboard/Admin';
import {notFound} from 'next/navigation';
export default async function Page({params}:{params:Promise<{section:string}>}){const {section}=await params;if(!['users','listings','inquiries','agents','locations','cms','settings','logs'].includes(section))notFound();return <Admin section={section}/>}
