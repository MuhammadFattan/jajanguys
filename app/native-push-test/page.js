"use client";

import { useState } from "react";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";

export default function NativePushTestPage() {
  const { currentUser, hydrated } = useStore();
  const [status, setStatus] = useState("Siap menguji.");
  const [loading, setLoading] = useState(false);

  async function sendTestNotification() {
    if (loading) return;

    setLoading(true);
    setStatus("Memeriksa sesi pengguna...");

    try {
      const supabase = getSupabaseClient();

      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (error || !session?.access_token) {
        throw new Error("Sesi login tidak ditemukan.");
      }

      setStatus(
        "Permintaan siap. Dalam 10 detik notifikasi akan dikirim. Segera keluar dari aplikasi.",
      );

      await new Promise((resolve) => setTimeout(resolve, 10000));

      const response = await fetch("/api/notifications/test", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Pengiriman gagal.");
      }

      setStatus(
        `Berhasil: ${result.sent} terkirim, ${result.failed} gagal dari ${result.total} perangkat.`,
      );
    } catch (error) {
      setStatus(error.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  if (!hydrated) {
    return <main style={{ padding: 24 }}>Memuat sesi...</main>;
  }

  return (
    <main style={{ padding: 24, maxWidth: 480, margin: "auto" }}>
      <h1>Pengujian Native FCM</h1>

      <p>Akun: {currentUser?.name || "Belum login"}</p>

      <p>Role: {currentUser?.role || "-"}</p>

      <button
        onClick={sendTestNotification}
        disabled={loading || !currentUser?.id}
        style={{
          padding: "12px 20px",
          borderRadius: 8,
          background: "#2563eb",
          color: "white",
          border: 0,
          cursor: "pointer",
        }}
      >
        {loading ? "Sedang memproses..." : "Kirim Notifikasi Uji"}
      </button>

      <p style={{ marginTop: 20 }}>{status}</p>
    </main>
  );
}
