# Bahasa Indonesia dan tampilan Terang

> Arsip keputusan terdahulu, bukan spesifikasi aktif. Permintaan terbaru mengaktifkan kembali sistem bahasa `id/en` dan tema `light/dark/system` secara global. Lihat `GLOBAL-PREFERENCES.md`. Hasil pengujian di bawah hanya berlaku pada versi fixed-display terdahulu.

## Keputusan
Fitur multilingual dan tema dinamis dibatalkan. PAPSEL.ID hanya menggunakan Bahasa Indonesia dan tampilan Terang (Light). Desain utama publik/dashboard/admin tetap dipertahankan.

## Implementasi
- Root HTML tetap `lang="id"`; CSS global menetapkan `color-scheme: light` termasuk ketika perangkat meminta tema gelap.
- Provider preferensi tampilan, inisialisasi cookie/localStorage, dictionary English, pemilih bahasa/tema dan stylesheet dark dihapus.
- Pengaturan tetap memiliki profil, keamanan, notifikasi, preferensi pencarian, privasi, verifikasi dan paket. Tampilan & Bahasa menjadi informasi tetap tanpa dropdown atau tombol simpan yang tidak diperlukan.
- Pemformatan bersama ada di `lib/format.ts`: locale `id-ID`, mata uang IDR, zona waktu Asia/Jayapura.
- Pesan backend, notifikasi baru dan laporan tidak mengikuti nilai bahasa lama.
- `updatePreferences` tetap digunakan untuk notifikasi, pencarian dan privasi. Bahasa/tema yang dibatalkan tidak bisa diaktifkan melalui API.

## Keamanan data
Tidak ada migrasi/skema atau data pengguna yang dihapus. Seluruh migrasi tetap dipertahankan. Nilai lama bahasa/tema yang sudah tersimpan tidak lagi mengendalikan UI. Notifikasi historis tidak ditulis ulang. Tidak ada dependency khusus i18n/theme yang perlu dihapus dari manifest.

## Verifikasi ulang
Jalankan `npm run typecheck`, `npm test`, `npm run build`, suite Playwright terhadap port 3001 dan `node.exe scripts/verify-fixed-display.mjs`. Script tambahan `scripts/verify-isolated-admin.mjs` menggunakan salinan sumber dan database sementara untuk memeriksa admin tanpa mengubah akun/data pengguna di database utama.

## Hasil pemeriksaan aktual
- Typecheck: lulus.
- `npm test`: 33 lulus, 0 gagal, termasuk CMS dan regresi keamanan/privasi.
- Build produksi Next.js: lulus.
- Browser Edge, lingkungan terisolasi: 9 halaman admin beserta API lulus tanpa error JavaScript.
- Browser Edge, lingkungan terisolasi: 41 navigasi publik/detail/dashboard/pengaturan lulus; viewport 1440, 1024, 768, 390 tanpa overflow pada halaman yang diuji. Registrasi, login/logout, isi properti tetap, cookie/storage lama diabaikan dan panel informasi tanpa pemilih terverifikasi.
- Server utama port 3001: 15 halaman publik HTTP 200, Bahasa Indonesia/Light meskipun perangkat dark, tanpa error JavaScript.
- Batas operasi: konfigurasi origin server utama belum diperbaiki karena restart belum diizinkan. Tes login/dashboard/admin di atas menggunakan server/database sementara dengan origin yang benar, bukan bukti alur login server utama telah diperbaiki.
