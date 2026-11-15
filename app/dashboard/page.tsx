import {Dashboard} from '@/components/dashboard/Dashboard';
import {Suspense} from 'react';
export default function Page(){return <Suspense fallback={<p>Memuat dashboard…</p>}><Dashboard/></Suspense>}
