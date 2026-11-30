import {z} from 'zod';
import {ApiError,hash,uid,type Backend,type Context} from './backend';
import type {Database} from './db';
import {ARTICLE_CATEGORIES,articleSchema,type Article} from './article-model';

const columns=`id,slug,category,status,cover_image AS "coverImage",cover_alt AS "coverAlt",content,sources,published_at AS "publishedAt",updated_at AS "updatedAt"`;
function project(row:any):Article{return {...row,publishedAt:row.publishedAt?new Date(row.publishedAt).toISOString():null,updatedAt:new Date(row.updatedAt).toISOString()}}
export async function adminArticles(app:Backend,context:Context):Promise<{items:Article[]}>{
 await app.require(context,['admin','super_admin']);
 return {items:(await app.db.query(`SELECT ${columns} FROM articles ORDER BY updated_at DESC,id`)).rows.map(project)};
}
const publicPredicate="status='published' AND published_at IS NOT NULL AND published_at<=now()";
export type ArticleFilters={q?:string;category?:string;page?:string|number;limit?:string|number};
const filterSchema=z.object({q:z.string().trim().max(200).optional(),category:z.enum(ARTICLE_CATEGORIES).optional(),page:z.coerce.number().int().min(1).max(100000).default(1),limit:z.coerce.number().int().min(1).max(100).default(12)});
export async function listArticles(app:Backend,filters:ArticleFilters={}){
 const f=filterSchema.parse(filters);const params:unknown[]=[];const conditions=[publicPredicate];
 if(f.category){params.push(f.category);conditions.push(`category=$${params.length}`)}
 if(f.q){params.push(f.q);conditions.push(`EXISTS(SELECT 1 FROM jsonb_each(content) AS locale WHERE strpos(lower(concat_ws(' ',locale.value->>'title',locale.value->>'excerpt',locale.value->>'body')),lower($${params.length}))>0)`)}
 const where=conditions.join(' AND ');
 const total=Number((await app.db.query(`SELECT count(*) AS total FROM articles WHERE ${where}`,params)).rows[0].total);
 const items=(await app.db.query(`SELECT ${columns} FROM articles WHERE ${where} ORDER BY published_at DESC,id LIMIT $${params.length+1} OFFSET $${params.length+2}`,[...params,f.limit,(f.page-1)*f.limit])).rows.map(project);
 return {items,total,page:f.page,pages:Math.ceil(total/f.limit)};
}
export async function getArticle(app:Backend,slug:string):Promise<Article|null>{
 const row=(await app.db.query(`SELECT ${columns} FROM articles WHERE slug=$1 AND ${publicPredicate}`,[slug])).rows[0];
 return row?project(row):null;
}
async function requireArticleActor(tx:Database,c:Context,actorId:string){
 // Lock the user before its session, matching credential-revocation lock order.
 // These locks remain held through the article write and its audit commit.
 const user=(await tx.query('SELECT id,role,suspended FROM users WHERE id=$1 FOR UPDATE',[actorId])).rows[0];
 const session=c.token&&(await tx.query('SELECT id FROM sessions WHERE token_hash=$1 AND user_id=$2 AND expires_at>clock_timestamp() FOR UPDATE',[hash(c.token),actorId])).rows[0];
 if(!user||user.suspended||!session)throw new ApiError('Silakan masuk terlebih dahulu',401);
 if(!['admin','super_admin'].includes(user.role))throw new ApiError('Akses ditolak',403);
}
export async function articleActions(app:Backend,action:string,p:unknown,c:Context){
 const actor=await app.require(c,['admin','super_admin']);
 if(action==='archiveArticle'){
  const {id}=z.object({id:z.string().min(1).max(100)}).parse(p);
  await app.db.transaction(async tx=>{
   await requireArticleActor(tx,c,actor.id);
   const updated=await tx.query("UPDATE articles SET status='archived',updated_at=clock_timestamp() WHERE id=$1 RETURNING id",[id]);
   if(!updated.rows.length)throw new ApiError('Artikel tidak ditemukan',404);
   await app.audit(actor.id,action,id,{},tx);
  });return {ok:true,id};
 }
 if(action!=='saveArticle')throw new ApiError('Tindakan tidak diizinkan',400);
 const v=articleSchema.parse(p);const id=v.id||uid();
 await app.db.transaction(async tx=>{
  await requireArticleActor(tx,c,actor.id);
  const values=[id,v.slug,v.category,v.status,v.coverImage,v.coverAlt,JSON.stringify(v.content),JSON.stringify(v.sources)];
  if(v.id){
   const updated=await tx.query(`UPDATE articles SET slug=$2,category=$3,status=$4,cover_image=$5,cover_alt=$6,content=$7,sources=$8,published_at=CASE WHEN $4='published' THEN COALESCE(published_at,clock_timestamp()) ELSE published_at END,updated_at=clock_timestamp() WHERE id=$1 RETURNING id`,values);
   if(!updated.rows.length)throw new ApiError('Artikel tidak ditemukan',404);
  }else await tx.query(`INSERT INTO articles(id,slug,category,status,cover_image,cover_alt,content,sources,published_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $4='published' THEN clock_timestamp() ELSE NULL END)`,values);
  await app.audit(actor.id,action,id,{},tx);
 }).catch((error:unknown)=>{
  if(error&&typeof error==='object'&&'code' in error&&error.code==='23505'&&'constraint' in error&&error.constraint==='articles_slug_key')throw new ApiError('Slug artikel sudah digunakan',409);
  throw error;
 });
 return {ok:true,id};
}
