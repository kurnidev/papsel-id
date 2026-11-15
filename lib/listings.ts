import {z} from 'zod';
import {ApiError,uid,type Backend,type Context} from './backend';
export const staff=['super_admin','admin','moderator'];
export const listingSchema=z.object({title:z.string().trim().min(8).max(180),category:z.enum(['Tanah','Rumah','Ruko','Bangunan','Kebun','Sawah']),locationId:z.string().min(1),address:z.string().min(3).max(1000),landArea:z.coerce.number().positive().max(1e12),buildingArea:z.coerce.number().nonnegative().max(1e12).nullable().optional(),price:z.coerce.number().nonnegative().max(1e15),negotiable:z.boolean().default(false),description:z.string().min(20).max(20000),certificate:z.string().min(1).max(100),roadAccess:z.string().max(300).default(''),facilities:z.array(z.string().max(100)).max(50).default([]),details:z.record(z.string(),z.union([z.string().max(500),z.number().finite(),z.boolean(),z.null()])).default({}),latitude:z.coerce.number().min(-90).max(90).nullable().optional(),longitude:z.coerce.number().min(-180).max(180).nullable().optional(),imageIds:z.array(z.string()).max(12).default([]),documentIds:z.array(z.string()).max(10).default([]),submit:z.boolean().default(false),acceptDisclaimer:z.literal(true)});
const iso=(d:any)=>d?new Date(d).toISOString():null;
export async function propertyRows(app:Backend,where:string,params:any[]=[],suffix=''){
 const r=await app.db.query(`SELECT p.*,u.name AS owner_name,EXISTS(SELECT 1 FROM agents ag WHERE ag.user_id=u.id AND ag.status='verified') AS verified,l.name AS loc_name,l.type AS loc_type,lp.name AS parent_name,lp.type AS parent_type,lg.name AS grand_name,(SELECT count(*)::int FROM favorites f WHERE f.property_id=p.id) AS favorite_count,(SELECT count(*)::int FROM analytics_events ev WHERE ev.property_id=p.id AND ev.event='view') AS view_count,(SELECT count(*)::int FROM inquiries i WHERE i.property_id=p.id) AS inquiry_count FROM properties p JOIN users u ON u.id=p.owner_id JOIN locations l ON l.id=p.location_id LEFT JOIN locations lp ON lp.id=l.parent_id LEFT JOIN locations lg ON lg.id=lp.parent_id WHERE p.deleted_at IS NULL AND (${where}) ${suffix}`,params);
 const ids=r.rows.map((p:any)=>p.id);const images=ids.length?(await app.db.query('SELECT * FROM property_images WHERE property_id=ANY($1::text[]) ORDER BY position',[ids])).rows:[];
 return r.rows.map((p:any)=>({id:p.id,slug:p.slug,title:p.title,category:p.category,price:Number(p.price),negotiable:p.negotiable,landArea:Number(p.land_area),buildingArea:p.building_area===null?null:Number(p.building_area),locationId:p.location_id,regency:p.loc_type==='regency'?p.loc_name:p.parent_type==='regency'?p.parent_name:p.grand_name||'',district:p.loc_type==='district'?p.loc_name:p.parent_type==='district'?p.parent_name:'',village:p.loc_type==='village'?p.loc_name:'',address:p.address,description:p.description,certificate:p.certificate,roadAccess:p.road_access,facilities:p.facilities,details:p.details,latitude:p.latitude,longitude:p.longitude,status:p.status,featured:p.featured,demo:p.demo,images:images.filter((i:any)=>i.property_id===p.id).map((i:any)=>({id:i.upload_id||i.id,url:i.url,alt:i.alt})),advertiser:{id:p.owner_id,name:p.owner_name,verified:p.verified},views:p.view_count,favorites:p.favorite_count,inquiryCount:p.inquiry_count,createdAt:iso(p.created_at),publishedAt:iso(p.published_at)}));
}
export async function searchProperties(app:Backend,filters:Record<string,string>={}){
 const args:any[]=[];let where="p.status='published' AND (NOT u.suspended OR p.demo)";const add=(sql:string,v:any)=>{args.push(v);where+=` AND ${sql.replace('?',`$${args.length}`)}`};
 for(const field of ['page','limit'])if(filters[field]&&(!/^\d+$/.test(filters[field])||Number(filters[field])<1))throw new ApiError('Pagination tidak valid');
 if(filters.sort&&!['newest','price_asc','price_desc','area_desc','views_desc'].includes(filters.sort))throw new ApiError('Urutan tidak valid');
 if(filters.q)add("(p.title || ' ' || p.description || ' ' || p.address) ILIKE ?",'%'+filters.q.slice(0,200)+'%');
 if(filters.category)add('p.category=?',filters.category);
 for(const key of ['regency','district','village'])if(filters[key]){const n=args.length+1;add(`((l.type='${key}' AND (l.id=$${n} OR l.name=$${n})) OR (lp.type='${key}' AND (lp.id=$${n} OR lp.name=$${n})) OR (lg.type='${key}' AND (lg.id=$${n} OR lg.name=$${n})))`,filters[key])}
 for(const [key,column,op]of [['minPrice','price','>='],['maxPrice','price','<='],['minArea','land_area','>='],['maxArea','land_area','<=']])if(filters[key]){const v=Number(filters[key]);if(!Number.isFinite(v)||v<0)throw new ApiError('Filter angka tidak valid');add(`p.${column}${op}?`,v)}
 if(filters.certificate)add('p.certificate=?',filters.certificate);
 const sort:Record<string,string>={newest:'p.created_at DESC',price_asc:'p.price ASC',price_desc:'p.price DESC',area_desc:'p.land_area DESC',views_desc:'view_count DESC'};
 const page=Math.max(1,Math.min(Number(filters.page)||1,10000)),limit=Math.max(1,Math.min(Number(filters.limit)||12,100));
 const count=(await app.db.query(`SELECT count(*)::int AS total FROM properties p JOIN users u ON u.id=p.owner_id JOIN locations l ON l.id=p.location_id LEFT JOIN locations lp ON lp.id=l.parent_id LEFT JOIN locations lg ON lg.id=lp.parent_id WHERE p.deleted_at IS NULL AND (${where})`,args)).rows[0].total;
 const items=await propertyRows(app,where,[...args,limit,(page-1)*limit],`ORDER BY ${sort[filters.sort]||sort.newest},p.id LIMIT $${args.length+1} OFFSET $${args.length+2}`);return {items,total:count,page,pages:Math.ceil(count/limit)};
}
export async function listingActions(app:Backend,action:string,p:any,c:Context){
 const u=await app.require(c,action==='moderateListing'?staff:undefined);
 let existing:any;if(p.id){existing=(await app.db.query('SELECT * FROM properties WHERE id=$1 AND deleted_at IS NULL',[p.id])).rows[0];if(!existing)throw new ApiError('Iklan tidak ditemukan',404);if(action!=='moderateListing'&&existing.owner_id!==u.id)throw new ApiError('Hanya pemilik dapat mengubah iklan',403)}
 if(action==='saveListing'){
  const v=listingSchema.parse(p);if(!(await app.db.query('SELECT id FROM locations WHERE id=$1',[v.locationId])).rows.length)throw new ApiError('Lokasi tidak ditemukan');
  const ids=[...v.imageIds,...v.documentIds];if(ids.length){const uploads=(await app.db.query('SELECT id,kind FROM uploads WHERE owner_id=$1 AND id=ANY($2::text[])',[u.id,ids])).rows;if(uploads.length!==new Set(ids).size||v.imageIds.some(id=>!uploads.some(x=>x.id===id&&x.kind==='image'))||v.documentIds.some(id=>!uploads.some(x=>x.id===id&&x.kind==='document')))throw new ApiError('Berkas tidak sah',403)}
  const id=existing?.id||uid(),slug=existing?.slug||v.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+id.slice(0,8),status=v.submit||existing?.status==='published'?'pending_review':'draft';
  await app.db.transaction(async tx=>{
   const values=[id,u.id,slug,v.title,v.category,v.locationId,v.address,v.landArea,v.buildingArea??null,v.price,v.negotiable,v.description,v.certificate,v.roadAccess,JSON.stringify(v.facilities),JSON.stringify(v.details),v.latitude??null,v.longitude??null,status];
   await tx.query(`INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,building_area,price,negotiable,description,certificate,road_access,facilities,details,latitude,longitude,status) VALUES(${values.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,category=EXCLUDED.category,location_id=EXCLUDED.location_id,address=EXCLUDED.address,land_area=EXCLUDED.land_area,building_area=EXCLUDED.building_area,price=EXCLUDED.price,negotiable=EXCLUDED.negotiable,description=EXCLUDED.description,certificate=EXCLUDED.certificate,road_access=EXCLUDED.road_access,facilities=EXCLUDED.facilities,details=EXCLUDED.details,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,status=EXCLUDED.status,updated_at=now()`,values);
   await tx.query('DELETE FROM property_images WHERE property_id=$1',[id]);for(let i=0;i<v.imageIds.length;i++)await tx.query('INSERT INTO property_images(id,property_id,upload_id,url,alt,position) SELECT $1,$2,id,path,$3,$4 FROM uploads WHERE id=$5',[uid(),id,v.title,i,v.imageIds[i]]);
   await tx.query('DELETE FROM property_documents WHERE property_id=$1',[id]);for(const doc of v.documentIds)await tx.query('INSERT INTO property_documents VALUES($1,$2)',[id,doc]);
   if(status==='pending_review'){await tx.query("INSERT INTO moderation_logs(id,property_id,actor_id,from_status,to_status) VALUES($1,$2,$3,$4,'submitted'),($5,$2,$3,'submitted','pending_review')",[uid(),id,u.id,existing?.status||'draft',uid()]);await app.notify(u.id,'Iklan diajukan','Iklan Anda menunggu peninjauan administrator.',tx)}
   await app.audit(u.id,'saveListing',id,{},tx);
  });return {ok:true,property:(await propertyRows(app,'p.id=$1',[id]))[0]};
 }
 if(!existing)throw new ApiError('ID iklan wajib diisi');
 if(action==='moderateListing'){
  const v=z.object({decision:z.enum(['approve','publish','reject','revision','deactivate','delete']),reason:z.string().max(2000)}).parse(p);
  if(v.decision==='publish'&&existing.status!=='approved')throw new ApiError('Iklan harus disetujui sebelum publikasi');
  if(v.decision==='approve'&&!['pending_review','submitted'].includes(existing.status))throw new ApiError('Iklan tidak menunggu review');
  if(['reject','revision'].includes(v.decision)&&!v.reason.trim())throw new ApiError('Alasan wajib diisi');
  const map:Record<string,string>={approve:'approved',publish:'published',reject:'rejected',revision:'revision_required',deactivate:'inactive',delete:'inactive'};
  await app.db.transaction(async tx=>{await tx.query("UPDATE properties SET status=$2,updated_at=now(),published_at=CASE WHEN $2='published' THEN now() ELSE published_at END,deleted_at=CASE WHEN $3 THEN now() ELSE deleted_at END WHERE id=$1",[existing.id,map[v.decision],v.decision==='delete']);await tx.query('INSERT INTO moderation_logs(id,property_id,actor_id,from_status,to_status,reason) VALUES($1,$2,$3,$4,$5,$6)',[uid(),existing.id,u.id,existing.status,map[v.decision],v.reason]);await app.notify(existing.owner_id,'Status iklan diperbarui',`${map[v.decision]}: ${v.reason}`,tx);await app.audit(u.id,'moderateListing',existing.id,v,tx)});return {ok:true};
 }
 const op=z.enum(['deactivate','activate','duplicate','delete','sold','submit']).parse(p.operation);
 if(op==='duplicate'){
  const original=(await propertyRows(app,'p.id=$1',[existing.id]))[0];const imageIds=(await app.db.query('SELECT upload_id FROM property_images WHERE property_id=$1 AND upload_id IS NOT NULL ORDER BY position',[existing.id])).rows.map(x=>x.upload_id);
  return listingActions(app,'saveListing',{...original,id:undefined,title:original.title+' (Salinan)',imageIds,documentIds:[],submit:false,acceptDisclaimer:true},c);
 }
 const status=op==='sold'?'sold':op==='activate'||op==='submit'?'pending_review':'inactive';
 await app.db.transaction(async tx=>{await tx.query('UPDATE properties SET status=$2,deleted_at=CASE WHEN $3 THEN now() ELSE deleted_at END,updated_at=now() WHERE id=$1',[existing.id,status,op==='delete']);await tx.query('INSERT INTO moderation_logs(id,property_id,actor_id,from_status,to_status,reason) VALUES($1,$2,$3,$4,$5,$6)',[uid(),existing.id,u.id,existing.status,status,op]);await app.audit(u.id,'listingAction',existing.id,{operation:op},tx)});return {ok:true};
}
