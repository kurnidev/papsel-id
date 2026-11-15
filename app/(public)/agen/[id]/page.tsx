import {Agents} from '@/components/public/Information';
export const metadata={title:'Profil Agen',description:'Informasi publik agen PAPSEL.ID.'};
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <Agents id={id}/>;}
