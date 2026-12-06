"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import { ConfirmHost, ToastHost } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import NativePushManager from "@/components/NativePushManager";
import NotificationChannelManager from "@/components/NotificationChannelManager";
import CookieConsent from "@/components/CookieConsent";

export default function GlobalChrome({ children }) {
  const pathname = usePathname() || "/";
  const isConsole =
    pathname.startsWith("/admin") || pathname.startsWith("/owner");
  const { backendStatus, backendError } = useStore();
  return (
    <>
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <NativePushManager />
      <NotificationChannelManager />
      {!isConsole && <Navbar />}
      {backendStatus !== "ready" && (
        <div className="backend-notice" role="status">
          <strong>
            {backendStatus === "loading"
              ? "Menghubungkan ke layanan..."
              : backendStatus === "unconfigured"
                ? "Aplikasi belum dikonfigurasi"
                : "Layanan tidak dapat dihubungi"}
          </strong>
          <span>{backendError || "Memuat data aplikasi."}</span>
        </div>
      )}
      <main id="main-content" className={isConsole ? "console-main" : "storefront-main"}>
        {children}
      </main>
      {!isConsole && (
        <footer className="site-footer">
          <div className="footer-inner">
            <span>© 2026 JajanGuys</span>
            <nav aria-label="Tautan kebijakan" className="footer-links">
              <a href="/privacy">Privasi</a>
              <a href="/terms">Ketentuan</a>
              <a href="/refund-policy">Pembatalan & Refund</a>
              <a href="/cookie-policy">Cookie</a>
              <button type="button" onClick={() => window.dispatchEvent(new Event("jajanguys-open-cookie-settings"))}>Pengaturan Cookie</button>
            </nav>
          </div>
        </footer>
      )}
      <ToastHost />
      <ConfirmHost />
      <CookieConsent />
    </>
  );
}
