"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, FormField } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";
import { getSiteUrl } from "@/lib/site-url";

export default function ForgotPasswordPage() {
  const { notify } = useStore();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${getSiteUrl()}/reset-password`,
        },
      );
      if (error) throw error;
      setSent(true);
      notify("Jika email terdaftar, tautan pemulihan akan segera dikirim.");
    } catch (error) {
      notify(
        error.message || "Permintaan pemulihan kata sandi gagal.",
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-back">
        <Link href="/login" className="back-link">
          <ArrowLeft size={15} />
          Kembali ke masuk
        </Link>
      </div>
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark">
            <img src="/brand/kantin-icon.svg" alt="" />
          </span>
          <span>
            <b>JajanGuys</b>
            <small>Pemulihan akun</small>
          </span>
        </div>
        <span className="eyebrow">Tidak dapat masuk?</span>
        <h1>Atur ulang kata sandi</h1>
        <p className="login-lede">
          Masukkan email akun untuk menerima tautan pemulihan.
        </p>
        {sent ? (
          <div className="pickup-note">
            Jika alamat terdaftar, periksa kotak masuk dan folder spam untuk
            tautan pengaturan ulang.
          </div>
        ) : (
          <form onSubmit={submit} className="login-form">
            <FormField id="recovery-email" label="Email" required>
              <input
                className="field-input"
                id="recovery-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </FormField>
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              style={{ width: "100%", marginTop: 5 }}
            >
              {submitting ? "Mengirim..." : "Kirim tautan"}{" "}
              <ArrowRight size={16} />
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
