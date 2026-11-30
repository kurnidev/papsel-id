import {backend,guard,json} from '@/lib/http';
import {ApiError} from '@/lib/backend';
import {getArticle} from '@/lib/articles';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){return guard(async()=>{const {slug}=await params;const article=await getArticle(await backend(),slug);if(!article)throw new ApiError('Artikel tidak ditemukan',404);return json({article})},request)}
