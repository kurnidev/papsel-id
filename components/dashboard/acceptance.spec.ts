import {test,expect} from '@playwright/test';
import sharp from 'sharp';
const base=process.env.PAPSEL_TEST_URL||'http://127.0.0.1:3000';
test('dashboard protects anonymous accounts',async({page})=>{await page.goto(base+'/dashboard');await expect(page).toHaveURL(/masuk/);});
test('admin protects anonymous accounts',async({page})=>{await page.goto(base+'/admin');await expect(page).toHaveURL(/masuk/);});
test('registered user can navigate real dashboard and sees admin 403',async({page})=>{
 const response=await page.request.post(base+'/api/action',{headers:{origin:base},data:{action:'register',name:'QA Dashboard',email:`qa.dashboard.${Date.now()}@example.test`,password:`QA-${crypto.randomUUID()}-9a!`,acceptTerms:true}});
 expect(response.ok(),await response.text()).toBeTruthy();
 await page.goto(base+'/dashboard');await expect(page.getByRole('heading',{name:/Halo, QA/})).toBeVisible();
 for(const [route,heading] of [['iklan','Iklan Saya'],['favorit','Properti Favorit'],['permintaan','Pesan & Permintaan'],['statistik','Statistik Iklan'],['pengunjung','Pengunjung'],['laporan','Laporan'],['agen','Agen Terverifikasi'],['bantuan','Pusat Bantuan'],['pengaturan','Pengaturan'],['pasang-iklan','Pasang Iklan Properti'],['cari-properti','Cari Properti']]){
 await page.goto(base+'/dashboard/'+route);await expect(page.getByRole('heading',{name:heading,exact:true}).first()).toBeVisible();await expect(page.locator('[data-nextjs-dialog]')).toHaveCount(0);
 }
 await page.goto(base+'/dashboard/bantuan');await page.getByLabel('Subjek',{exact:true}).fill('QA Dashboard bantuan');await page.getByLabel('Pesan',{exact:true}).fill('Pengujian tiket bantuan melalui dashboard PAPSEL.ID.');await page.getByRole('button',{name:'Kirim Tiket'}).click();await expect(page.getByText('Tiket bantuan tersimpan.',{exact:false})).toBeVisible();await expect(page.getByText('QA Dashboard bantuan',{exact:true})).toBeVisible();
 await page.goto(base+'/dashboard/pengaturan');await page.getByLabel('Nama Lengkap',{exact:true}).fill('QA Dashboard Updated');await page.getByRole('button',{name:'Simpan Perubahan'}).click();await expect(page.getByRole('status')).toContainText('Perubahan berhasil disimpan.');
 await page.goto(base+'/dashboard/laporan');const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Unduh Laporan',exact:true}).click();expect((await downloaded).suggestedFilename()).toBe('PAPSEL-summary.pdf');
 const published=await (await page.request.get(base+'/api/properties?limit=1')).json();if(published.items.length){const favorite=await page.request.post(base+'/api/action',{headers:{origin:base},data:{action:'toggleFavorite',propertyId:published.items[0].id}});expect(favorite.ok()).toBeTruthy();await page.goto(base+'/dashboard/favorit');await expect(page.getByRole('heading',{name:published.items[0].title})).toBeVisible();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Ubah favorit'}).click();await expect(page.getByRole('heading',{name:'Belum ada properti favorit'})).toBeVisible();}
 await page.goto(base+'/dashboard/pasang-iklan');
 await page.getByLabel('Judul Iklan *',{exact:true}).fill('Tanah QA Dashboard Merauke');
 await page.getByLabel('Kabupaten *',{exact:true}).selectOption({label:'Merauke'});
 await page.getByLabel('Alamat / Deskripsi Lokasi *',{exact:true}).fill('Jalan pengujian Merauke');
 await page.getByRole('button',{name:'Lanjutkan'}).click();
 await page.getByLabel('Luas Tanah (m²) *',{exact:true}).fill('250');
 await page.getByLabel('Informasi Sertifikat *',{exact:true}).selectOption('SHM');
 await page.getByRole('button',{name:'Lanjutkan'}).click();
 await page.getByLabel('Harga Penawaran (Rp) *',{exact:true}).fill('150000000');
 await page.getByLabel('Deskripsi Properti * (minimal 20 karakter)',{exact:true}).fill('Properti untuk pengujian alur dashboard. Bukan penawaran properti nyata.');
 await page.getByRole('button',{name:'Lanjutkan'}).click();
 const image=await sharp({create:{width:600,height:400,channels:3,background:'#437a58'}}).jpeg().toBuffer();
 await page.getByLabel('Unggah foto properti',{exact:true}).setInputFiles({name:'qa-listing.jpg',mimeType:'image/jpeg',buffer:image});
 await expect(page.getByAltText('Foto properti 1')).toBeVisible();
 const pdf=Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF');
 await page.getByLabel('Unggah dokumen privat',{exact:true}).setInputFiles({name:'qa-identity.pdf',mimeType:'application/pdf',buffer:pdf});
 await expect(page.getByRole('link',{name:'qa-identity.pdf'})).toBeVisible();
 await page.getByRole('button',{name:'Lanjutkan'}).click();
 await page.getByRole('checkbox').check();
 await page.getByRole('button',{name:'Ajukan untuk Review'}).click();
 await expect(page).toHaveURL(/dashboard\/iklan/);
 await expect(page.getByRole('heading',{name:'Tanah QA Dashboard Merauke'})).toBeVisible();
 await page.screenshot({path:'C:/Users/Kurniawan/AppData/Local/hermes/cache/scratch/dashboard-desktop.png',fullPage:true});
 const dash=await page.request.get(base+'/api/dashboard?section=listings');const dashboard=await dash.json();const owned=dashboard.properties.find((p:any)=>p.title==='Tanah QA Dashboard Merauke');expect(owned.status).toBe('pending_review');
 await page.getByRole('link',{name:'Edit Iklan',exact:true}).click();
 await expect(page.getByLabel('Judul Iklan *',{exact:true})).toHaveValue('Tanah QA Dashboard Merauke');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'/dashboard');
 await expect(page.getByRole('button',{name:'Buka menu'})).toBeVisible();await page.getByRole('button',{name:'Buka menu'}).click();
 await expect(page.getByRole('link',{name:'Iklan Saya',exact:true})).toBeVisible();
 await expect(page.locator('.db-sidebar')).toHaveCSS('transform','matrix(1, 0, 0, 1, 0, 0)');await page.waitForTimeout(400);await page.screenshot({path:'C:/Users/Kurniawan/AppData/Local/hermes/cache/scratch/dashboard-mobile.png',fullPage:true});await page.locator('.db-backdrop').click({position:{x:370,y:400}});await expect(page.locator('.db-backdrop')).not.toHaveClass(/show/);await page.waitForTimeout(400);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();await page.screenshot({path:'C:/Users/Kurniawan/AppData/Local/hermes/cache/scratch/dashboard-mobile-closed.png',fullPage:true});
 await page.request.post(base+'/api/action',{headers:{origin:base},data:{action:'listingAction',id:owned.id,operation:'delete'}});
 await page.goto(base+'/admin');await expect(page.getByRole('heading',{name:'403 — Akses terbatas'})).toBeVisible();
});
