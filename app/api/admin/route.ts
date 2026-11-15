import {backend,context,guard,json} from '@/lib/http';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return guard(async()=>json(await (await backend()).admin(context(request))),request)}
