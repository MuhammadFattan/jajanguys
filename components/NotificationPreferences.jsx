"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Volume2, VolumeX } from "lucide-react";
import { useStore } from "@/context/StoreContext";

export default function NotificationPreferences() {
  const { notificationSoundEnabled, setNotificationSound, notify } = useStore();
  const [permission, setPermission] = useState("unsupported");

  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
  }, []);

  async function enableBrowserNotifications() {
    if (!("Notification" in window)) {
      notify("Browser ini tidak mendukung notifikasi.", "error");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        notify(
          result === "denied"
            ? "Izin notifikasi diblokir. Ubah izin situs di pengaturan browser."
            : "Izin notifikasi belum diberikan.",
          "error",
        );
        return;
      }
      notify("Notifikasi browser diaktifkan.");
    } catch (error) {
      notify(
        error.message || "Izin notifikasi tidak dapat diperbarui.",
        "error",
      );
    }
  }

  return (
    <section
      className="notification-preferences"
      aria-label="Pengaturan notifikasi"
    >
      <div className="notification-preference">
        {notificationSoundEnabled ? (
          <Volume2 size={18} />
        ) : (
          <VolumeX size={18} />
        )}
        <span>
          <b>Suara notifikasi</b>
          <small>
            {notificationSoundEnabled
              ? "Suara aktif saat pesanan baru atau status berubah."
              : "Suara notifikasi sedang dimatikan."}
          </small>
        </span>
        <button
          type="button"
          className="button button-secondary button-sm"
          aria-pressed={notificationSoundEnabled}
          onClick={() => setNotificationSound(!notificationSoundEnabled)}
        >
          {notificationSoundEnabled ? "Matikan suara" : "Aktifkan suara"}
        </button>
      </div>
      {["default", "denied"].includes(permission) && (
        <div className="notification-preference">
          {permission === "denied" ? <BellOff size={18} /> : <Bell size={18} />}
          <span>
            <b>Notifikasi browser</b>
            <small>
              {permission === "denied"
                ? "Izin diblokir. Aktifkan kembali dari pengaturan situs."
                : "Izinkan notifikasi saat halaman tidak sedang dibuka."}
            </small>
          </span>
          {permission === "default" && (
            <button
              type="button"
              className="button button-primary button-sm"
              onClick={enableBrowserNotifications}
            >
              Izinkan
            </button>
          )}
        </div>
      )}
    </section>
  );
}
