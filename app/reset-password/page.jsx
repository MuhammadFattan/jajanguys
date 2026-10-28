"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, FormField } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { currentUser, hydrated, notify } = useStore();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (password !== confirmation) {
      notify("Konfirmasi kata sandi belum cocok.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      notify("Kata sandi berhasil diperbarui. Silakan masuk kembali.");
      router.push("/login");
    } catch (error) {
      notify(error.message || "Kata sandi gagal diperbarui.", "error");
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
            <small>Keamanan akun</small>
          </span>
        </div>
        <span className="eyebrow">Kata sandi baru</span>
        <h1>Atur kata sandi</h1>
        {!hydrated ? (
          <p className="login-lede">Memeriksa tautan pemulihan...</p>
        ) : !currentUser ? (
          <>
            <p className="login-lede">
              Tautan tidak valid atau sudah kedaluwarsa. Minta tautan pemulihan
              yang baru untuk melanjutkan.
            </p>
            <Link
              href="/forgot-password"
              className="button button-primary button-md"
            >
              Minta tautan baru <ArrowRight size={16} />
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="login-form">
            <FormField id="new-password" label="Kata sandi baru" required>
              <input
                className="field-input"
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </FormField>
            <FormField
              id="confirm-new-password"
              label="Ulangi kata sandi"
              required
            >
              <input
                className="field-input"
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </FormField>
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              style={{ width: "100%", marginTop: 5 }}
            >
              {submitting ? "Menyimpan..." : "Simpan kata sandi"}{" "}
              <ArrowRight size={16} />
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
