import {backend,context,guard,query} from '@/lib/http';
import {buildReport} from '@/lib/reports';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return guard(async()=>{const report=await buildReport(await backend(),context(request),query(request));return new Response(report.bytes as BodyInit,{headers:{'content-type':report.mime,'content-disposition':`attachment; filename="${report.name}"`,'cache-control':'no-store','x-content-type-options':'nosniff'}})},request)}
