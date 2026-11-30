"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import { ConfirmHost, ToastHost } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import NativePushManager from "@/components/NativePushManager";
import NotificationChannelManager from "@/components/NotificationChannelManager";

export default function GlobalChrome({ children }) {
  const pathname = usePathname() || "/";
  const isConsole =
    pathname.startsWith("/admin") || pathname.startsWith("/owner");
  const { backendStatus, backendError } = useStore();
  return (
    <>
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
      <main className={isConsole ? "console-main" : "storefront-main"}>
        {children}
      </main>
      {!isConsole && (
        <footer className="site-footer">
          <div className="footer-inner">
            <span>© 2026 JajanGuys</span>
            <span>UMKM lokal, semangat kampus.</span>
          </div>
        </footer>
      )}
      <ToastHost />
      <ConfirmHost />
    </>
  );
}
