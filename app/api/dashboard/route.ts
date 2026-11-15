import {backend,context,guard,json,query} from '@/lib/http';
export const runtime='nodejs';export const dynamic='force-dynamic';
// Notification text is localized per request; refetch with the new Accept-Language after saving a language preference.
export async function GET(request:Request){return guard(async()=>json(await (await backend()).dashboard(context(request),query(request))),request)}
