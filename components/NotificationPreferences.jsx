"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import PushNotificationSettings from "./PushNotificationSettings";

export default function NotificationPreferences() {
  const { notificationSoundEnabled, setNotificationSound } = useStore();

  return (
    <section className="notification-preferences" aria-label="Pengaturan notifikasi">
      <div className="notification-preference">
        {notificationSoundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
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
      <PushNotificationSettings />
    </section>
  );
}