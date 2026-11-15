# Arsitektur PAPSEL.ID

## Keputusan produk
PAPSEL.ID menyediakan publikasi dan informasi iklan. Tidak ada pembelian properti otomatis, escrow, atau negosiasi/transaksi buyer-to-seller. Inquiry awal masuk ke platform. Badge agen hanya terkait review identitas, bukan validasi hak tanah. Keputusan final pada FINAL-BUSINESS-DECISIONS.md mengungguli referensi visual.

## Batas aplikasi
- Public App Router: discovery, detail, peta, informasi, legal, direktori agen dan autentikasi.
- User application: iklan pribadi, favorit, riwayat inquiry, analitik dan pengaturan akun.
- Admin application: moderasi, inquiry terpusat, verifikasi, lokasi, CMS dan konfigurasi.
- Transport API: GET read endpoints dan POST dispatcher ber-schema per action. Otorisasi per resource dijalankan server-side; UI bukan security boundary.
- Domain: akun/sesi, listing/media, moderasi/audit, inquiry, agen, notifikasi, analitik/laporan, konfigurasi. Paket/pembayaran hanya fondasi; tidak ada alur pembayaran semu.

## Runtime dan database
Next.js/React/TypeScript. PostgreSQL produksi melalui DATABASE_URL. PGlite merupakan engine PostgreSQL embedded untuk lokal saat layanan PostgreSQL/Docker tidak tersedia; migrasi SQL yang sama dijalankan, bukan mock data layer. Mode produksi harus menolak fallback tanpa DATABASE_URL.

Data demo disiapkan hanya lewat seed eksplisit, diberi flag demo dan foto ilustrasi. Tidak ada seed view/inquiry/favorit untuk membuat statistik tampak ramai. Angka dashboard harus berasal dari record nyata, termasuk kegiatan pengujian jika memakai database pengembangan yang sama.

## Penyimpanan
Logo sumber disalin tanpa perubahan ke public/brand/logo.png. Foto demo lokal di public/images. Upload properti dan dokumen mempunyai kebijakan berbeda: dokumen di luar public dan unduhan berotorisasi. Deployment filesystem memerlukan volume persisten; deployment multi-instance memerlukan shared/object storage. Penyimpanan lokal saja bukan bukti kesiapan cloud.

## Identitas dan izin
Session opaque acak disimpan dalam bentuk hash, cookie HttpOnly/SameSite dan Secure pada HTTPS produksi. Password di-hash. Validasi payload, parameterized SQL, CSRF origin, pembatasan request sensitif dan audit tindakan penting wajib. Data publik memakai DTO allowlist. Internal notes inquiry dan dokumen bukan data publik.

Role minimum user/advertiser/agent dan moderator/admin/super_admin. Permission granular, kepemilikan serta suspension harus diperiksa di setiap mutasi. Super administrator tidak dapat dibuat oleh registrasi publik. CLI bootstrap tidak memakai password default.

## Integrasi
Kontak resmi dikelola administrator, tidak direka. WhatsApp hanya diarahkan ke nomor resmi yang terkonfigurasi. Form inquiry tetap terpusat. Email/password reset memerlukan transport terkonfigurasi; keberhasilan penyimpanan record tidak berarti notifikasi eksternal telah terkirim.

## Verifikasi release
Lihat LAUNCH-CHECKLIST.md dan SECURITY-REVIEW-GATES.md. Local test bukan verifikasi SMTP, remote PostgreSQL, TLS, backup, remote storage atau deployment. Hasil build/test aktual harus dilaporkan terpisah dari feature checklist dan keterbatasan konfigurasi.
