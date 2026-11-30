import type {Metadata} from 'next';
import Comparison from '@/components/public/Comparison';
export const metadata:Metadata={title:'Bandingkan Properti',description:'Bandingkan hingga tiga iklan properti publik dengan satuan harga yang jelas.',alternates:{canonical:'/bandingkan'}};
export default function Page(){return <Comparison/>;}
