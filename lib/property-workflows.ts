import {z} from 'zod';
import {searchProperties,publicListingPredicate,staff} from './listings';
import {ApiError,uid,type Backend,type Context} from './backend';
import {requireTransactionActor} from './transaction-actor';

const textFilter=z.string().trim().min(1).max(200);
const numericFilter=z.union([z.string().max(40).regex(/^\d+(\.\d+)?$/),z.number().finite().nonnegative().max(1e15)]).refine(value=>Number.isFinite(Number(value))&&Number(value)<=1e15,'Filter angka tidak valid').transform(String);
const filtersSchema=z.object({
 q:textFilter.optional(),category:z.enum(['Tanah','Rumah','Ruko','Bangunan','Kebun','Sawah']).optional(),
 regency:textFilter.optional(),district:textFilter.optional(),village:textFilter.optional(),certificate:textFilter.optional(),
 minPrice:numericFilter.optional(),maxPrice:numericFilter.optional(),minArea:numericFilter.optional(),maxArea:numericFilter.optional(),
 transactionType:z.enum(['sale','rent']).optional(),priceUnit:z.enum(['total','m2','hectare']).optional(),rentalPeriod:z.enum(['month','year','season']).optional(),
 irrigationType:textFilter.optional(),vehicleAccess:textFilter.optional(),waterSource:textFilter.optional(),
}).strict().superRefine((v,c)=>{for(const [min,max] of [['minPrice','maxPrice'],['minArea','maxArea']] as const)if(v[min]!==undefined&&v[max]!==undefined&&Number(v[min])>Number(v[max]))c.addIssue({code:'custom',message:'Rentang filter tidak valid',path:[max]})});
const idSchema=z.string().min(1).max(100);
const iso=(value:any)=>new Date(value).toISOString();

export async function workflowActions(app:Backend,action:string,p:any,c:Context):Promise<any>{
 const user=await app.require(c);
 if(action==='saveSearch'){
  const v=z.object({id:idSchema.optional(),name:z.string().trim().min(1).max(100),filters:filtersSchema,emailNotifications:z.boolean().default(false)}).parse(p);
  if(v.emailNotifications)throw new ApiError('Email notifikasi belum dikonfigurasi');
  // Validate combinations through the public search contract before saving unusable filters.
  await searchProperties(app,{...v.filters,limit:'1'});
  const id=v.id||uid();
  await app.db.transaction(async tx=>{
   if(v.id){const result=await tx.query('UPDATE saved_searches SET name=$3,filters=$4,updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING id',[id,user.id,v.name,JSON.stringify(v.filters)]);if(!result.rows.length)throw new ApiError('Pencarian tidak ditemukan',404)}
   else await tx.query('INSERT INTO saved_searches(id,user_id,name,filters) VALUES($1,$2,$3,$4)',[id,user.id,v.name,JSON.stringify(v.filters)]);
  });return {ok:true,id,emailStatus:'not_configured'};
 }
 if(action==='deleteSavedSearch'){
  const id=idSchema.parse(p.id);const result=await app.db.query('DELETE FROM saved_searches WHERE id=$1 AND user_id=$2 RETURNING id',[id,user.id]);if(!result.rows.length)throw new ApiError('Pencarian tidak ditemukan',404);return {ok:true};
 }
 if(action==='requestSurvey'){
  const v=z.object({propertyId:idSchema,scheduledAt:z.iso.datetime({offset:true}),timeZone:z.literal('Asia/Jayapura'),name:z.string().trim().min(2).max(100),email:z.string().trim().toLowerCase().email().max(254),phone:z.string().trim().regex(/^\+?[0-9 ()-]{6,30}$/),message:z.string().trim().max(2000).default(''),consent:z.literal(true)}).parse(p);
  const when=new Date(v.scheduledAt).getTime(),now=Date.now();if(when<=now||when>now+180*86400000)throw new ApiError('Waktu survei harus di masa depan, maksimal 180 hari');
  const id=uid();
  await app.db.transaction(async tx=>{
   const property=(await tx.query(`SELECT p.id FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.id=$1 AND ${publicListingPredicate}`,[v.propertyId])).rows[0];if(!property)throw new ApiError('Iklan tidak tersedia',404);
   await tx.query("INSERT INTO survey_requests(id,property_id,user_id,name,email,phone,message,scheduled_at,time_zone,consent_at,consent_version) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),'survey-v1')",[id,v.propertyId,user.id,v.name,v.email,v.phone,v.message,new Date(when).toISOString(),v.timeZone]);
   await app.audit(user.id,action,id,{propertyId:v.propertyId},tx);
  });return {ok:true,id};
 }
 if(action==='updateSurvey'){
  if(!staff.includes(user.role))throw new ApiError('Akses ditolak',403);
  const v=z.object({id:idSchema,status:z.enum(['requested','confirmed','completed','cancelled']).optional(),notes:z.string().max(5000).optional(),forward:z.boolean().optional()}).parse(p);
  await app.db.transaction(async tx=>{
   await requireTransactionActor(tx,c,user.id,staff);
   const current=(await tx.query('SELECT s.*,p.owner_id FROM survey_requests s JOIN properties p ON p.id=s.property_id WHERE s.id=$1 FOR UPDATE OF s',[v.id])).rows[0];if(!current)throw new ApiError('Permintaan tidak ditemukan',404);
   const transitions:Record<string,string[]>={requested:['confirmed','cancelled'],confirmed:['completed','cancelled'],completed:[],cancelled:[]};
   if(v.status&&v.status!==current.status&&!transitions[current.status].includes(v.status))throw new ApiError('Status survei tidak valid');
   await tx.query('UPDATE survey_requests SET status=coalesce($2,status),notes=coalesce($3,notes),forwarded_at=CASE WHEN $4 THEN coalesce(forwarded_at,now()) ELSE forwarded_at END,forwarded_to=CASE WHEN $4 THEN $5 ELSE forwarded_to END,updated_at=now() WHERE id=$1',[v.id,v.status??null,v.notes??null,v.forward===true,current.owner_id]);
   await app.audit(user.id,action,v.id,{status:v.status||current.status,forward:v.forward===true},tx);
  });return {ok:true};
 }
 throw new ApiError('Aksi tidak dikenal');
}

export async function workflowData(app:Backend,c:Context){
 const user=await app.require(c);
 const searches=(await app.db.query('SELECT id,name,filters,created_at,updated_at FROM saved_searches WHERE user_id=$1 ORDER BY created_at DESC,id',[user.id])).rows;
 const searchMatches:any[]=[];
 // Reuse the real public search contract; never maintain a second visibility/filter engine.
 for(const search of searches){
  let page=1,pages=1;
  do{
   const result=await searchProperties(app,{...search.filters,limit:'100',page:String(page)});pages=result.pages;
   for(const property of result.items){
    const match=(await app.db.query('INSERT INTO saved_search_matches(id,search_id,property_id) SELECT $1,id,$3 FROM saved_searches WHERE id=$2 AND user_id=$4 ON CONFLICT(search_id,property_id) DO UPDATE SET property_id=EXCLUDED.property_id RETURNING id,created_at',[uid(),search.id,property.id,user.id])).rows[0];
    if(match)searchMatches.push({id:match.id,searchId:search.id,searchName:search.name,propertyId:property.id,propertyTitle:property.title,propertySlug:property.slug,createdAt:iso(match.created_at),channel:'in_app'});
   }
   page++;
  }while(page<=pages);
 }
 searchMatches.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
 const internal=staff.includes(user.role);
 const surveys=(await app.db.query(`SELECT s.*,p.title AS property_title FROM survey_requests s JOIN properties p ON p.id=s.property_id WHERE $2 OR s.user_id=$1 OR (p.owner_id=$1 AND s.forwarded_to=$1 AND s.forwarded_at IS NOT NULL) ORDER BY s.created_at DESC,s.id`,[user.id,internal])).rows;
 const surveyRequests=surveys.map(s=>({id:s.id,propertyId:s.property_id,propertyTitle:s.property_title,status:s.status,scheduledAt:iso(s.scheduled_at),timeZone:s.time_zone,forwarded:!!s.forwarded_at,createdAt:iso(s.created_at),
  ...(internal||s.user_id===user.id?{name:s.name,email:s.email,phone:s.phone,message:s.message,consentAt:iso(s.consent_at)}:{}),...(internal?{notes:s.notes,userId:s.user_id}:{}),
 }));
 return {savedSearches:searches.map(s=>({id:s.id,name:s.name,filters:s.filters,emailStatus:'not_configured' as const,createdAt:iso(s.created_at),updatedAt:iso(s.updated_at)})),searchMatches,surveyRequests};
}
