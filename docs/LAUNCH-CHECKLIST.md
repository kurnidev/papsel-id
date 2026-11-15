# PAPSEL.ID — release gates

Status dokumen: checklist, bukan klaim kelulusan.

## Konfigurasi wajib sebelum produksi
- [ ] PostgreSQL terkelola DATABASE_URL, akun DB least privilege, backup dan uji restore.
- [ ] DOMAIN/SITE_URL HTTPS resmi PAPSEL.ID; canonical dan reset URL sesuai domain.
- [ ] Buat super administrator dengan CLI lokal, tanpa kredensial default; simpan rahasia di secret manager.
- [ ] Konfigurasi kontak WhatsApp dan email resmi di admin, jangan menggunakan nomor rekaan.
- [ ] Konfigurasi layanan email/reset password; uji pengiriman, kedaluwarsa dan penggunaan token satu kali. Jangan nyatakan email terkirim bila integrasi belum aktif.
- [ ] Penyimpanan dokumen privat persisten, otorisasi unduh owner/admin, antivirus/quarantine bila produksi multi-user.
- [ ] Foto properti asli, hak publikasi dan data lokasi ditinjau. Data demo dan foto ilustrasi tidak dianggap iklan nyata.
- [ ] Tinjauan hukum Indonesia atas privasi, syarat, retensi dan proses verifikasi identitas.
- [ ] Prosedur moderator, pemisahan persetujuan/publikasi, catatan audit dan alur inquiry disepakati.
- [ ] Monetisasi tetap nonaktif sampai paket, gateway, webhook terverifikasi, akuntansi dan kebijakan refund tersedia.
- [ ] Rate limit terdistribusi untuk deployment multi-instance, monitoring, alert, rotasi secret dan kebijakan session.
- [ ] Audit akses dokumen, suspended user, account deletion, dan penghapusan/retensi data.
- [ ] Konfigurasi kebijakan tile OpenStreetMap untuk trafik produksi dan provider yang sesuai.

## QA penerimaan
- [ ] Registrasi/login/logout/reset password, cookie HttpOnly dan sesi dicabut.
- [ ] Tolak CSRF/cross-origin, IDOR akun lain, mutasi non-admin, dan privilege escalation.
- [ ] Buat/edit/draft/submit iklan, upload magic bytes, privasi dokumen, validasi kategori.
- [ ] Submitted tidak terlihat publik; approve saja belum publish; publish hanya moderator berwenang dan tercatat.
- [ ] Search/filter/sort/pagination query database, grid/list/map dan halaman detail/404.
- [ ] Favorit idempotent, inquiry terpusat tanpa kontak pemasang, laporan listing dan tiket bantuan.
- [ ] Verifikasi akun hanya melalui admin, tidak berarti verifikasi legal properti.
- [ ] Dashboard scoped ke akun; analitik dari event nyata dan tanpa identitas pengunjung individual.
- [ ] CSV tahan formula injection, XLSX/PDF valid, filter tanggal konsisten, laporan revenue disembunyikan tanpa pembayaran nyata.
- [ ] Desktop/mobile diuji visual; keyboard, form label, dialog konfirmasi dan empty/error state.
- [ ] Build produksi, typecheck, automated tests, audit dependency dan console/server error.
- [ ] SEO hanya properti publik aktif; sitemap/robots/canonical/metadata benar; tidak mengindeks admin atau dokumen.

Lingkungan lokal PGlite tidak memverifikasi konektivitas PostgreSQL eksternal, SMTP/WhatsApp, object storage remote, CDN, TLS, backup, atau deployment. Uji staging terpisah wajib.
