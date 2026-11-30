"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { getSupabaseClient } from "@/lib/supabase";

export default function NativePushManager() {
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;

    let active = true;

    const registerPush = async () => {
      try {
        let permission = await PushNotifications.checkPermissions();

        if (permission.receive !== "granted") {
          permission = await PushNotifications.requestPermissions();
        }

        if (permission.receive !== "granted" || !active) return;

        await PushNotifications.register();
      } catch (error) {
        console.error("Push registration error:", error);
      }
    };

    const registrationListener = PushNotifications.addListener(
      "registration",
      async (token) => {
        if (!active) return;

        try {
          const supabase = getSupabaseClient();
          const { data } = await supabase.auth.getSession();
          const accessToken = data.session?.access_token;

          if (!accessToken) return;

          const response = await fetch("/api/notifications/device-token", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              token: token.value,
              platform: "android",
            }),
          });

          if (!response.ok) {
            throw new Error("Gagal menyimpan token FCM.");
          }
        } catch (error) {
          console.error("Token registration failed:", error);
        }
      },
    );

    registerPush();

    return () => {
      active = false;
      registrationListener.then((listener) => listener.remove());
    };
  }, []);

  return null;
}
