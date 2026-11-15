# Security review gates — design review, not runtime verification

Review desain menemukan batas yang wajib ditegaskan. Daftar ini bukan bukti bahwa implementasi telah lulus.

## Permission policy
- Semua action default-deny; periksa role, suspension dan kepemilikan di server setiap request.
- Moderator hanya moderasi listing/verifikasi dan inquiry yang diizinkan, bukan users/settings/global logs.
- Admin tidak dapat mengangkat super_admin; super_admin terakhir dilindungi.
- Public DTO hanya allowlist, bukan serialisasi row. Tidak ada phone/email pemasang, private documents, hash password/session/reset, internal notes atau private settings.
- Inquiry PII admin/operator saja secara default; advertiser menerima ringkasan/status tanpa kontak personal pengunjung kecuali forwarding terdokumentasi secara eksplisit.

## Test targets
1. Mutasi role=super_admin, ownerId, status=published, verified dan featured dari user biasa ditolak/diabaikan aman.
2. Session suspended/demoted diperiksa terhadap DB terkini; reset token expired/reuse dan sesi akun lain ditolak.
3. Cross-origin, Origin null/hilang, multipart cross-origin dan action tidak dikenal ditolak.
4. Bootstrap/dashboard/admin/preview/document/export private no-store; tidak bocor lewat cache HTML/RSC/metadata.
5. Upload A tidak dapat dibaca/dilampirkan oleh B; validate kind, magic bytes, ukuran/count, opaque filename; SVG/HTML aktif ditolak.
6. Draft/rejected tidak publik. Edit published kembali review; duplicate draft; activate tidak melewati approval. Publish/edit bersamaan aman secara transaksi.
7. Inquiry untuk draft/rejected/nonexistent ditolak, contact pemasang tidak pernah terekspos, visitor PII/notes tidak masuk dashboard advertiser.
8. Export scoped, enum/date divalidasi, formula injection CSV/XLSX dinetralisasi, PDF tidak membuka file/URL arbitrary.
9. Production tanpa DATABASE_URL gagal tertutup; seed eksplisit, tidak otomatis; demo berlabel dan tidak mempunyai statistik rekaan.
10. Revenue tetap ditolak tanpa pembayaran nyata meskipun toggle monetisasi dimanipulasi.

## Deployment limitations to resolve
- Single-process rate limiting tidak cukup untuk multi-instance; gunakan shared store dan trusted proxy policy.
- Foto draft yang berada di public/uploads dapat diakses lewat URL walaupun listing belum publik: jika kerahasiaan foto prapublikasi diwajibkan, gunakan staging storage private dan promosi saat publish.
- Dokumen privat memerlukan persistent volume/object storage, malware scanning/quarantine dan retensi yang disetujui.
- Analitik tidak boleh memperlakukan sessionId dari client sebagai identitas pengunjung terverifikasi atau menyimpan IP mentah.
