import {backend,context,guard,json} from '@/lib/http';
import {locations,settings} from '@/lib/platform';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){return guard(async()=>{const app=await backend();return json({user:await app.user(context(request).token),categories:(await app.db.query('SELECT name FROM property_categories')).rows.map(r=>r.name),locations:await locations(app),settings:await settings(app,true)})},request)}
