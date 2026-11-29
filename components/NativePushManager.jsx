"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { useRouter } from "next/navigation";

import { useStore } from "@/context/StoreContext";
import { getSupabaseClient } from "@/lib/supabase";

export default function NativePushManager() {
  const router = useRouter();
  const { currentUser, hydrated } = useStore();

  useEffect(() => {
    if (!hydrated || !currentUser?.id) return;

    // Hanya aktif pada aplikasi Android native.
    if (
      !Capacitor.isNativePlatform() ||
      Capacitor.getPlatform() !== "android"
    ) {
      return;
    }

    if (!["student", "owner"].includes(currentUser.role)) {
      return;
    }

    let disposed = false;
    const listeners = [];

    async function addListener(eventName, callback) {
      const listener = await PushNotifications.addListener(eventName, callback);

      if (disposed) {
        await listener.remove();
      } else {
        listeners.push(listener);
      }
    }

    async function saveToken(token) {
      if (disposed || !token?.value) return;

      try {
        const supabase = getSupabaseClient();

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          console.error("FCM: Sesi pengguna tidak tersedia.");
          return;
        }

        const response = await fetch("/api/notifications/device-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            token: token.value,
          }),
        });

        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || "Gagal menyimpan token FCM.");
        }

        console.info("FCM: Token perangkat berhasil didaftarkan.");
      } catch (error) {
        console.error("FCM token registration failed:", error);
      }
    }

    async function initializePush() {
      try {
        // Pasang listener sebelum memanggil register().
        await addListener("registration", saveToken);

        await addListener("registrationError", (error) => {
          console.error("FCM registration error:", error);
        });

        await addListener("pushNotificationActionPerformed", (action) => {
          const data = action.notification?.data || {};

          // Hanya izinkan navigasi ke path internal.
          const destination = data.url;

          if (
            typeof destination === "string" &&
            destination.startsWith("/") &&
            !destination.startsWith("//")
          ) {
            router.push(destination);
          } else if (data.orderId) {
            router.push("/orders");
          }
        });

        if (disposed) return;

        // Periksa izin notifikasi.
        let permission = await PushNotifications.checkPermissions();

        if (permission.receive === "prompt") {
          permission = await PushNotifications.requestPermissions();
        }

        if (disposed) return;

        if (permission.receive !== "granted") {
          console.warn("FCM: Izin notifikasi belum diberikan.");
          return;
        }

        // Mendaftarkan perangkat ke Firebase.
        await PushNotifications.register();
      } catch (error) {
        console.error("FCM initialization failed:", error);
      }
    }

    initializePush();

    return () => {
      disposed = true;

      listeners.forEach((listener) => {
        listener.remove().catch((error) => {
          console.error("FCM listener cleanup failed:", error);
        });
      });
    };
  }, [currentUser?.id, currentUser?.role, hydrated, router]);

  return null;
}
