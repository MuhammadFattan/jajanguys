"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

export default function NotificationChannelManager() {
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;

    PushNotifications.createChannel({
      id: "jajanguys_orders",
      name: "Pesanan JajanGuys",
      description: "Notifikasi pesanan dan pembaruan status pesanan",
      importance: 4,
      vibration: true,
      lights: true,
      lightColor: "#F97316",
    }).catch((error) => {
      console.error("Gagal membuat notification channel:", error);
    });
  }, []);

  return null;
}
