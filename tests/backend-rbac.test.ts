import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase} from '../lib/db';
import {Backend} from '../lib/backend';
import {buildReport,safeCell} from '../lib/reports';

test('RBAC default-denies unknown actions, live suspension/demotion, no admin escalation, last root DB guard',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 const users=[];for(const name of ['Root','Admin','Moderator','Ordinary'])users.push(await app.action('register',{name,email:name.toLowerCase()+'@example.test',password:'LongPassword!123',acceptTerms:true},{}));
 const [root,admin,mod,user]=users;
 await db.query("UPDATE users SET role='super_admin' WHERE id=$1",[root.user.id]);await db.query("UPDATE users SET role='admin' WHERE id=$1",[admin.user.id]);await db.query("UPDATE users SET role='moderator' WHERE id=$1",[mod.user.id]);
 await assert.rejects(()=>app.action('updateUser',{id:user.user.id,role:'super_admin'},{token:admin.sessionToken}),/super administrator/);
 await assert.rejects(()=>app.action('saveSettings',{settings:{siteName:'Bad'}},{token:mod.sessionToken}),/Akses ditolak/);
 await assert.rejects(()=>buildReport(app,{token:mod.sessionToken},{type:'summary',format:'csv'}),/Akses ditolak/);
 await assert.rejects(()=>app.action('destroyEverything',{}, {token:user.sessionToken}),/Aksi tidak dikenal/);
 await db.query("UPDATE users SET role='user' WHERE id=$1",[admin.user.id]);await assert.rejects(()=>app.admin({token:admin.sessionToken}),/Akses ditolak/);
 await db.query('UPDATE users SET suspended=true WHERE id=$1',[user.user.id]);assert.equal(await app.user(user.sessionToken),null);
 await assert.rejects(()=>db.query('UPDATE users SET suspended=true WHERE id=$1',[root.user.id]),/super administrator/);
 assert.equal(safeCell('=HYPERLINK("evil")'),'\'=HYPERLINK("evil")');
 }finally{await db.close()}
});

test('search validates pagination and location hierarchy separately and applies SQL pagination',async()=>{
 const db=await createDatabase({memory:true});const app=new Backend(db);
 try{
 await assert.rejects(()=>app.properties({page:'1.5'}),/valid/);
 await assert.rejects(()=>app.properties({sort:'price; DROP TABLE users'}),/valid/);
 const u=await app.action('register',{name:'Owner',email:'owner@example.test',password:'LongPassword!123',acceptTerms:true},{});
 for(let i=0;i<3;i++)await db.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,price,description,certificate,road_access,status) VALUES($1,$2,$1,$3,'Tanah','rimba-jaya','Merauke',500,$4,'Contoh keterangan properti','SHM','Aspal','published')",['p'+i,u.user.id,'Tanah '+i,1000000+i]);
 assert.equal((await app.properties({regency:'merauke',district:'merauke-kota',village:'rimba-jaya',limit:'2',page:'2'})).items.length,1);
 assert.equal((await app.properties({district:'merauke'})).total,0);
 const r=await app.properties({limit:'2',sort:'price_desc'});assert.equal(r.total,3);assert.equal(r.pages,2);assert.equal(r.items[0].price,1000002);
 }finally{await db.close()}
});
