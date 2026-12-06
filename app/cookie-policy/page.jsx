import { PageHeading } from "@/components/ui";

export const metadata = { title: "Kebijakan Cookie | JajanGuys" };

export default function CookiePolicyPage() {
  return (
    <div className="page-container policy-page">
      <PageHeading eyebrow="Privasi" title="Kebijakan Cookie" description="Efektif 3 Desember 2026 · Versi 1.0" />
      <article className="policy-card">
        <h2>Apa itu cookie</h2>
        <p>Cookie adalah data kecil yang disimpan browser atau penyimpanan lokal untuk mengingat pilihan dan mendukung fungsi aplikasi.</p>
        <h2>Cookie wajib</h2>
        <p>Sesi autentikasi, keamanan akses, dan keranjang lokal diperlukan untuk fungsi dasar. Pilihan ini tidak dapat dinonaktifkan selama menggunakan fitur tersebut.</p>
        <h2>Cookie fungsional</h2>
        <p>Aplikasi menyimpan preferensi suara notifikasi dan pilihan cookie pada perangkat. Data tersebut opsional dan dapat ditarik kembali melalui Pengaturan Cookie.</p>
        <h2>Analitik dan iklan</h2>
        <p>Aplikasi saat ini tidak mengaktifkan pelacakan analitik atau iklan. Jika integrasi analitik ditambahkan, cookie tersebut hanya boleh diaktifkan setelah persetujuan yang sah.</p>
        <h2>Penyimpanan pihak ketiga</h2>
        <p>Supabase dapat menggunakan penyimpanan yang diperlukan untuk autentikasi. Penyedia push browser atau perangkat dapat memproses data langganan dengan kebijakan masing-masing.</p>
        <h2>Masa simpan</h2>
        <p>Catatan persetujuan cookie disimpan sampai ditarik atau maksimal 180 hari, setelah itu pengguna akan ditanya kembali. Keranjang disimpan sampai dibersihkan pengguna atau pesanan selesai; preferensi notifikasi disimpan hingga pengguna mengubahnya.</p>
        <h2>Mengelola pilihan</h2>
        <p>Gunakan tautan Pengaturan Cookie di bagian bawah situs. Pengguna dapat menolak kategori opsional atau menarik persetujuan. Menarik persetujuan tidak menghapus data yang telah diproses secara sah sebelum penarikan.</p>
      </article>
    </div>
  );
}
