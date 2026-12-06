# JajanGuys — Pemesanan Kantin Kampus

Marketplace kantin kampus berbasis Next.js. Katalog, akun, pemilik, dan pesanan disimpan di Supabase; kata sandi ditangani Supabase Auth. Keranjang saja yang disimpan di perangkat pengguna.

## Prasyarat

- Node.js 20.9 atau lebih baru
- Proyek Supabase
- Email provider/SMTP dan kunci VAPID untuk Web Push

## Menyiapkan Supabase

1. Buat proyek Supabase baru.
2. Jalankan migrasi berikut secara berurutan melalui SQL Editor:
   [`20261118121220_initial_schema.sql`](./supabase/migrations/20261118121220_initial_schema.sql),
   [`20261118194500_payments_phone_otp_notifications.sql`](./supabase/migrations/20261118194500_payments_phone_otp_notifications.sql),
   [`20261119090000_whatsapp_otp.sql`](./supabase/migrations/20261119090000_whatsapp_otp.sql),
   [`20261121030000_whatsapp_otp_email_binding.sql`](./supabase/migrations/20261121030000_whatsapp_otp_email_binding.sql),
   [`20261121100000_web_push_subscriptions.sql`](./supabase/migrations/20261121100000_web_push_subscriptions.sql),
   [`20261122190000_disable_signup_phone_otp.sql`](./supabase/migrations/20261122190000_disable_signup_phone_otp.sql),
   [`20261123210000_product_images.sql`](./supabase/migrations/20261123210000_product_images.sql),
   [`20261123220000_product_images_rls_fix.sql`](./supabase/migrations/20261123220000_product_images_rls_fix.sql),
   [`20261124060000_canteen_profile_images.sql`](./supabase/migrations/20261124060000_canteen_profile_images.sql),
   [`20261124210000_realtime_feedback_ratings.sql`](./supabase/migrations/20261124210000_realtime_feedback_ratings.sql),
   [`20261124211500_push_idempotency_history.sql`](./supabase/migrations/20261124211500_push_idempotency_history.sql),
   [`20261125060000_web_push_subscription_shape_check.sql`](./supabase/migrations/20261125060000_web_push_subscription_shape_check.sql),
   [`20261125060100_web_push_events_no_devices_status.sql`](./supabase/migrations/20261125060100_web_push_events_no_devices_status.sql),
   [`20261129100000_tabel_and_integration_server.sql`](./supabase/migrations/20261129100000_tabel_and_integration_server.sql),
   dan [`20261203120000_privacy_consent_account_deletion.sql`](./supabase/migrations/20261203120000_privacy_consent_account_deletion.sql).
3. Di **Authentication → URL Configuration**, set **Site URL** ke `https://jajanguys.vercel.app` dan tambahkan `https://jajanguys.vercel.app/login` serta `https://jajanguys.vercel.app/reset-password` sebagai redirect yang diizinkan. Pastikan template konfirmasi email menggunakan tautan `{{ .ConfirmationURL }}` agar Supabase meneruskan pengguna ke URL callback tersebut.
4. Di pengaturan Authentication, atur konfirmasi email dan SMTP sesuai kebutuhan produksi. Pembatasan pengiriman email bawaan Supabase dapat menyebabkan `Email rate limit exceeded`, terutama jika banyak pendaftaran/percobaan dalam waktu singkat. Gunakan SMTP khusus yang sudah terverifikasi dan naikkan batas pengiriman yang tersedia di pengaturan Supabase; pembatas tersebut tidak dapat dinaikkan dari kode aplikasi.
5. Daftarkan akun admin awal melalui pendaftaran aplikasi. Setelah akun tercatat di Supabase, ubah role akun tersebut dari SQL Editor:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id
     from auth.users
     where email = lower('admin@domain-kampus.ac.id')
   );
   ```

   Ganti alamat email contoh dengan alamat admin sebenarnya. Jangan berikan akses admin melalui metadata pendaftaran.

## Environment

Isi `.env.local` dengan URL dan publishable key dari **Project Settings → API Keys**. Untuk undangan pemilik, set `SUPABASE_SECRET_KEY` dari halaman yang sama; key ini hanya digunakan server. `SUPABASE_SERVICE_ROLE_KEY` lama juga masih didukung. Jangan pernah memberi awalan `NEXT_PUBLIC_` pada secret/service-role key atau memasukkannya ke browser/repository.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
NEXT_PUBLIC_SITE_URL=https://jajanguys.vercel.app
SUPABASE_SECRET_KEY=your-supabase-secret-key
NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY=your-vapid-public-key
WEB_PUSH_VAPID_PRIVATE_KEY=your-vapid-private-key
WEB_PUSH_VAPID_SUBJECT=mailto:admin@example.com
```

Verifikasi nomor HP dengan OTP sedang dinonaktifkan sementara; pendaftaran hanya memerlukan nomor telepon sebagai data kontak. Untuk Web Push, buat pasangan kunci VAPID dengan `npx web-push generate-vapid-keys`; public key harus sama pada variabel server dan `NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY`, sedangkan private key dan subject hanya digunakan di server. Jangan beri awalan `NEXT_PUBLIC_` pada private key atau Supabase secret.

Di Vercel, tambahkan variabel environment yang diperlukan pada **Project → Settings → Environment Variables**. Pastikan `NEXT_PUBLIC_*` diaktifkan untuk environment yang digunakan (Production dan/atau Preview); secret Supabase dan VAPID hanya digunakan di server. Setelah mengubah variabel, lakukan redeploy agar build Next.js memakai nilai terbaru. `.env.local` tidak boleh di-commit.

## Menjalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Untuk production, jalankan `npm run build` lalu `npm run start`, atau deploy ke hosting yang menjalankan Next.js server (misalnya Vercel atau Node.js). Web Push memerlukan HTTPS (localhost diizinkan saat pengembangan). Pembeli harus mengaktifkan notifikasi dari halaman riwayat pesanan; di iPhone/iPad, situs harus ditambahkan ke Home Screen untuk menerima Web Push. Aplikasi menggunakan Route Handler; static export tidak didukung.

## Alur akun dan pesanan

- Verifikasi nomor HP lewat OTP dinonaktifkan sementara. Pendaftar mengisi nomor telepon sebagai kontak; konfirmasi email Supabase tetap berlaku jika diaktifkan.
- Pemilik mendaftar melalui `/signup`; data kantin menunggu keputusan admin. Admin dapat mengundang pemilik melalui dashboard, dan tautan undangan dikirim lewat email.
- Pemilik dapat mengunggah dan mengganti foto produk saat menambah atau mengedit menu. Jalankan migrasi `20261123210000_product_images.sql` untuk menyiapkan penyimpanan foto produk.
- Admin awal harus disiapkan langsung di Supabase seperti langkah di atas. Pendaftaran publik tidak dapat membuat akun admin.
- Produk hanya dapat dikelola pemilik kantin yang terhubung; RLS Supabase membatasi akses meskipun endpoint dipanggil di luar UI.
- Pembeli dapat memilih bayar di tempat atau QRIS. Pemilik mengunggah QRIS dari profil kantin; untuk pembayaran QRIS, pembeli mengunduh/memindai QRIS lalu mengunggah screenshot bukti bayar sebelum kantin menerima pesanan. Bukti disimpan di bucket privat dan hanya dapat dilihat pembeli, pemilik kantin, dan admin.
- Harga dan ketersediaan diperiksa kembali di database, total dihitung server-side, dan perubahan status pesanan divalidasi server-side. Saat status berubah menjadi siap diambil, aplikasi mengirim Web Push ke perangkat pembeli yang berlangganan.
- Riwayat pelanggan dibaca dari Supabase dengan RLS yang membatasi pesanan ke akun pembuatnya. Notifikasi push yang sudah diaktifkan memakai Service Worker; penerimaan saat browser ditutup bergantung pada dukungan browser dan sistem operasi, sehingga perlu diuji pada perangkat target.

## Cakupan layanan

Aplikasi menangani katalog, akun, verifikasi pemilik, pemesanan pickup, pembayaran QRIS/manual dan di tempat, serta Web Push. Pembayaran QRIS diverifikasi pemilik secara manual berdasarkan screenshot; aplikasi belum memproses refund atau memakai payment gateway.

Tidak ada data awal atau akun contoh yang dimuat otomatis. Kantin serta menu mulai ditampilkan setelah pemilik mendaftar, disetujui admin, dan menambahkan produk.
