"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { getSupabaseClient } from "@/lib/supabase";

export default function NativePushManager() {
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;

    let active = true;
    let latestToken = null;
    let lastSavedKey = null;

    const supabase = getSupabaseClient();

    const saveToken = async (accessToken) => {
      if (!active || !latestToken || !accessToken) return;

      const saveKey = `${accessToken}:${latestToken}`;

      if (lastSavedKey === saveKey) return;

      const { data } = await supabase.auth.getUser();

      console.log("SAVING FCM TOKEN FOR USER:", data.user?.id);

      try {
        const response = await fetch("/api/notifications/device-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            token: latestToken,
            platform: "android",
          }),
        });

        if (!response.ok) {
          throw new Error("Gagal menyimpan token FCM.");
        }

        lastSavedKey = saveKey;
        console.log("FCM token berhasil disimpan.");
      } catch (error) {
        console.error("Token registration failed:", error);
      }
    };

    const initialize = async () => {
      try {
        const registrationListener = await PushNotifications.addListener(
          "registration",
          async (token) => {
            latestToken = token.value;

            const { data, error } = await supabase.auth.getSession();

            console.log("FCM REGISTRATION SESSION:", {
              userId: data.session?.user?.id,
              email: data.session?.user?.email,
              hasToken: Boolean(latestToken),
            });

            if (error) {
              console.error("Gagal mengambil sesi:", error);
              return;
            }

            await saveToken(data.session?.access_token);
          },
        );

        const registrationErrorListener = await PushNotifications.addListener(
          "registrationError",
          (error) => {
            console.error("FCM registration error:", error);
          },
        );

        const { data: authData } = supabase.auth.onAuthStateChange(
          async (_event, session) => {
            if (session?.access_token) {
              await saveToken(session.access_token);
            } else {
              lastSavedKey = null;
            }
          },
        );

        const permission = await PushNotifications.checkPermissions();

        const result =
          permission.receive === "granted"
            ? permission
            : await PushNotifications.requestPermissions();

        if (active && result.receive === "granted") {
          await PushNotifications.register();
        }

        return () => {
          registrationListener.remove();
          registrationErrorListener.remove();
          authData.subscription.unsubscribe();
        };
      } catch (error) {
        console.error("Push initialization error:", error);
      }
    };

    let cleanup;

    initialize().then((removeListeners) => {
      cleanup = removeListeners;

      if (!active) cleanup?.();
    });

    return () => {
      active = false;
      cleanup?.();
    };
  }, []);

  return null;
}
