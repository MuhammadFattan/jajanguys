import { getFirebaseAdminMessaging } from "@/lib/firebase-admin";

const INVALID_FCM_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

export async function sendPushToUser({ admin, userId, title, body, url, tag }) {
  // Ambil seluruh token FCM milik pengguna.
  const { data: devices, error: deviceError } = await admin
    .from("device_push_tokens")
    .select("token")
    .eq("user_id", userId);

  if (deviceError) throw deviceError;

  // Pengguna belum memiliki perangkat terdaftar.
  if (!devices || devices.length === 0) {
    return {
      subscribed: false,
      sent: 0,
      failed: 0,
      webPushSent: 0,
      fcmSent: 0,
    };
  }

  const messaging = getFirebaseAdminMessaging();

  let fcmSent = 0;
  let fcmFailed = 0;

  // FCM menerima maksimal 500 token dalam satu pengiriman.
  for (let i = 0; i < devices.length; i += 500) {
    const batch = devices.slice(i, i + 500);
    const tokens = batch.map((device) => device.token);

    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title,
        body,
        icon: "/brand/kantin-app-icon.png",
        badge: "/brand/kantin-app-icon.png",
        tag: String(tag || "jajanguys"),
      },
      data: {
        url: String(url || "/"),
        tag: String(tag || "jajanguys"),
      },
      android: {
        priority: "high",
        notification: {
          sound: "default",
          channelId: "jajanguys_orders",
          color: "#F97316",
          tag: String(tag || "jajanguys"),
        },
      },
      webpush: {
        headers: {
          Urgency: "high",
        },
        notification: {
          title,
          body,
          tag: String(tag || "jajanguys"),
        },
        fcmOptions: {
          link: String(url || "/"),
        },
      },
    });

    fcmSent += response.successCount;
    fcmFailed += response.failureCount;

    // Identifikasi token yang sudah tidak valid.
    const invalidTokens = [];

    response.responses.forEach((result, index) => {
      if (!result.success && INVALID_FCM_CODES.has(result.error?.code)) {
        invalidTokens.push(tokens[index]);
      }
    });

    // Hapus token yang sudah tidak valid dari database.
    if (invalidTokens.length > 0) {
      const { error: deleteError } = await admin
        .from("device_push_tokens")
        .delete()
        .eq("user_id", userId)
        .in("token", invalidTokens);

      if (deleteError) throw deleteError;
    }
  }

  return {
    subscribed: true,
    sent: fcmSent,
    failed: fcmFailed,
    webPushSent: 0,
    fcmSent,
  };
}
