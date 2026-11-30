import {backend,context,guard,json} from '@/lib/http';
import {adminArticles} from '@/lib/articles';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return guard(async()=>json(await adminArticles(await backend(),context(request))),request)}
