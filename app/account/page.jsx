"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { Button, FormField, PageHeading } from "@/components/ui";
import PushNotificationSettings from "@/components/PushNotificationSettings";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";

export default function AccountPage() {
  const router = useRouter();
  const { currentUser, hydrated, signOut, notify } = useStore();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function deleteAccount(event) {
    event.preventDefault();
    setError("");
    if (!password) {
      setError("Masukkan kata sandi untuk mengonfirmasi penghapusan.");
      return;
    }
    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      if (userError || !userData.user?.email)
        throw new Error("Sesi pengguna tidak dapat diverifikasi.");
      const { data: loginData, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: userData.user.email,
          password,
        });
      if (loginError || !loginData.session)
        throw new Error("Kata sandi tidak sesuai.");

      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${loginData.session.access_token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Akun gagal dihapus.");
      await supabase.auth.signOut();
      await signOut();
      notify("Akun dan data pribadi yang tersedia telah diproses untuk penghapusan.");
      router.push("/");
    } catch (deleteError) {
      setError(deleteError.message || "Akun gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  if (!hydrated) return <div className="page-container"><PageHeading title="Memuat pengaturan akun" /></div>;
  if (!currentUser) {
    return (
      <div className="page-container">
        <PageHeading title="Pengaturan akun" description="Masuk untuk mengelola notifikasi dan privasi." />
        <Link href="/login" className="button button-primary button-md">Masuk</Link>
      </div>
    );
  }

  return (
    <div className="page-container account-page">
      <PageHeading eyebrow="Akun" title="Privasi dan pengaturan" description="Kelola notifikasi serta data akun Anda." />
      <section className="account-card">
        <h2><ShieldCheck size={18} /> Preferensi notifikasi</h2>
        <PushNotificationSettings />
        <div className="account-links">
          <Link href="/privacy">Kebijakan Privasi</Link>
          <Link href="/terms">Ketentuan Layanan</Link>
          <Link href="/cookie-policy">Pengaturan Cookie</Link>
        </div>
      </section>
      <section className="account-card account-danger">
        <h2><Trash2 size={18} /> Hapus akun</h2>
        <p>Penghapusan mengeluarkan Anda dari layanan, menghapus langganan dan masukan, menganonimkan pesanan yang harus dipertahankan, dan menutup usaha pemilik. Tindakan ini tidak dapat dibatalkan.</p>
        <form onSubmit={deleteAccount}>
          <FormField id="delete-password" label="Kata sandi saat ini" required error={error}>
            <input
              id="delete-password"
              className="field-input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>
          <Button type="submit" variant="danger" disabled={busy}>
            {busy ? "Menghapus akun..." : "Hapus akun secara permanen"}
          </Button>
        </form>
      </section>
    </div>
  );
}
