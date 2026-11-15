import bcrypt from 'bcryptjs';
import {randomBytes} from 'node:crypto';
import {z} from 'zod';
import {uid} from './backend';
import type {Database} from './db';
export async function bootstrapAdmin(db:Database,env:Record<string,string|undefined>){
 if(!env.ADMIN_EMAIL||!env.ADMIN_PASSWORD)throw new Error('ADMIN_EMAIL dan ADMIN_PASSWORD wajib diisi; tidak ada kata sandi bawaan');
 const email=z.string().email().parse(env.ADMIN_EMAIL).toLowerCase(),password=z.string().min(12).max(72).refine(v=>Buffer.byteLength(v,'utf8')<=72,'Kata sandi maksimal 72 byte').parse(env.ADMIN_PASSWORD),name=z.string().min(2).max(100).parse(env.ADMIN_NAME||'Administrator');
 const existing=(await db.query('SELECT id,role FROM users WHERE email=$1',[email])).rows[0];if(existing)throw new Error('Email sudah ada. Bootstrap tidak mengubah peran atau kata sandi akun yang ada.');
 const id=uid();await db.transaction(async tx=>{await tx.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'super_admin')",[id,name,email,await bcrypt.hash(password,12)]);await tx.query('INSERT INTO user_profiles(user_id) VALUES($1)',[id]);await tx.query("INSERT INTO audit_logs(id,actor_id,action,target_id) VALUES($1,$2,'bootstrapAdmin',$2)",[uid(),id])});return {id,email};
}
export async function seedDemo(db:Database){
 if(process.env.NODE_ENV==='production')throw new Error('Seed demo dilarang pada produksi');
 await db.transaction(async tx=>{
  // Locked, inaccessible demo advertiser: no default credentials, no fictional verification.
  await tx.query("INSERT INTO users(id,name,email,password_hash,suspended) VALUES('demo-advertiser','PAPSEL.ID · Contoh Iklan','demo@papsel.invalid',$1,true) ON CONFLICT(id) DO NOTHING",[await bcrypt.hash(randomBytes(32).toString('hex'),12)]);
  await tx.query("INSERT INTO user_profiles(user_id) VALUES('demo-advertiser') ON CONFLICT DO NOTHING");
  const examples=[
   ['Tanah','Tanah pekarangan di Rimba Jaya','rimba-jaya',450000000,600,null,-8.475,140.399,'Lahan pekarangan untuk rencana hunian di kawasan Merauke. Foto dan data ini merupakan contoh demonstrasi, bukan penawaran properti aktif.'],
   ['Rumah','Rumah keluarga di Kelapa Lima','kelapa-lima',850000000,240,120,-8.495,140.407,'Contoh rumah dengan tiga kamar dan halaman keluarga. Data demonstrasi untuk memperlihatkan fitur pencarian, bukan penawaran riil.'],
   ['Ruko','Ruko dua lantai kawasan Merauke','merauke-kota',1250000000,150,220,-8.49,140.395,'Contoh bangunan dua lantai untuk ruang usaha. Semua informasi ini adalah data demo dan perlu diganti sebelum peluncuran.'],
   ['Bangunan','Bangunan usaha di Tanah Merah','mandobo',1800000000,1100,480,-6.097,140.302,'Contoh bangunan komersial dengan akses kendaraan. Listing ini dibuat untuk demonstrasi dan tidak menyatakan ketersediaan aktual.'],
   ['Kebun','Lahan kebun kawasan Mappi','obaa',375000000,5000,null,-7.065,139.56,'Contoh lahan perkebunan di wilayah Mappi. Jenis tanaman dan kondisi lapangan harus diperiksa secara langsung; ini adalah data demo.'],
   ['Sawah','Lahan pertanian di Tanah Miring','tanah-miring',620000000,10000,null,-8.334,140.531,'Contoh lahan pertanian dengan informasi luas dan lokasi perkiraan. Bukan penawaran riil, tidak menjamin kondisi atau legalitas tanah.']
  ];
  for(let i=0;i<examples.length;i++){
   const [category,title,loc,price,land,building,lat,lng,description]=examples[i];const id='demo-property-'+(i+1);const details=category==='Rumah'?{bedrooms:3,bathrooms:2,floors:1}:category==='Ruko'?{floors:2}:{};
   await tx.query("INSERT INTO properties(id,owner_id,slug,title,category,location_id,address,land_area,building_area,price,negotiable,description,certificate,road_access,details,latitude,longitude,status,demo,published_at) VALUES($1,'demo-advertiser',$2,$3,$4,$5,'Lokasi perkiraan · Data demo',$6,$7,$8,true,$9,'Informasi demo — belum diperiksa','Informasi contoh',$10,$11,$12,'published',true,now()) ON CONFLICT(id) DO NOTHING",[id,String(title).toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-demo',title,category,loc,land,building,price,description,JSON.stringify(details),lat,lng]);
   await tx.query('INSERT INTO property_images(id,property_id,url,alt) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING',['demo-image-'+(i+1),id,`/images/property-${i+1}.jpg`,'Foto ilustrasi · '+title]);
  }
 });
 return {demoListings:6};
}
