"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, RefreshCw } from "lucide-react";
import ConsoleShell from "@/components/ConsoleShell";
import { Button, EmptyState, FormField, PageHeading } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";
import { formatDate } from "@/lib/utils";

export default function AdminFeedbackPage() {
  const { notify } = useStore();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadFeedback = useCallback(async () => {
    const { data, error } = await getSupabaseClient()
      .from("customer_feedback")
      .select("*, profiles(name, username)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    setEntries(data || []);
  }, []);

  useEffect(() => {
    let active = true;
    let refreshTimeout;
    const supabase = getSupabaseClient();
    loadFeedback()
      .catch((error) => {
        if (active)
          notify(error.message || "Masukan tidak dapat dimuat.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const channel = supabase
      .channel("admin-customer-feedback")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_feedback" },
        () => {
          window.clearTimeout(refreshTimeout);
          refreshTimeout = window.setTimeout(() => {
            if (active) {
              void loadFeedback().catch((error) =>
                notify(error.message || "Masukan gagal diperbarui.", "error"),
              );
            }
          }, 120);
        },
      )
      .subscribe();
    return () => {
      active = false;
      window.clearTimeout(refreshTimeout);
      void supabase.removeChannel(channel);
    };
  }, [loadFeedback, notify]);

  async function updateEntry(entry, changes) {
    try {
      const { data, error } = await getSupabaseClient()
        .from("customer_feedback")
        .update({ ...changes, updated_at: new Date().toISOString() })
        .eq("id", entry.id)
        .select("id")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Masukan tidak ditemukan.");
      setEntries((current) =>
        current.map((item) =>
          item.id === entry.id ? { ...item, ...changes } : item,
        ),
      );
      notify("Masukan berhasil diperbarui.");
    } catch (error) {
      notify(error.message || "Masukan gagal diperbarui.", "error");
    }
  }

  return (
    <ConsoleShell type="admin" title="Kritik & Saran">
      <PageHeading
        eyebrow="Masukan pelanggan"
        title="Kritik dan saran"
        description="Tinjau dan perbarui tindak lanjut masukan dari pelanggan."
        action={
          <Button
            variant="secondary"
            onClick={() =>
              loadFeedback().catch((error) =>
                notify(error.message || "Masukan gagal dimuat.", "error"),
              )
            }
          >
            <RefreshCw size={15} /> Muat ulang
          </Button>
        }
      />
      {loading ? (
        <p className="table-empty">Memuat masukan...</p>
      ) : entries.length ? (
        <div className="feedback-admin-list">
          {entries.map((entry) => (
            <article className="feedback-admin-card" key={entry.id}>
              <header>
                <div>
                  <span className="feedback-category-tag">
                    {entry.category}
                  </span>
                  <h2>{entry.profiles?.name || "Pelanggan"}</h2>
                  <small>
                    @{entry.profiles?.username || "pengguna"} ·{" "}
                    {formatDate(entry.created_at)}
                  </small>
                </div>
                <span className="feedback-status">{entry.status}</span>
              </header>
              <p className="feedback-admin-message">{entry.message}</p>
              <div className="feedback-admin-controls">
                <FormField id={`feedback-status-${entry.id}`} label="Status">
                  <select
                    className="field-select"
                    id={`feedback-status-${entry.id}`}
                    value={entry.status}
                    onChange={(event) =>
                      updateEntry(entry, { status: event.target.value })
                    }
                  >
                    <option>Baru</option>
                    <option>Ditinjau</option>
                    <option>Selesai</option>
                  </select>
                </FormField>
                <FormField
                  id={`feedback-note-${entry.id}`}
                  label="Catatan admin"
                >
                  <textarea
                    className="field-textarea"
                    id={`feedback-note-${entry.id}`}
                    maxLength={1000}
                    defaultValue={entry.admin_note}
                    placeholder="Catatan tindak lanjut (opsional)"
                    onBlur={(event) => {
                      if (event.target.value !== entry.admin_note) {
                        updateEntry(entry, { admin_note: event.target.value });
                      }
                    }}
                  />
                </FormField>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={MessageSquareText}
          title="Belum ada masukan"
          description="Kritik dan saran dari pelanggan akan tampil di sini."
        />
      )}
    </ConsoleShell>
  );
}
