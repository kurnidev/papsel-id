import {backend,guard,json} from '@/lib/http';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return guard(async()=>json(await (await backend()).agents((await params).id)),request)}
