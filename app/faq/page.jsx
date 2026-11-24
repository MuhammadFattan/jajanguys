"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, ChevronDown, CircleHelp, Send } from "lucide-react";
import { Button, FormField, PageHeading } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";

const faqGroups = [
  {
    category: "Pesanan",
    questions: [
      {
        question: "Bagaimana cara memesan menu?",
        answer:
          "Pilih kantin dan produk, masukkan ke keranjang, lalu lengkapi informasi checkout. Satu pesanan hanya berlaku untuk satu kantin.",
      },
      {
        question: "Kapan pesanan dapat dibatalkan?",
        answer:
          "Pesanan dapat dibatalkan dari halaman detail selama statusnya masih Menunggu Konfirmasi.",
      },
      {
        question: "Bagaimana mengetahui pesanan sudah siap?",
        answer:
          "Pantau status melalui Riwayat Pesanan. Aktifkan notifikasi browser atau push agar mendapat kabar lebih cepat.",
      },
    ],
  },
  {
    category: "Pembayaran",
    questions: [
      {
        question: "Metode pembayaran apa saja yang tersedia?",
        answer:
          "Pembayaran dapat dilakukan di kantin atau dengan QRIS jika kantin menyediakan kode QRIS.",
      },
      {
        question: "Bagaimana mengirim bukti pembayaran QRIS?",
        answer:
          "Setelah membayar, buka detail pesanan dan unggah screenshot bukti pembayaran sebelum pesanan diproses.",
      },
    ],
  },
  {
    category: "Akun dan rating",
    questions: [
      {
        question: "Siapa yang dapat memberi rating?",
        answer:
          "Pelanggan dapat memberi rating untuk kantin dan setiap produk setelah pesanan berstatus Selesai.",
      },
      {
        question: "Apakah rating untuk kantin dan produk terpisah?",
        answer:
          "Ya. Rating kantin dan rating produk disimpan dan dihitung secara terpisah.",
      },
    ],
  },
];

export default function FaqPage() {
  const { currentUser, notify } = useStore();
  const [category, setCategory] = useState("Kritik");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (message.trim().length < 5) {
      setError("Tuliskan setidaknya 5 karakter.");
      return;
    }
    if (currentUser?.role !== "student") {
      setError("Masuk dengan akun pelanggan untuk mengirim masukan.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: saveError } = await getSupabaseClient()
        .from("customer_feedback")
        .insert({
          user_id: currentUser.id,
          category,
          message: message.trim(),
        });
      if (saveError) throw saveError;
      setMessage("");
      setSent(true);
      notify("Kritik dan saran berhasil dikirim.");
    } catch (submitError) {
      setError(submitError.message || "Masukan gagal dikirim.");
      notify(submitError.message || "Masukan gagal dikirim.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-container">
      <PageHeading
        eyebrow="Pusat bantuan"
        title="FAQ, kritik, dan saran"
        description="Temukan jawaban atau kirim masukan agar JajanGuys semakin baik."
      />
      <section className="faq-section">
        <div className="section-heading">
          <div>
            <h2>
              <CircleHelp size={20} /> Pertanyaan umum
            </h2>
            <p>Pilih kategori untuk menemukan informasi yang kamu perlukan.</p>
          </div>
        </div>
        <div className="faq-category-list">
          {faqGroups.map((group) => (
            <section className="faq-category" key={group.category}>
              <h3>{group.category}</h3>
              {group.questions.map((item) => (
                <details className="faq-item" key={item.question}>
                  <summary>
                    {item.question}
                    <ChevronDown size={17} />
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </section>
          ))}
        </div>
      </section>
      <section className="feedback-card">
        <div>
          <span className="eyebrow">Kami mendengarkan</span>
          <h2>Kritik dan saran</h2>
          <p>
            Masukan tersimpan secara aman dan dapat ditindaklanjuti oleh admin.
          </p>
        </div>
        {sent && (
          <div className="feedback-success" role="status">
            <CheckCircle2 size={18} />
            Terima kasih! Masukan kamu berhasil dikirim.
          </div>
        )}
        {currentUser?.role !== "student" ? (
          <p className="feedback-login-note">
            <Link href="/login">Masuk sebagai pelanggan</Link> untuk mengirim
            kritik atau saran.
          </p>
        ) : (
          <form className="feedback-form" onSubmit={submit}>
            <FormField id="feedback-category" label="Jenis masukan" required>
              <select
                className="field-select"
                id="feedback-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option>Kritik</option>
                <option>Saran</option>
              </select>
            </FormField>
            <FormField
              id="feedback-message"
              label="Pesan"
              required
              error={error}
              hint="5–2.000 karakter. Hindari mengirimkan data sensitif."
            >
              <textarea
                className="field-textarea"
                id="feedback-message"
                required
                minLength={5}
                maxLength={2000}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setError("");
                }}
                placeholder="Ceritakan kritik atau saran kamu..."
              />
            </FormField>
            <Button type="submit" disabled={submitting}>
              <Send size={15} />
              {submitting ? "Mengirim..." : "Kirim masukan"}
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
