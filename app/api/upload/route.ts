import {backend,context,guard,json,originGuard,readLimitedBody} from '@/lib/http';
import {ApiError} from '@/lib/backend';
import {storeUpload} from '@/lib/uploads';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(request:Request){return guard(async()=>{originGuard(request);const app=await backend();await app.require(context(request));if(Number(request.headers.get('content-length')||0)>11*1024*1024)throw new ApiError('Berkas terlalu besar',413);const bytes=await readLimitedBody(request,11*1024*1024);let data:FormData;try{data=await new Response(bytes,{headers:{'content-type':request.headers.get('content-type')||''}}).formData()}catch{throw new ApiError('Form unggahan tidak valid')}const file=data.get('file');if(!(file instanceof File))throw new ApiError('Berkas wajib diisi');return json(await storeUpload(app,context(request),file,String(data.get('kind'))))},request)}
