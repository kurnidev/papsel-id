import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {ApiError,uid,type Backend,type Context} from './backend';
export async function storeUpload(app:Backend,c:Context,file:File,kind:string){
 const user=await app.require(c);await app.rate('upload:'+user.id,40);if(!['image','document'].includes(kind))throw new ApiError('Jenis berkas tidak sah');
 const max=kind==='image'?8*1024*1024:10*1024*1024;if(!file.size||file.size>max)throw new ApiError('Ukuran berkas melebihi batas',413);
 const count=(await app.db.query("SELECT count(*)::int AS n FROM uploads WHERE owner_id=$1 AND created_at>now()-interval '1 day'",[user.id])).rows[0].n;if(count>=100)throw new ApiError('Batas unggahan harian tercapai',429);
 let bytes=Buffer.from(await file.arrayBuffer());const id=uid();let storagePath:string,relative:string,mime:string;
 if(kind==='image'){
  const jpeg=bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));const webp=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';if(!jpeg&&!png&&!webp)throw new ApiError('Gambar harus JPEG, PNG, atau WebP yang valid');
  try{bytes=await sharp(bytes,{limitInputPixels:40000000}).rotate().resize(2000,2000,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer()}catch{throw new ApiError('Gambar tidak dapat dibaca')}
  relative=`/uploads/${id}.webp`;storagePath=path.join(process.cwd(),'public','uploads',id+'.webp');mime='image/webp';
 }else{
  if(bytes.subarray(0,5).toString()!=='%PDF-')throw new ApiError('Dokumen harus PDF yang valid');
  // Private PDF downloads are attachment-only; no inline execution or public path.
  relative=path.join('.data','private',id+'.pdf');storagePath=path.join(process.cwd(),'.data','private',id+'.pdf');mime='application/pdf';
 }
 await fs.mkdir(path.dirname(storagePath),{recursive:true});await fs.writeFile(storagePath,bytes,{flag:'wx',mode:0o600});
 const name=file.name.replace(/[\x00-\x1f\\/]/g,'_').slice(0,180)||'berkas';
 try{await app.db.query('INSERT INTO uploads(id,owner_id,kind,path,name,mime,size) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,user.id,kind,relative,name,mime,bytes.length]);await app.audit(user.id,'upload',id,{kind,size:bytes.length})}catch(e){await fs.unlink(storagePath);throw e}
 return {ok:true,id,...kind==='image'?{url:relative}:{},name};
}
export async function readDocument(app:Backend,c:Context,id:string){
 const user=await app.require(c);const file=(await app.db.query("SELECT owner_id,path,name,mime FROM uploads WHERE id=$1 AND kind='document'",[id])).rows[0];if(!file)throw new ApiError('Dokumen tidak ditemukan',404);if(file.owner_id!==user.id&&!['admin','super_admin'].includes(user.role))throw new ApiError('Akses ditolak',403);
 const root=path.resolve(process.cwd(),'.data','private');const target=path.resolve(/* turbopackIgnore: true */ process.cwd(),file.path);if(!target.startsWith(root+path.sep))throw new ApiError('Lokasi dokumen tidak sah',403);await app.audit(user.id,'downloadDocument',id);return {bytes:await fs.readFile(target),mime:file.mime,name:file.name};
}
