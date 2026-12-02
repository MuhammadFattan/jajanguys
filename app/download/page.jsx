import DownloadClient from "./DownloadClient";

const release = {
  hasApk: true,
  version: "Android",
  name: "JajanGuys",
  downloadUrl: "/download/jajanguys.apk",
  fileName: "jajanguys.apk",
  body: `# Update dan Penyempurnaan Fitur JajanGuys

Melakukan pengembangan dan penyempurnaan aplikasi JajanGuys dengan berfokus pada peningkatan fungsionalitas, pengalaman pengguna, dan stabilitas sistem. Pembaruan mencakup perbaikan sistem notifikasi real-time, fitur pembatalan pesanan, validasi formulir, serta pengelolaan data yang lebih fleksibel.

Pengembangan juga mencakup penambahan fitur FAQ, kritik dan saran, rating UMKM dan produk, serta pengurutan berdasarkan penilaian pelanggan. Selain itu, dilakukan optimalisasi sinkronisasi data menggunakan Supabase Realtime, penyempurnaan tampilan dashboard pemilik kantin, dan perubahan alur login agar pemilik kantin langsung diarahkan ke halaman dashboard.

Seluruh perubahan diterapkan dengan mempertahankan struktur dan fitur aplikasi yang sudah tersedia, serta memperhatikan integrasi Supabase, keamanan data melalui Row Level Security (RLS), dan kompatibilitas tampilan pada perangkat desktop maupun mobile.

**Tujuan utama:** Meningkatkan kualitas JajanGuys menjadi sistem pemesanan kantin yang lebih interaktif, responsif, informatif, aman, dan nyaman digunakan oleh pelanggan, pemilik kantin, maupun admin.`,
};

export default function DownloadPage() {
  return <DownloadClient release={release} />;
}
