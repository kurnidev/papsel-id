# PAPSEL.ID

Gerbang Properti Papua Selatan. Platform publikasi dan informasi properti, bukan broker, pemilik properti, atau perantara transaksi.

## Menjalankan lokal

```bash
npm install
APP_URL=http://127.0.0.1:3003 node.exe node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3003
```

Buka **http://127.0.0.1:3003**. Port 3001 pada lingkungan ini ternyata dipakai proyek `Web Jual Tanah`; jangan menganggap server dengan judul PAPSEL.ID adalah proyek ini. Verifikasi folder proses sebelum QA. APP_URL harus sama persis dengan origin browser supaya CSRF tidak menolak formulir. Gunakan `node` sebagai pengganti `node.exe` pada Linux/macOS.

Lokal menggunakan PGlite PostgreSQL persisten di `.data/papsel` bila DATABASE_URL tidak tersedia. Migrasi diterapkan oleh database initializer. Jangan membuka direktori PGlite yang sama dari server dan CLI secara bersamaan: hentikan server sebelum seed/bootstrap/migrasi CLI. Database PostgreSQL eksternal mendukung banyak koneksi dan wajib untuk produksi.

## Data demo dan akun

```bash
npm run db:seed -- --demo
```

Seed eksplisit membuat iklan berlabel demo dengan foto ilustrasi, tanpa aktivitas/angka analitik rekaan. Akun demo dikunci dan tidak memiliki sandi bawaan. Untuk pengguna biasa buka `/daftar`.

Administrator dibuat hanya melalui CLI dengan variabel lingkungan `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimal 12 karakter), dan opsional `ADMIN_NAME`:

```bash
node.exe --import tsx scripts/bootstrap-admin.ts
```

Atur nilai secara privat sebelum perintah; jangan menaruh sandi ke source control. Akun lokal yang diminta pengguna sudah dibuat dan kredensial disampaikan terpisah di percakapan, tidak ditulis ke repository.

## Pengujian

```bash
npm run typecheck
npm test
node.exe --import tsx --test components/dashboard/dashboard.test.ts
BASE_URL=http://127.0.0.1:3003 node.exe node_modules/@playwright/test/cli.js test
npm audit
npm run build
```

QA penambahan lahan/sewa memakai salinan aplikasi dan database sementara, bukan data utama. Jalankan satu per satu (port 3002 harus kosong):

```bash
QA_SCRIPT=scripts/verify-land-rental.mjs node.exe scripts/verify-isolated-admin.mjs
QA_SCRIPT=scripts/verify-land-workflows.mjs node.exe scripts/verify-isolated-admin.mjs
```

Tes backend memakai PostgreSQL PGlite nyata, bukan respons database sintetis. Tes browser menggunakan Microsoft Edge terpasang. Browser test membuat akun/tiket/aktivitas nyata di database pengembangan; jangan jalankan terhadap produksi. QA admin opsional memakai `QA_ADMIN_EMAIL`, `QA_ADMIN_PASSWORD` lalu `node.exe scripts/verify-admin-ui.mjs`.

## Fitur dan batas

- Bahasa antarmuka **Indonesia / English** dan tema **Terang / Gelap / Otomatis (Sistem)** dikelola secara global. Pilihan draft diterapkan setelah **Simpan Perubahan**; **Batal** mengembalikan pilihan yang tersimpan. Preferensi pengunjung disimpan terpisah dari akun; pengaturan notifikasi, pencarian, privasi dan data akun tetap dipertahankan. Lihat `docs/GLOBAL-PREFERENCES.md`.

- Discovery, filter SQL, detail SSR, peta OSM, legal, auth, direktori agen.
- Dashboard pengguna, iklan lima langkah, media, favorit, inquiry, verifikasi dan pengaturan.
- Admin terpisah, moderasi approve/publish, inquiry terpusat, pengguna, lokasi, CMS dan audit.
- Dokumen privat, role/owner authorization, cookie session, validasi, rate limiting lokal, export CSV/XLSX/PDF.
- Jual/sewa dengan harga penawaran total/per m²/per hektare, periode sewa, deposit, minimum durasi, ketersediaan dan status disewa. Angka harga tidak otomatis dikalikan menjadi total transaksi.
- Detail lahan/pertanian dan pengungkapan legal dari pemasang, koordinat publik perkiraan, serta batas lahan ilustratif (bukan hasil survei hukum). Titik temu survei tidak ditampilkan publik.
- Masa berlaku iklan baru 90 hari, konfirmasi ulang tanpa melewati moderasi, perbandingan hingga tiga properti, pencarian tersimpan dan koordinasi survei melalui admin.
- Kecocokan pencarian diperbarui saat panel akun dibuka/dimuat ulang; pemberitahuan dalam akun saja, bukan email atau scheduler latar belakang yang sudah terpasang.
- Monetisasi/pembayaran tidak diimplementasikan sebagai simulasi. Konfigurasi kontak resmi dan pengiriman email memerlukan layanan nyata. Tidak ada klaim email terkirim jika integrasi kosong.

Belum merupakan verifikasi produksi: remote PostgreSQL, SMTP/HTTP email delivery, WhatsApp, durable object storage, backup/restore, malware scanning, multi-instance distributed rate limiting, domain/TLS dan deployment harus diuji di staging. Analitik pengunjung bersifat perkiraan; metrik lanjutan tidak boleh diperlakukan sebagai identitas atau lokasi pengunjung terverifikasi.

## Dokumen
- [Arsitektur](docs/ARCHITECTURE.md)
- [Backend dan konfigurasi](docs/BACKEND.md)
- [Kontrak fitur lahan/sewa](docs/LAND-RENTAL-IMPLEMENTATION.md)
- [Operasional produksi dan backup/restore](docs/PRODUCTION-OPERATIONS.md)
- [Checklist peluncuran](docs/LAUNCH-CHECKLIST.md)
- [Gate keamanan](docs/SECURITY-REVIEW-GATES.md)
- [Sumber foto demo](docs/PHOTO-SOURCES.md)
- [Brand](docs/BRAND-ASSETS.md) dan [font](docs/FONT-SOURCES.md)
- [Brief](docs/MASTER-BRIEF.md) dan [keputusan bisnis final](docs/FINAL-BUSINESS-DECISIONS.md)
