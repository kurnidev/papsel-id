import {backend,guard,json,query} from '@/lib/http';
import {listArticles} from '@/lib/articles';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return guard(async()=>json(await listArticles(await backend(),query(request))),request)}
