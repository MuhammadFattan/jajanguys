"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { getSupabaseClient } from "@/lib/supabase";

export default function NativePushManager() {
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;

    let active = true;
    let registrationListener;
    let registrationErrorListener;

    const registerPush = async () => {
      try {
        registrationListener = await PushNotifications.addListener(
          "registration",
          async (token) => {
            if (!active) return;

            try {
              const supabase = getSupabaseClient();
              const { data, error } = await supabase.auth.getSession();

              if (error) throw error;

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

        registrationErrorListener = await PushNotifications.addListener(
          "registrationError",
          (error) => {
            console.error("FCM registration error:", error);
          },
        );

        const permission = await PushNotifications.checkPermissions();

        if (!active) return;

        const result =
          permission.receive === "granted"
            ? permission
            : await PushNotifications.requestPermissions();

        if (!active || result.receive !== "granted") return;

        await PushNotifications.register();
      } catch (error) {
        console.error("Push registration error:", error);
      }
    };

    registerPush();

    return () => {
      active = false;
      registrationListener?.remove();
      registrationErrorListener?.remove();
    };
  }, []);

  return null;
}
