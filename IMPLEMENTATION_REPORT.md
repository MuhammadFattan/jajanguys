# Laporan Implementasi Keamanan, Privasi, dan Aksesibilitas

Tanggal: 3 Desember 2026

## Ringkasan status

Status menggunakan klasifikasi: COMPLETED, PARTIALLY COMPLETED, REQUIRES MANUAL CONFIGURATION, REQUIRES LEGAL REVIEW, atau NOT IMPLEMENTED.

## Files created

- COMPLETED: `app/privacy/page.jsx`
- COMPLETED: `app/terms/page.jsx`
- COMPLETED: `app/refund-policy/page.jsx`
- COMPLETED: `app/cookie-policy/page.jsx`
- COMPLETED: `app/account/page.jsx`
- COMPLETED: `components/CookieConsent.jsx`
- COMPLETED: `app/api/privacy/consent/route.js`
- COMPLETED: `app/api/account/delete/route.js`
- COMPLETED: `supabase/migrations/20261203120000_privacy_consent_account_deletion.sql`
- COMPLETED: `ASSET_LICENSES.md`
- COMPLETED: `IMPLEMENTATION_REPORT.md`

## Files modified

- COMPLETED: `app/signup/page.jsx` — persetujuan wajib, konfirmasi usia, dan persetujuan pemasaran opsional.
- COMPLETED: `context/StoreContext.jsx` — metadata persetujuan dan validasi persetujuan checkout.
- COMPLETED: `app/checkout/page.jsx` — persetujuan ringkasan pesanan dan total tanpa biaya tersembunyi.
- COMPLETED: `components/GlobalChrome.jsx` — skip link, cookie settings, dan tautan kebijakan footer.
- COMPLETED: `components/Navbar.jsx` — tautan profil pengguna ke pengaturan akun.
- COMPLETED: `components/OrderDetail.jsx` — penjelasan rating dari pesanan selesai dan satu kali.
- COMPLETED: `app/globals.css` — style kebijakan, cookie, akun, consent, dan skip link.
- COMPLETED: `README.md` — migrasi baru dan urutan setup.
- COMPLETED: `package.json` dan lockfile — dependensi analitik tidak digunakan dihapus.

## Features successfully implemented

- COMPLETED: Halaman Privasi, Ketentuan, Pembatalan/Refund, dan Cookie.
- COMPLETED: Banner cookie Accept All, Reject Optional, Customize, tarik kembali, dan pengaturan footer.
- COMPLETED: Cookie consent disimpan sebagai cookie sesi server dengan Path, SameSite, expiry, dan Secure pada HTTPS serta dicerminkan pada penyimpanan browser.
- COMPLETED: Konfirmasi usia minimal 13, persetujuan kebijakan wajib, dan pemasaran opsional yang tidak dicentang.
- COMPLETED: Persetujuan checkout wajib dan dicatat ke database pada pembuatan pesanan.
- COMPLETED: Penghapusan akun melalui password re-authentication, RPC server-side, penghapusan langganan push/matriks pengguna, penganoniman pesanan, penutupan kantin pemilik, dan penghapusan auth user.
- COMPLETED: Pengaturan akun dan penonaktifan push/unsubscribe.
- COMPLETED: Skip-to-content, dialog consent, label checkbox, serta label aksi dasar.
- COMPLETED: Ringkasan checkout menampilkan total akhir dan menolak pesanan jika persetujuan/total tidak sah.
- COMPLETED: Penanda verified purchase pada rating sudah dibatasi oleh RPC pesanan berstatus Selesai.

## Security issues discovered and resolved

- COMPLETED: Pesanan sekarang menolak persetujuan checkout palsu atau tidak ada pada RPC.
- COMPLETED: Persetujuan signup dicatat melalui metadata trigger.
- COMPLETED: Penghapusan akun tidak dapat dipanggil tanpa sesi bearer valid.
- COMPLETED: Penghapusan akun menggunakan service-role hanya di server route.
- COMPLETED: Dependensi `@vercel/analytics` yang tidak digunakan dihapus.
- PARTIALLY COMPLETED: Audit RLS dan endpoint masih memerlukan pengujian pada instance Supabase aktual.

## Database migrations required

- REQUIRES MANUAL CONFIGURATION: Jalankan `20261203120000_privacy_consent_account_deletion.sql` setelah seluruh migrasi sebelumnya.
- Migrasi menambah tabel consent_records, mengubah FK pesanan/pemilik untuk mendukung penghapusan, menambah RPC delete_my_account, dan memperketat place_order.

## Environment variables/configuration changes

- REQUIRES MANUAL CONFIGURATION: Konfigurasikan `SUPABASE_SECRET_KEY` atau `SUPABASE_SERVICE_ROLE_KEY` untuk route penghapusan akun.
- REQUIRES MANUAL CONFIGURATION: Konfigurasikan `NEXT_PUBLIC_SITE_URL` agar cookie Secure aktif pada HTTPS.
- Tidak ada variabel baru untuk cookie; variabel lama tetap diperlukan untuk Supabase dan push.

## Third-party services requiring manual configuration

- REQUIRES MANUAL CONFIGURATION: Supabase RLS dan SQL migration.
- REQUIRES MANUAL CONFIGURATION: SMTP/email untuk notifikasi serta prosedur unsubscribe yang ada pada aplikasi push.
- REQUIRES MANUAL CONFIGURATION: Firebase/Google atau penyedia Web Push/VAPID.
- REQUIRES MANUAL CONFIGURATION: Penyedia hosting untuk Domain/Cookie Secure.

## Legal/business information requiring confirmation

- REQUIRES LEGAL REVIEW: Nama operator, alamat, email privasi/dukungan, jam operasional, identitas usaha, dan yurisdiksi.
- REQUIRES LEGAL REVIEW: Batas usia aktual untuk yurisdiksi kampus.
- REQUIRES LEGAL REVIEW: Masa retensi transaksi dan kewajiban pembukuan.
- REQUIRES LEGAL REVIEW: Ketentuan refund, dispute resolution, applicable law, serta consent language.
- REQUIRES LEGAL REVIEW: Lisensi aset visual dan gambar yang sudah ada atau diunggah.

## Features not fully implemented

- PARTIALLY COMPLETED: Penjaminan data export lengkap. Tidak ada halaman export otomatis; permintaan dapat diproses melalui dukungan setelah verifikasi.
- PARTIALLY COMPLETED: Focus trap pada modal global belum sepenuhnya ditulis. Modal saat ini menangani Escape dan backdrop tetapi tidak mengunci tab.
- NOT IMPLEMENTED: Analytics tetap tidak diaktifkan, sehingga tidak ada SDK pelacakan untuk dikendalikan saat ini.
- NOT IMPLEMENTED: Email marketing tidak ada; karena itu mekanisme unsubscribe khusus pemasaran email tidak tersedia. Push dapat dinonaktifkan pengguna.
- NOT IMPLEMENTED: Proses refund otomatis karena aplikasi tidak memakai payment gateway.
- NOT IMPLEMENTED: Pemeriksaan lisensi sumber eksternal tidak dapat dipastikan tanpa bukti lisensi pemilik aset.

## Test results and remaining risks

- COMPLETED: `npm run build` berhasil; 41 halaman/route diproses.
- COMPLETED: `npm audit --omit=dev` menghasilkan 0 vulnerabilitas produksi.
- COMPLETED: Penghapusan dependency analitik.
- PARTIALLY COMPLETED: Pengujian E2E, keyboard-only, dan instance Supabase masih diperlukan.
- Remaining: Jalankan migration pada database; ujicoba delete student/owner; ujicoba persetujuan consent; periksa RLS; validasi warna/focus dan modal; selesaikan placeholder legal dan lisensi.
- Final risk: Dokumen ini bukan sertifikasi kepatuhan dan belum dinyatakan sebagai nasihat hukum.
