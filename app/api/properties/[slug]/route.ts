import {backend,context,guard,json} from '@/lib/http';
import {ApiError} from '@/lib/backend';
import {propertyRows,staff} from '@/lib/listings';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){return guard(async()=>{const app=await backend();const {slug}=await params;const user=await app.user(context(request).token);const property=(await propertyRows(app,"p.slug=$1 AND (p.status='published' OR p.owner_id=$2 OR $3)",[slug,user?.id||'',staff.includes(user?.role||'')]))[0];if(!property)throw new ApiError('Iklan tidak ditemukan',404);const similar=(await app.properties({category:property.category,limit:'5'})).items.filter(p=>p.id!==property.id).slice(0,4);return json({property,similar})},request)}
