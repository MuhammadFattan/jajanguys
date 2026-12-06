import Link from "next/link";
import { PageHeading } from "@/components/ui";

export const metadata = {
  title: "Kebijakan Privasi | JajanGuys",
  description: "Informasi pengumpulan, penggunaan, penyimpanan, dan hak atas data pribadi di JajanGuys.",
};

export default function PrivacyPage() {
  return (
    <div className="page-container policy-page">
      <PageHeading eyebrow="Dokumen pengguna" title="Kebijakan Privasi" description="Efektif 3 Desember 2026 · Versi 1.0" />
      <article className="policy-card">
        <p>JajanGuys menerangkan perlakuan data pribadi berdasarkan fungsi aplikasi yang dapat diverifikasi dalam sistem. Jika terjadi perbedaan, penjelasan yang sebenarnya melalui pengaturan akun dan konfigurasi Supabase yang berlaku menjadi acuan operasional.</p>
        <h2>Data yang dikumpulkan</h2>
        <ul>
          <li>Identitas akun: nama, username, alamat email, nomor telepon, peran, dan status akun.</li>
          <li>Data usaha pemilik: nama kantin, lokasi, deskripsi, daftar produk yang diajukan, gambar publik, dan QRIS apabila diunggah.</li>
          <li>Data pesanan: nama pemesan, nomor telepon, catatan, item dan harga, status, metode pembayaran, serta bukti pembayaran QRIS.</li>
          <li>Data interaksi: rating pesanan, kritik/saran, langganan push, dan catatan persetujuan kebijakan.</li>
        </ul>
        <h2>Tujuan dan dasar pemrosesan</h2>
        <p>Data digunakan untuk menyediakan akun, autentikasi, pemrosesan pesanan, verifikasi pemilik, pelayanan pelanggan, notifikasi pesanan, pencegahan penyalahgunaan, serta kepatuhan pembukuan atau peraturan yang tetap berlaku. Dasar pemrosesan dapat mencakup pelaksanaan layanan, persetujuan pengguna, kepentingan sah, dan kewajiban hukum.</p>
        <h2>Penyimpanan dan perlindungan</h2>
        <p>Profil dan pesanan disimpan di Supabase dengan pengendalian akses berbasis peran dan Row Level Security. Bukti pembayaran disimpan dalam bucket privat. Gambar publik dibatasi tipe dan ukuran unggahan. Rahasia server tidak dimuat ke browser.</p>
        <h2>Retensi</h2>
        <p>Data akun aktif dipertahankan selama akun digunakan. Pesanan dan bukti pembukuan dipertahankan sesuai kebutuhan operasional dan kewajiban yang dikonfirmasi pemilik bisnis. Data pengaturan notifikasi dan persetujuan dapat diperbarui atau ditarik oleh pengguna. Penghapusan akun menghapus atau menganonimkan data pribadi yang tersedia, kecuali catatan transaksi yang wajib dipertahankan.</p>
        <h2>Pemroses dan pemindahan pihak ketiga</h2>
        <ul>
          <li>Supabase untuk autentikasi, basis data, penyimpanan, dan notifikasi server.</li>
          <li>Firebase/Google atau penyedia push yang dikonfigurasi untuk pengiriman notifikasi push.</li>
          <li>Layanan hosting dan email SMTP sesuai konfigurasi deployment.</li>
        </ul>
        <p>Daftar penyedia aktual dan masa retensi wajib ditinjau dan dilengkapi oleh operator sebelum produksi.</p>
        <h2>Berbagi dan pengungkapan</h2>
        <p>Nama, nomor telepon, pesanan, dan bukti pembayaran dapat diproses oleh pemilik kantin terkait serta admin yang membutuhkan untuk melayani pesanan. Data dapat diungkap bila diwajibkan hukum atau untuk menangani penyalahgunaan yang sah. JajanGuys tidak menjual data pribadi.</p>
        <h2>Hak pengguna</h2>
        <p>Pengguna dapat mengakses dan memperbarui data profil, mengekspor data melalui permintaan dukungan, menarik persetujuan opsional, menonaktifkan push, dan menghapus akun dari halaman pengaturan. Email untuk permintaan privasi memerlukan konfirmasi dari pemilik bisnis yang tercantum di bawah.</p>
        <h2>Informasi operator</h2>
        <p><b>Nama operator:</b> [Diperlukan konfirmasi pemilik]</p>
        <p><b>Email privasi/dukungan:</b> [Diperlukan konfirmasi pemilik]</p>
        <p><b>Alamat:</b> [Isi hanya jika diperlukan dan telah dikonfirmasi]</p>
        <h2>Riwayat pembaruan</h2>
        <p>3 Desember 2026 — Versi 1.0 diterbitkan berdasarkan perilaku aplikasi saat audit.</p>
      </article>
    </div>
  );
}
