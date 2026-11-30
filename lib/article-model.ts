import {z} from 'zod';

export const ARTICLE_CATEGORIES=['announcement','land-guide','property-tips'] as const;
const contentSchema=z.object({title:z.string().trim().min(1).max(180),excerpt:z.string().trim().min(1).max(400),body:z.string().trim().min(1).max(16000)});
const sourceUrl=z.string().max(2048).refine(value=>{
 if(!/^https:\/\//i.test(value)||/[\\\s\u0000-\u001f\u007f]/.test(value))return false;
 try{const url=new URL(value);return url.protocol==='https:'&&!!url.hostname&&!url.username&&!url.password}catch{return false}
},'Format tidak valid');
const cover=z.string().max(500).refine(value=>value===''||/^\/(?:images|uploads)\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(value),'Format tidak valid');
export type ArticleContent=z.infer<typeof contentSchema>;
export const articleSchema=z.object({
 id:z.string().min(1).max(100).optional(),
 slug:z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).refine(value=>value!=='contoh-panduan','Format tidak valid'),
 category:z.enum(ARTICLE_CATEGORIES),
 status:z.enum(['draft','published','archived']),
 coverImage:cover,coverAlt:z.string().trim().max(300),
 content:z.object({id:contentSchema,en:contentSchema.optional(),zh:contentSchema.optional()}),
 sources:z.array(z.object({label:z.string().trim().min(1).max(180),url:sourceUrl})).max(10)
});
export type Article=Omit<z.infer<typeof articleSchema>,'id'>&{id:string;publishedAt:string|null;updatedAt:string};
