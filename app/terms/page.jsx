import { PageHeading } from "@/components/ui";

export const metadata = { title: "Ketentuan Layanan | JajanGuys" };

export default function TermsPage() {
  return (
    <div className="page-container policy-page">
      <PageHeading eyebrow="Dokumen pengguna" title="Ketentuan Layanan" description="Efektif 3 Desember 2026 · Versi 1.0" />
      <article className="policy-card">
        <h2>Deskripsi layanan</h2>
        <p>JajanGuys adalah aplikasi katalog dan pemesanan antar kantin kampus. Pesanan bersifat pickup; pembayaran dapat dilakukan di tempat atau melalui QRIS manual sesuai konfigurasi kantin. JajanGuys tidak menjamin ketersediaan produk, pembayaran gateway, atau pengiriman.</p>
        <h2>Memenuhi syarat dan tanggung jawab akun</h2>
        <p>Pengguna harus berusia sekurang-kurangnya 13 tahun dan memberikan identitas yang benar. Pengguna bertanggung jawab atas keamanan kredensial, aktivitas akun, dan informasi yang dikirim melalui pesanan atau masukan.</p>
        <h2>Penggunaan yang dapat diterima</h2>
        <p>Gunakan aplikasi untuk transaksi, komunikasi pesanan, dan pengelolaan kantin yang sah. Tidak boleh menyalahgunakan autentikasi, mengganggu layanan, mengunggah konten berbahaya atau melanggar hak, memanipulasi harga/ulasan, atau mengakses data pengguna lain tanpa izin.</p>
        <h2>Konten pengguna</h2>
        <p>Pengguna mempertahankan hak atas konten yang unggah namun memberikan izin terbatas kepada JajanGuys untuk menampilkannya guna menjalankan layanan. Konten palsu, tidak relevan, atau melanggar dapat dihapus atau ditindaklanjuti oleh moderator.</p>
        <h2>Kekayaan intelektual</h2>
        <p>Nama, desain, dan perangkat lunak JajanGuys tunduk pada hak pemiliknya. Tanda dan konten kantin tetap milik masing-masing pemilik yang bertanggung jawab atas ketepatan lisensinya.</p>
        <h2>Penangguhan dan penghentian</h2>
        <p>Admin dapat menangguhkan atau menolak akun apabila terjadi pelanggaran, risiko keamanan, pemrosesan yang tidak sah, atau verifikasi tidak terpenuhi. Pengguna dapat mengakhiri akun melalui halaman pengaturan.</p>
        <h2>Ketersediaan dan batas tanggung jawab</h2>
        <p>Layanan disediakan sebagaimana tersedia dan dapat mengalami gangguan, perubahan, atau pemeliharaan. Sejauh diizinkan hukum, operator tidak menjamin ketepatan tanpa batas dan tidak bertanggung jawab atas kerugian tidak langsung atau tidak terduga. Persyaratan konsumen yang tidak dapat disingkirkan tetap berlaku.</p>
        <h2>Perselisihan dan hukum</h2>
        <p>Hukum yang berlaku serta mekanisme penyelesaian sengketa memerlukan konfirmasi pemilik bisnis. Layanan kampus harus terlebih dahulu ditinjau oleh operator untuk menentukan yurisdiksi yang tepat.</p>
        <h2>Kontak</h2>
        <p>Email dukungan: [Diperlukan konfirmasi pemilik].</p>
        <p><b>Catatan:</b> Ketentuan ini belum dinilai sebagai nasihat hukum dan memerlukan tinjauan pemilik/operator serta penasihat hukum.</p>
      </article>
    </div>
  );
}
