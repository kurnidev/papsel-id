# Sumber foto demo PAPSEL.ID

Semua foto di bawah adalah **foto ilustrasi untuk data demo**, diunduh dari Unsplash; bukan gambar yang dihasilkan AI. **Foto ini bukan dokumentasi properti Papua yang ditawarkan, bukan bukti lokasi aktual, bukan bukti kepemilikan, bukan bukti legalitas atau sertifikat, dan bukan verifikasi kondisi objek.** Jenis gambar hanya dipakai untuk mewakili kategori listing. Jangan menganggap bangunan, batas lahan, luas, tanaman, atau kondisi pada foto sebagai fakta listing.

Sebelum publikasi listing nyata, ganti dengan foto objek aktual yang telah diizinkan pemilik dan periksa hak penggunaan. Foto tidak menyatakan dukungan fotografer kepada PAPSEL.ID. Referensi lisensi: https://unsplash.com/license .

## Pengolahan dan verifikasi

Dibuat oleh `node scripts/assets.mjs`. Setiap URL unduhan mengembalikan HTTP 200; input diperiksa menggunakan metadata sharp. Output diputar mengikuti orientasi sumber, diubah menjadi lebar 1400 px tanpa memperbesar, dan dikodekan ulang sebagai JPEG quality 82 (mozjpeg). Metadata serta decode JPEG lengkap output diperiksa. Tidak ada logo resmi yang dimodifikasi.

## public/images/property-1.jpg

- Kategori: Lahan hijau (ilustrasi)
- Kredit/keterangan sumber: Bharath Reddy / Unsplash; sumber menyebut Konaseema, India
- Halaman sumber: https://unsplash.com/photos/green-grass-field-MP90rKeYC6U
- URL unduhan persis: https://images.unsplash.com/photo-1567257138754-6f01c069e36b?fm=jpg&fit=max&w=1800&q=85
- Status unduhan: HTTP 200
- Hasil: JPEG, **1400 × 933 px**, 188861 bytes
- Penggunaan: ilustrasi demo, **bukan properti/lokasi/kepemilikan Papua yang terverifikasi**.

## public/images/property-2.jpg

- Kategori: Rumah (ilustrasi)
- Kredit/keterangan sumber: Unsplash; lokasi dan fotografer tidak diverifikasi, tidak diklaim sebagai rumah di Papua
- Halaman sumber: Tidak dicatat; URL CDN foto persis tersedia di bawah.
- URL unduhan persis: https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?fm=jpg&fit=max&w=1800&q=85
- Status unduhan: HTTP 200
- Hasil: JPEG, **1400 × 929 px**, 145001 bytes
- Penggunaan: ilustrasi demo, **bukan properti/lokasi/kepemilikan Papua yang terverifikasi**.

## public/images/property-3.jpg

- Kategori: Ruko — ilustrasi interior ruang usaha, bukan dokumentasi bangunan dua lantai.
- Kredit: Unsplash; fotografer dan lokasi belum diverifikasi. Tulisan pada barang dagangan bukan afiliasi PAPSEL.ID.
- URL unduhan persis: https://images.unsplash.com/photo-1441986300917-64674bd600d8?fm=jpg&fit=max&w=1800&q=85
- Status unduhan pengganti: HTTP 200; metadata dan decode penuh diverifikasi.
- Hasil: JPEG, **1400 × 934 px**, 208277 bytes.
- Penggunaan: ilustrasi demo, **bukan properti/lokasi/kepemilikan Papua yang terverifikasi**. Menggantikan foto supermarket dengan papan REWE dominan.

## public/images/property-4.jpg

- Kategori: Bangunan — ilustrasi arsitektur kantor bertingkat, bukan objek di Tanah Merah.
- Kredit: Unsplash; fotografer/lokasi belum diverifikasi. Logo kecil pada gedung bukan afiliasi PAPSEL.ID.
- URL unduhan persis: https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?fm=jpg&fit=max&w=1800&q=85
- Status unduhan pengganti: HTTP 200; metadata dan decode penuh diverifikasi.
- Hasil: JPEG, **1400 × 933 px**, 255346 bytes.
- Penggunaan: ilustrasi demo, bukan dokumentasi objek, tipologi atau lokasi listing.

## public/images/property-5.jpg

- Kategori: Kebun — perkebunan teh (ilustrasi).
- Kredit: Stanley Kustamin / Unsplash; sumber menyebut Sukawana, Bandung, Jawa Barat.
- Halaman: https://unsplash.com/photos/lush-green-tea-plantation-on-a-misty-hillside-3-ToKwOkBp4
- URL unduhan persis: https://images.unsplash.com/photo-1759147833468-4f03d60bfff3?fm=jpg&fit=max&w=1800&q=85
- Foto sebelumnya di property-4 dipindahkan agar kategori seed sesuai. Unduhan awal HTTP 200.
- Hasil: JPEG, **1400 × 933 px**, 192628 bytes; decode penuh diverifikasi ulang.
- Penggunaan: ilustrasi demo, bukan kebun aktual di Mappi.

## public/images/property-6.jpg

- Kategori: Sawah — sawah terasering (ilustrasi).
- Kredit: Wietse Jongsma / Unsplash; sumber menyebut Sapa, Vietnam.
- Halaman: https://unsplash.com/photos/terraced-rice-fields-with-small-houses-dot-the-landscape-gwxITBKRiZQ
- URL unduhan persis: https://images.unsplash.com/photo-1752127388106-fc3a0595f5b6?fm=jpg&fit=max&w=1800&q=85
- Foto sebelumnya di property-5 dipindahkan agar kategori seed sesuai. Unduhan awal HTTP 200.
- Hasil: JPEG, **1400 × 933 px**, 403193 bytes; decode penuh diverifikasi ulang.
- Penggunaan: ilustrasi demo, bukan sawah aktual di Tanah Miring.

Pemetaan script mengikuti urutan kategori seed: Tanah, Rumah, Ruko, Bangunan, Kebun, Sawah. Foto rumah tetap ilustrasi vila dan bukan rumah aktual di Kelapa Lima. Semua ilustrasi wajib diganti dengan foto objek berizin sebelum publikasi listing nyata.
