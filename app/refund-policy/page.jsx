import { PageHeading } from "@/components/ui";

export const metadata = { title: "Kebijakan Pembatalan & Refund | JajanGuys" };

export default function RefundPage() {
  return (
    <div className="page-container policy-page">
      <PageHeading eyebrow="Transaksi" title="Kebijakan Pembatalan dan Refund" description="Efektif 3 Desember 2026 · Versi 1.0" />
      <article className="policy-card">
        <h2>Model transaksi saat ini</h2>
        <p>JajanGuys belum memproses pembayaran melalui payment gateway dan tidak menyimpan dana pengguna. Metode yang tersedia adalah bayar di tempat atau QRIS manual yang diterima kantin. Verifikasi bukti QRIS dilakukan oleh pemilik kantin.</p>
        <h2>Pembatalan</h2>
        <p>Pelanggan dapat membatalkan pesanan sebelum kantin memprosesnya melalui detail pesanan. Setelah status Diproses atau berubah lebih lanjut, pembatalan hanya dapat diputuskan oleh kantin sesuai keadaan operasional.</p>
        <h2>Pengembalian dana</h2>
        <p>Aplikasi belum menjanjikan refund otomatis atau jangka waktu refund. Untuk pembayaran QRIS manual, permintaan pengembalian harus disampaikan langsung kepada kantin terkait beserta bukti pesanan dan pembayaran. Keterlambatan atau kegagalan transfer diproses oleh kantin atau penyedia rekening sesuai kemampuan masing-masing.</p>
        <h2>Kondisi tidak dapat dibayar kembali</h2>
        <p>Pesanan yang telah disiapkan dan dikonfirmasi selesai umumnya tidak dapat dibatalkan; pengecualian dapat ditentukan kantin berdasarkan bukti dan kebijakan usaha yang dikonfirmasi.</p>
        <h2>Cara mengajukan permintaan</h2>
        <ol>
          <li>Buka detail pesanan dan catat nomor pesanan serta status transaksi.</li>
          <li>Hubungi kantin melalui informasi kontak yang ditampilkan atau dukungan aplikasi.</li>
          <li>Kirim bukti yang diperlukan, tanpa membagikan kata sandi atau data sensitif yang tidak diperlukan.</li>
        </ol>
        <p><b>Tenggat pengajuan, batas waktu refund, dan kontak resmi:</b> [Memerlukan konfirmasi pemilik kantin dan/atau bisnis].</p>
      </article>
    </div>
  );
}
