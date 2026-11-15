import {backend,context,guard} from '@/lib/http';
import {readDocument} from '@/lib/uploads';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return guard(async()=>{const file=await readDocument(await backend(),context(request),(await params).id);return new Response(new Uint8Array(file.bytes),{headers:{'content-type':file.mime,'content-disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,'cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; sandbox"}})},request)}
