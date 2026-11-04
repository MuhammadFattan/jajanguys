# JajanGuys — Pemesanan Kantin Kampus

Marketplace kantin kampus berbasis Next.js. Katalog, akun, pemilik, dan pesanan disimpan di Supabase; kata sandi ditangani Supabase Auth. Keranjang saja yang disimpan di perangkat pengguna.

## Prasyarat

- Node.js 20.9 atau lebih baru
- Proyek Supabase
- Email provider/SMTP yang telah dikonfigurasi untuk autentikasi dan undangan pemilik

## Menyiapkan Supabase

1. Buat proyek Supabase baru.
2. Jalankan seluruh isi [`supabase/schema.sql`](./supabase/schema.sql) sekali melalui SQL Editor proyek.
3. Di **Authentication → URL Configuration**, set **Site URL** ke URL aplikasi dan tambahkan URL `/login` serta `/reset-password` sebagai redirect yang diizinkan.
4. Di pengaturan Authentication, atur konfirmasi email dan SMTP sesuai kebutuhan produksi. Untuk produksi, gunakan SMTP yang terverifikasi, bukan layanan email uji bawaan.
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
SUPABASE_SECRET_KEY=your-supabase-secret-key
```

Di Vercel, tambahkan variabel yang sama pada **Project → Settings → Environment Variables**. Pastikan dua variabel `NEXT_PUBLIC_*` diaktifkan untuk environment yang digunakan (Production dan/atau Preview); aktifkan `SUPABASE_SECRET_KEY` hanya untuk environment server yang memerlukan undangan pemilik. Setelah mengubah variabel, lakukan redeploy agar build Next.js memakai nilai terbaru. `.env.local` tidak boleh di-commit.

## Menjalankan

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Untuk production, jalankan `npm run build` lalu `npm run start`, atau deploy ke hosting yang menjalankan Next.js server (misalnya Vercel atau Node.js). Aplikasi menggunakan Route Handler untuk undangan akun; static export tidak didukung.

## Alur akun dan pesanan

- Mahasiswa/staf membuat akun dengan email dan kata sandi. Jika konfirmasi email aktif, akun harus mengonfirmasi tautan email sebelum masuk. Pemulihan kata sandi tersedia dari halaman masuk.
- Pemilik mendaftar melalui `/signup`; data kantin menunggu keputusan admin. Admin dapat mengundang pemilik melalui dashboard, dan tautan undangan dikirim lewat email.
- Admin awal harus disiapkan langsung di Supabase seperti langkah di atas. Pendaftaran publik tidak dapat membuat akun admin.
- Produk hanya dapat dikelola pemilik kantin yang terhubung; RLS Supabase membatasi akses meskipun endpoint dipanggil di luar UI.
- Pembeli membuat pesanan untuk diambil langsung di kantin. Harga dan ketersediaan diperiksa kembali di database, total dihitung server-side, dan perubahan status pesanan divalidasi server-side.

## Cakupan layanan

Aplikasi menangani katalog, akun, verifikasi pemilik, dan pemesanan pickup. Pembayaran online, pengantaran/kurir, refund, unggah foto produk, dan notifikasi push belum disediakan. Pembayaran pesanan dilakukan sesuai kesepakatan langsung dengan kantin.

Tidak ada data awal atau akun contoh yang dimuat otomatis. Kantin serta menu mulai ditampilkan setelah pemilik mendaftar, disetujui admin, dan menambahkan produk.
