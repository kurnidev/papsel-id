import { mkdir, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
const sources = [
  { id: 1, kind: 'Lahan hijau (ilustrasi)', photo: '1567257138754-6f01c069e36b', page: 'https://unsplash.com/photos/green-grass-field-MP90rKeYC6U', credit: 'Bharath Reddy / Unsplash; sumber menyebut Konaseema, India' },
  { id: 2, kind: 'Rumah (ilustrasi)', photo: '1600596542815-ffad4c1539a9', page: null, credit: 'Unsplash; lokasi dan fotografer tidak diverifikasi, tidak diklaim sebagai rumah di Papua' },
  { id: 3, kind: 'Ruko — ilustrasi interior ruang usaha, bukan dokumentasi bangunan dua lantai', photo: '1441986300917-64674bd600d8', page: null, credit: 'Unsplash; fotografer/lokasi tidak diverifikasi. Produk dan tulisan pada interior tidak menyatakan afiliasi PAPSEL.ID.' },
  { id: 4, kind: 'Bangunan — ilustrasi arsitektur perkantoran, bukan objek di Tanah Merah', photo: '1486406146926-c627a92ad1ab', page: null, credit: 'Unsplash; fotografer/lokasi tidak diverifikasi. Bangunan bertingkat dan logo kecil bukan informasi listing atau afiliasi.' },
  { id: 5, kind: 'Kebun — perkebunan teh (ilustrasi)', photo: '1759147833468-4f03d60bfff3', page: 'https://unsplash.com/photos/lush-green-tea-plantation-on-a-misty-hillside-3-ToKwOkBp4', credit: 'Stanley Kustamin / Unsplash; sumber menyebut Sukawana, Bandung, Jawa Barat' },
  { id: 6, kind: 'Sawah — sawah terasering (ilustrasi)', photo: '1752127388106-fc3a0595f5b6', page: 'https://unsplash.com/photos/terraced-rice-fields-with-small-houses-dot-the-landscape-gwxITBKRiZQ', credit: 'Wietse Jongsma / Unsplash; sumber menyebut Sapa, Vietnam' },
];

await mkdir(path.join(root, 'public/images'), { recursive: true });
await mkdir(path.join(root, 'docs'), { recursive: true });
const results = [];
for (const source of sources) {
  const url = `https://images.unsplash.com/photo-${source.photo}?fm=jpg&fit=max&w=1800&q=85`;
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (response.status !== 200) throw new Error(`${url}: HTTP ${response.status}`);
  const input = Buffer.from(await response.arrayBuffer());
  const original = await sharp(input).metadata();
  if (!original.width || !original.height) throw new Error(`Invalid source image ${source.id}`);
  const relative = `public/images/property-${source.id}.jpg`;
  const destination = path.join(root, relative);
  await sharp(input).rotate().resize({ width: 1400, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(destination);
  const metadata = await sharp(destination).metadata();
  if (metadata.format !== 'jpeg' || metadata.width !== 1400) throw new Error(`Invalid output ${relative}`);
  // Force a complete JPEG decode, not just a header inspection.
  await sharp(destination).raw().toBuffer();
  results.push({ ...source, url, http: response.status, relative, width: metadata.width, height: metadata.height, size: (await stat(destination)).size });
  console.log(JSON.stringify(results.at(-1)));
}
const intro = `# Sumber foto demo PAPSEL.ID\n\nSemua foto di bawah adalah **foto ilustrasi untuk data demo**, diunduh dari Unsplash; bukan gambar yang dihasilkan AI. **Foto ini bukan dokumentasi properti Papua yang ditawarkan, bukan bukti lokasi aktual, bukan bukti kepemilikan, bukan bukti legalitas atau sertifikat, dan bukan verifikasi kondisi objek.** Jenis gambar hanya dipakai untuk mewakili kategori listing. Jangan menganggap bangunan, batas lahan, luas, tanaman, atau kondisi pada foto sebagai fakta listing.\n\nSebelum publikasi listing nyata, ganti dengan foto objek aktual yang telah diizinkan pemilik dan periksa hak penggunaan. Foto tidak menyatakan dukungan fotografer kepada PAPSEL.ID. Referensi lisensi: https://unsplash.com/license .\n\n## Pengolahan dan verifikasi\n\nDibuat oleh \`node scripts/assets.mjs\`. Setiap URL unduhan mengembalikan HTTP 200; input diperiksa menggunakan metadata sharp. Output diputar mengikuti orientasi sumber, diubah menjadi lebar 1400 px tanpa memperbesar, dan dikodekan ulang sebagai JPEG quality 82 (mozjpeg). Metadata serta decode JPEG lengkap output diperiksa. Tidak ada logo resmi yang dimodifikasi.\n\n`;
const body = results.map(r => `## ${r.relative}\n\n- Kategori: ${r.kind}\n- Kredit/keterangan sumber: ${r.credit}\n- Halaman sumber: ${r.page ?? 'Tidak dicatat; URL CDN foto persis tersedia di bawah.'}\n- URL unduhan persis: ${r.url}\n- Status unduhan: HTTP ${r.http}\n- Hasil: JPEG, **${r.width} × ${r.height} px**, ${r.size} bytes\n- Penggunaan: ilustrasi demo, **bukan properti/lokasi/kepemilikan Papua yang terverifikasi**.\n`).join('\n');
await writeFile(path.join(root, 'docs/PHOTO-SOURCES.md'), intro + body, 'utf8');
console.log(`Verified ${results.length} local photographs and wrote docs/PHOTO-SOURCES.md`);
