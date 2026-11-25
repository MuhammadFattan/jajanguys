"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";

function decodeVapidKey(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

export default function PushNotificationSettings() {
  const { currentUser, notify } = useStore();
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] = useState("default");
  const [busy, setBusy] = useState(false);

  const sendSubscriptionRequest = useCallback(async (method, body) => {
    const supabase = getSupabaseClient();
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session) throw new Error("Sesi berakhir. Masuk kembali.");

    const response = await fetch("/api/notifications/subscription", {
      method,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || "Pengaturan push gagal diperbarui.");
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    const isSupported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window &&
      Boolean(process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY);
    setSupported(isSupported);
    if (!isSupported)
      return () => {
        active = false;
      };

    setPermission(Notification.permission);
    if (Notification.permission === "granted") {
      navigator.serviceWorker
        .getRegistration("/")
        .then((registration) => registration?.pushManager.getSubscription())
        .then(async (subscription) => {
          if (!active || !subscription) {
            if (active) setSubscribed(false);
            return;
          }
          const result = await sendSubscriptionRequest("POST", {
            action: "status",
            endpoint: subscription.endpoint,
          });
          if (active) setSubscribed(result.subscribed);
        })
        .catch((error) => {
          if (active)
            notify(
              error.message || "Status push notification tidak dapat dimuat.",
              "error",
            );
        });
    } else {
      setSubscribed(false);
    }

    return () => {
      active = false;
    };
  }, [currentUser?.id, notify, sendSubscriptionRequest]);

  async function enableNotifications() {
    setBusy(true);
    try {
      if (!window.isSecureContext) {
        throw new Error("Push notification memerlukan HTTPS atau localhost.");
      }
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        throw new Error(
          result === "denied"
            ? "Izin notifikasi diblokir. Ubah izin situs di pengaturan browser."
            : "Izin notifikasi belum diberikan.",
        );
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      const readyRegistration = await navigator.serviceWorker.ready;
      const existingSubscription =
        (await registration.pushManager.getSubscription()) ||
        (await readyRegistration.pushManager.getSubscription());
      const subscription =
        existingSubscription ||
        (await readyRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(
            process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY,
          ),
        }));

      await sendSubscriptionRequest("POST", {
        action: "subscribe",
        subscription: subscription.toJSON(),
      });
      setSubscribed(true);
      notify("Push notification pesanan berhasil diaktifkan.");
    } catch (error) {
      const message = /push service error|AbortError/i.test(
        error.message || error.name,
      )
        ? "Layanan push di perangkat ini tidak dapat dihubungi. Coba pakai Chrome, ganti jaringan, atau pastikan Google Play Services aktif."
        : error.message || "Push notification gagal diaktifkan.";
      notify(message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function disableNotifications() {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await sendSubscriptionRequest("DELETE", {
          endpoint: subscription.endpoint,
        });
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      notify("Push notification pesanan berhasil dinonaktifkan.");
    } catch (error) {
      notify(
        error.message || "Push notification gagal dinonaktifkan.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!supported) {
    return (
      <section className="push-settings">
        <BellOff size={19} />
        <div>
          <b>Push notification tidak tersedia</b>
          <p>Gunakan browser yang mendukung notifikasi dan koneksi HTTPS.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="push-settings">
      <Bell size={19} />
      <div>
        <b>Notifikasi pesanan</b>
        <p>
          {permission === "denied"
            ? "Izin diblokir di browser. Aktifkan kembali dari pengaturan situs."
            : subscribed
              ? "Push dapat muncul saat tab berada di background. Saat browser ditutup, penerimaan bergantung pada dukungan browser dan sistem operasi."
              : currentUser?.role === "owner"
                ? "Aktifkan agar mendapat kabar tentang pesanan baru dan pembatalan."
                : "Aktifkan agar mendapat kabar saat status pesanan berubah."}
        </p>
      </div>
      {subscribed ? (
        <button
          type="button"
          className="button button-secondary button-sm"
          disabled={busy}
          onClick={disableNotifications}
        >
          {busy ? "Memproses..." : "Nonaktifkan"}
        </button>
      ) : (
        <button
          type="button"
          className="button button-primary button-sm"
          disabled={busy || permission === "denied"}
          onClick={enableNotifications}
        >
          {busy ? "Memproses..." : "Aktifkan"}
        </button>
      )}
    </section>
  );
}
