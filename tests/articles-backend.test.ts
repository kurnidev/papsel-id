import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend,ApiError,type Context} from '../lib/backend';
import {handleAction} from '../lib/http';

const input=(slug='panduan-tanah')=>({slug,category:'land-guide',status:'draft',coverImage:'/images/land.jpg',coverAlt:'Tanah di Papua Selatan',content:{id:{title:'Panduan tanah',excerpt:'Informasi tanah untuk pembaca.',body:'Paragraf pertama.\n\n## Pemeriksaan\n\n- Periksa dokumen'}},sources:[{label:'Sumber resmi',url:'https://example.org/panduan'}]});
async function model(){const mod=await import('../lib/article-model').catch(()=>null);assert.ok(mod?.articleSchema,'articleSchema must validate the client-safe article contract');return mod!}
async function articles(){const mod=await import('../lib/articles').catch(()=>null);assert.ok(mod?.articleActions,'articleActions must implement authenticated mutations');return mod!}
async function setup(){
 const db=await createDatabase({memory:true});const app=new Backend(db);const contexts:Record<string,Context>={};
 for(const role of ['admin','super_admin','moderator','user','advertiser','agent']){await db.query('INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$1,$2,$3,$1)',[role,`${role}@example.test`,'not-a-real-password']);contexts[role]={token:await app.session(role)}}
 return {db,app,contexts};
}

test('audit failure rolls back creation, edit and archive in the real database transaction',async()=>{
 const {adminArticles,getArticle}=await articles();const {db,app,contexts:c}=await setup();
 try{
 const saved=await app.action('saveArticle',{...input(),status:'published'},c.admin);const original=await getArticle(app,input().slug);assert.ok(original);
 await db.exec("CREATE FUNCTION fail_article_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action IN ('saveArticle','archiveArticle') THEN RAISE EXCEPTION 'audit unavailable'; END IF; RETURN NEW; END $$; CREATE TRIGGER fail_article_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_article_audit()");
 await assert.rejects(()=>app.action('saveArticle',input('must-not-exist'),c.admin),/audit unavailable/);
 await assert.rejects(()=>app.action('saveArticle',{...input('must-not-update'),id:saved.id,status:'draft'},c.admin),/audit unavailable/);
 await assert.rejects(()=>app.action('archiveArticle',{id:saved.id},c.admin),/audit unavailable/);
 assert.deepEqual(await getArticle(app,input().slug),original);assert.equal((await adminArticles(app,c.admin)).items.length,1);assert.equal((await db.query('SELECT * FROM audit_logs')).rows.length,1);
 }finally{await db.close()}
});

test('real GET routes return published articles, 404 private detail and request-localized administrator guards',async()=>{
 const publicRoute=await import('../app/api/articles/route').catch(()=>null);const detailRoute=await import('../app/api/articles/[slug]/route').catch(()=>null);const adminRoute=await import('../app/api/admin/articles/route').catch(()=>null);
 assert.ok(publicRoute?.GET,'public article GET is required');assert.ok(detailRoute?.GET,'article detail GET is required');assert.ok(adminRoute?.GET,'admin article GET is required');
 const {db,app,contexts:c}=await setup();const root=globalThis as typeof globalThis&{papselDb?:Promise<typeof db>};const prior=root.papselDb;root.papselDb=Promise.resolve(db);
 const request=(path:string,token?:string,language='en')=>new Request(`http://localhost${path}`,{headers:{'accept-language':language,...token?{cookie:`papsel_session=${token}`}:{}}});
 try{
 const published=await app.action('saveArticle',{...input(),status:'published'},c.admin);await app.action('saveArticle',input('private-article'),c.admin);
 const list=await publicRoute.GET(request('/api/articles'));assert.equal(list.status,200);const body=await list.json();assert.equal(body.total,1);assert.equal(body.items[0].id,published.id);assert.equal(typeof body.items[0].publishedAt,'string');assert.equal(list.headers.get('cache-control'),'no-store');
 assert.equal((await publicRoute.GET(request('/api/articles?category=invalid'))).status,400);
 const detail=await detailRoute.GET(request('/api/articles/panduan-tanah'),{params:Promise.resolve({slug:'panduan-tanah'})});assert.equal(detail.status,200);assert.equal((await detail.json()).article.id,published.id);
 for(const slug of ['missing','private-article'])assert.equal((await detailRoute.GET(request(`/api/articles/${slug}`,c.admin.token),{params:Promise.resolve({slug})})).status,404);
 const denied=await adminRoute.GET(request('/api/admin/articles',c.moderator.token));assert.equal(denied.status,403);assert.equal((await denied.json()).error,'Access denied');
 assert.equal((await adminRoute.GET(request('/api/admin/articles'))).status,401);
 const zh=await adminRoute.GET(request('/api/admin/articles',c.user.token,'zh'));assert.equal((await zh.json()).error,'拒绝访问');
 const admin=await adminRoute.GET(request('/api/admin/articles',c.admin.token));assert.equal(admin.status,200);assert.equal((await admin.json()).items.length,2);
 }finally{if(prior)root.papselDb=prior;else delete root.papselDb;await db.close()}
});

test('HTTP actions reject cross-origin and unauthenticated writes; duplicate slugs return 409 without corrupting either record',async()=>{
 const {adminArticles}=await articles();const {db,app,contexts:c}=await setup();
 const request=(payload:object,token?:string,origin?:string)=>new Request('http://localhost/api/action',{method:'POST',headers:{'content-type':'application/json','accept-language':'en',...(token?{cookie:`papsel_session=${token}`} :{}),...(origin?{origin}:{})},body:JSON.stringify(payload)});
 const prior=process.env.APP_URL;process.env.APP_URL='http://localhost';
 try{
 for(const origin of [undefined,'http://evil.test'])assert.equal((await handleAction(request({action:'saveArticle',...input()},c.admin.token,origin),app)).status,403);
 assert.equal((await handleAction(request({action:'saveArticle',...input()},undefined,'http://localhost'),app)).status,401);
 const created=await handleAction(request({action:'saveArticle',...input()},c.admin.token,'http://localhost'),app);assert.equal(created.status,200);const {id}=await created.json();
 const duplicate=await handleAction(request({action:'saveArticle',...input()},c.admin.token,'http://localhost'),app);assert.equal(duplicate.status,409);
 const second=await app.action('saveArticle',input('second-article'),c.admin);
 assert.equal((await handleAction(request({action:'saveArticle',...input(),id:second.id},c.admin.token,'http://localhost'),app)).status,409);
 assert.equal((await adminArticles(app,c.admin)).items.length,2);assert.equal((await db.query('SELECT slug FROM articles WHERE id=$1',[second.id])).rows[0].slug,'second-article');assert.equal((await db.query('SELECT * FROM audit_logs')).rows.length,2);
 assert.equal((await handleAction(request({action:'archiveArticle',id},c.admin.token,'http://evil.test'),app)).status,403);
 assert.equal((await db.query('SELECT status FROM articles WHERE id=$1',[id])).rows[0].status,'draft');
 for(const patch of [{status:'invalid'},{sources:[{label:'Unsafe',url:'javascript:alert(1)'}]},{content:{id:{...input().content.id,body:'x'.repeat(16001)}}}])assert.equal((await handleAction(request({action:'saveArticle',...input('invalid'),...patch},c.admin.token,'http://localhost'),app)).status,400);
 }finally{if(prior===undefined)delete process.env.APP_URL;else process.env.APP_URL=prior;await db.close()}
});

test('public listing applies bounded pagination, category and literal multilingual search without private leaks',async()=>{
 const {listArticles}=await articles();const {db,app,contexts:c}=await setup();
 try{
 for(let i=0;i<15;i++)await app.action('saveArticle',{...input(`artikel-${i}`),status:'published',category:i%2?'announcement':'land-guide',content:{id:{...input().content.id,title:`Judul ${i}`},en:{title:i===0?'Unique English 100%':'English guide',excerpt:'English excerpt',body:'English body'}}},c.admin);
 await app.action('saveArticle',{...input('private-search'),content:{id:{...input().content.id,title:'Unique English 100%'}}},c.admin);
 const first=await listArticles(app);assert.equal(first.items.length,12);assert.equal(first.total,15);assert.equal(first.pages,2);assert.equal(first.page,1);
 const second=await listArticles(app,{page:'2'});assert.equal(second.items.length,3);assert.equal(new Set([...first.items,...second.items].map(a=>a.id)).size,15);
 assert.equal((await listArticles(app,{limit:'100'})).items.length,15);
 const filtered=await listArticles(app,{category:'announcement',limit:2,page:2});assert.equal(filtered.total,7);assert.equal(filtered.pages,4);assert.equal(filtered.items.length,2);assert.ok(filtered.items.every(a=>a.category==='announcement'));
 assert.equal((await listArticles(app,{q:'unique english'})).total,1);assert.equal((await listArticles(app,{q:'100%'})).total,1);assert.equal((await listArticles(app,{q:'_'})).total,0);assert.equal((await listArticles(app,{q:"' OR 1=1 --"})).total,0);
 assert.equal((await listArticles(app,{page:'99999'})).items.length,0);
 for(const filters of [{page:'0'},{page:'1.5'},{page:'Infinity'},{page:'100001'},{limit:'101'},{limit:'0'},{category:'news'},{q:'x'.repeat(201)}])await assert.rejects(()=>listArticles(app,filters));
 }finally{await db.close()}
});

test('real role authorization protects all reads and writes; Backend dispatch archives without public leaks',async()=>{
 const {adminArticles,listArticles,getArticle}=await articles();const {db,app,contexts:c}=await setup();
 try{
 for(const context of [{},c.user,c.advertiser,c.agent,c.moderator]){
 const status=context.token?403:401;
 await assert.rejects(()=>app.action('saveArticle',input(),context),(e:unknown)=>e instanceof ApiError&&e.status===status);
 await assert.rejects(()=>app.action('archiveArticle',{id:'missing'},context),(e:unknown)=>e instanceof ApiError&&e.status===status);
 await assert.rejects(()=>adminArticles(app,context),(e:unknown)=>e instanceof ApiError&&e.status===status);
 }
 const saved=await app.action('saveArticle',{...input(),status:'published',actorId:'user'},c.super_admin);const original=await getArticle(app,input().slug);assert.ok(original);
 await app.action('archiveArticle',{id:saved.id},c.admin);assert.equal(await getArticle(app,input().slug),null);assert.equal((await listArticles(app)).total,0);
 const archived=(await adminArticles(app,c.super_admin)).items[0];assert.equal(archived.status,'archived');assert.equal(archived.publishedAt,original.publishedAt);
 assert.deepEqual((await db.query('SELECT actor_id,action FROM audit_logs WHERE target_id=$1 ORDER BY created_at',[saved.id])).rows,[{actor_id:'super_admin',action:'saveArticle'},{actor_id:'admin',action:'archiveArticle'}]);
 for(const action of ['saveArticle','archiveArticle'])await assert.rejects(()=>app.action(action,{...input(),id:'missing'},c.admin),(e:unknown)=>e instanceof ApiError&&e.status===404);
 await db.query("UPDATE users SET suspended=true WHERE id='admin'");await assert.rejects(()=>adminArticles(app,c.admin),(e:unknown)=>e instanceof ApiError&&e.status===401);
 }finally{await db.close()}
});

test('first publish sets a server instant, edits preserve it and public reads hide drafts',async()=>{
 const {articleActions,adminArticles,listArticles,getArticle}=await articles();const {db,app,contexts:c}=await setup();
 try{
 const saved=await articleActions(app,'saveArticle',input(),c.admin);
 assert.deepEqual(await listArticles(app),{items:[],total:0,page:1,pages:0});assert.equal(await getArticle(app,input().slug),null);
 const before=Date.now();await articleActions(app,'saveArticle',{...input(),id:saved.id,status:'published',publishedAt:'2000-01-01T00:00:00.000Z'},c.admin);
 const published=await getArticle(app,input().slug);assert.ok(published);assert.ok(Date.parse(published.publishedAt!)>=before);assert.ok(Date.parse(published.publishedAt!)<=Date.now());
 await articleActions(app,'saveArticle',{...input(),id:saved.id,status:'published',content:{id:{...input().content.id,title:'Judul diperbarui'}},publishedAt:null},c.super_admin);
 const edited=await getArticle(app,input().slug);assert.equal(edited?.publishedAt,published.publishedAt);assert.equal(edited?.content.id.title,'Judul diperbarui');assert.equal((await listArticles(app)).total,1);
 assert.equal((await adminArticles(app,c.admin)).items[0].id,saved.id);
 await articleActions(app,'saveArticle',{...input(),id:saved.id,status:'draft'},c.admin);assert.equal(await getArticle(app,input().slug),null);assert.equal((await listArticles(app)).total,0);
 await articleActions(app,'saveArticle',{...input(),id:saved.id,status:'published'},c.admin);assert.equal((await getArticle(app,input().slug))?.publishedAt,published.publishedAt);
 }finally{await db.close()}
});

test('admin save persists a draft, exact admin readback and transactional audit without demo content',async()=>{
 const {articleActions,adminArticles}=await articles();const {db,app,contexts:c}=await setup();
 try{
 assert.deepEqual(await adminArticles(app,c.admin),{items:[]});
 const saved=await articleActions(app,'saveArticle',input(),c.admin);assert.equal(saved.ok,true);assert.ok(saved.id);
 const result=await adminArticles(app,c.admin);assert.equal(result.items.length,1);const article=result.items[0];
 assert.equal(article.id,saved.id);assert.deepEqual(article.content,input().content);assert.equal(article.status,'draft');assert.equal(article.publishedAt,null);assert.equal(new Date(article.updatedAt).toISOString(),article.updatedAt);assert.equal(article.content.en,undefined);
 const audit=(await db.query('SELECT actor_id,action,target_id FROM audit_logs WHERE target_id=$1',[saved.id])).rows;assert.deepEqual(audit,[{actor_id:'admin',action:'saveArticle',target_id:saved.id}]);
 }finally{await db.close()}
});

test('article model rejects unsafe sources, covers, incomplete optional locales and overlong text',async()=>{
 const {articleSchema}=await model();
 const invalid=[...['javascript:alert(1)','http://example.org','https://user:secret@example.org','https://example.org\\\\@evil.test','https://example.org/\npath'].map(url=>({sources:[{label:'Sumber',url}]})),{sources:Array.from({length:11},()=>({label:'Sumber',url:'https://example.org'}))},...['https://example.org/a.jpg','//evil.test/a.jpg','/uploads/a.svg','/images/../secret.jpg','/uploads/a.jpg?x=y','/uploads/a%2ejpg','/images/a.html'].map(coverImage=>({coverImage})),{coverAlt:'x'.repeat(301)},...(['title','excerpt','body'] as const).map(key=>({content:{id:{...input().content.id,[key]:'x'.repeat({title:181,excerpt:401,body:16001}[key])}}})),{content:{...input().content,en:{title:'English only'}}}];
 for(const patch of invalid)assert.equal(articleSchema.safeParse({...input(),...patch}).success,false,JSON.stringify(patch).slice(0,180));
 for(const coverImage of ['','/images/land.jpg','/uploads/photo.webp','/images/nested/PAPSEL.PNG'])assert.equal(articleSchema.safeParse({...input(),coverImage}).success,true);
 const valid={...input(),content:{...input().content,en:{title:'Land guide',excerpt:'Verified source.',body:'Plain text <script>not executable</script>'}}};
 assert.equal(articleSchema.safeParse(valid).success,true);assert.equal(articleSchema.safeParse(input()).data?.content.en,undefined);
});

test('article model requires complete Indonesian content and validates slug, category and status',async()=>{
 const {articleSchema,ARTICLE_CATEGORIES}=await model();assert.deepEqual(ARTICLE_CATEGORIES,['announcement','land-guide','property-tips']);
 assert.equal(articleSchema.safeParse(input()).success,true);
 for(const patch of [{slug:'panduan\n'},{slug:'contoh-panduan'},{slug:'Not-valid'},{slug:'a--b'},{slug:'é'},{slug:'a'.repeat(101)},{category:'news'},{status:'deleted'},{content:{en:input().content.id}},{content:{id:{title:'',excerpt:'x',body:'x'}}},{content:{id:{title:'x',excerpt:'',body:'x'}}},{content:{id:{title:'x',excerpt:'x',body:' '}}}])assert.equal(articleSchema.safeParse({...input(),...patch}).success,false,JSON.stringify(patch));
});
