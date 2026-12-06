"use client";

import { useEffect, useState } from "react";
import { Cookie, Settings2, X } from "lucide-react";

const STORAGE_KEY = "jajanguys-cookie-consent";

export function openCookieSettings() {
  window.dispatchEvent(new Event("jajanguys-open-cookie-settings"));
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [functional, setFunctional] = useState(false);

  useEffect(() => {
    let recorded = false;
    try {
      recorded = Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {}
    setVisible(!recorded);

    const openSettings = () => {
      setCustomizing(true);
      setVisible(true);
    };
    window.addEventListener("jajanguys-open-cookie-settings", openSettings);
    return () =>
      window.removeEventListener("jajanguys-open-cookie-settings", openSettings);
  }, []);

  async function save(preferences) {
    try {
      await fetch("/api/privacy/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preferences),
      });
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...preferences,
          essential: true,
          policyVersion: "1.0",
          recordedAt: new Date().toISOString(),
        }),
      );
    } catch {
      return;
    }
    setVisible(false);
    setCustomizing(false);
  }

  async function withdraw() {
    try {
      await fetch("/api/privacy/consent", { method: "DELETE" });
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setAnalytics(false);
    setFunctional(false);
  }

  if (!visible) return null;

  return (
    <div className="cookie-consent" role="dialog" aria-modal="false" aria-labelledby="cookie-title">
      <div className="cookie-consent-icon" aria-hidden="true">
        <Cookie size={20} />
      </div>
      <div className="cookie-consent-copy">
        <b id="cookie-title">Pilihan cookie</b>
        <p>
          Cookie penting diperlukan agar aplikasi berfungsi. Pilihan analitik dan
          fungsional bersifat opsional. Lihat{" "}
          <a href="/cookie-policy">Kebijakan Cookie</a>.
        </p>
      </div>
      {customizing && (
        <div className="cookie-options" aria-label="Kategori cookie">
          <label>
            <input type="checkbox" checked disabled />
            <span>
              <b>Wajib</b>
              <small>Diperlukan untuk sesi, keamanan, dan keranjang.</small>
            </span>
          </label>
          <label>
            <input
              type="checkbox"
              checked={functional}
              onChange={(event) => setFunctional(event.target.checked)}
            />
            <span>
              <b>Fungsional</b>
              <small>Preferensi tampilan dan notifikasi pada perangkat.</small>
            </span>
          </label>
          <label>
            <input
              type="checkbox"
              checked={analytics}
              onChange={(event) => setAnalytics(event.target.checked)}
            />
            <span>
              <b>Analitik</b>
              <small>Belum diaktifkan oleh aplikasi; dapat disetujui untuk integrasi masa depan.</small>
            </span>
          </label>
        </div>
      )}
      <div className="cookie-consent-actions">
        {customizing ? (
          <>
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => withdraw()}
            >
              Tarik kembali
            </button>
            <button
              type="button"
              className="button button-primary button-sm"
              onClick={() => save({ analytics, functional })}
            >
              Simpan pilihan
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => save({ analytics: false, functional: false })}
            >
              Tolak opsional
            </button>
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => setCustomizing(true)}
            >
              <Settings2 size={14} /> Sesuaikan
            </button>
            <button
              type="button"
              className="button button-primary button-sm"
              onClick={() => save({ analytics: true, functional: true })}
            >
              Terima semua
            </button>
          </>
        )}
      </div>
      {customizing && (
        <button
          type="button"
          className="cookie-consent-close"
          aria-label="Tutup pengaturan cookie"
          onClick={() => setVisible(false)}
        >
          <X size={17} />
        </button>
      )}
    </div>
  );
}
