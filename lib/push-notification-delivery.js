import { getFirebaseAdminMessaging } from "@/lib/firebase-admin";
import { sendWebPush } from "@/lib/web-push";

const INVALID_FCM_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

export async function sendPushToUser({
  admin,
  userId,
  title,
  body,
  url,
  tag,
  requireInteraction = false,
}) {
  const [
    { data: subscriptions, error: webError },
    { data: devices, error: deviceError },
  ] = await Promise.all([
    admin
      .from("web_push_subscriptions")
      .select("endpoint, subscription")
      .eq("user_id", userId),

    admin.from("device_push_tokens").select("token").eq("user_id", userId),
  ]);

  if (webError) throw webError;
  if (deviceError) throw deviceError;

  const hasRecipients = subscriptions.length > 0 || devices.length > 0;

  if (!hasRecipients) {
    return {
      subscribed: false,
      sent: 0,
      failed: 0,
      webPushSent: 0,
      fcmSent: 0,
    };
  }

  const webResults = await Promise.allSettled(
    subscriptions.map(async (entry) => {
      try {
        await sendWebPush(entry.subscription, {
          title,
          body,
          url,
          tag,
          requireInteraction,
        });
        return true;
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          const { error: deleteError } = await admin
            .from("web_push_subscriptions")
            .delete()
            .eq("endpoint", entry.endpoint);

          if (deleteError) throw deleteError;
          return false;
        }

        throw error;
      }
    }),
  );

  const webPushSent = webResults.filter(
    (result) => result.status === "fulfilled" && result.value,
  ).length;

  let fcmSent = 0;
  let fcmFailed = 0;

  if (devices.length > 0) {
    const messaging = getFirebaseAdminMessaging();

    // FCM menerima maksimal 500 token dalam satu pengiriman.
    for (let i = 0; i < devices.length; i += 500) {
      const batch = devices.slice(i, i + 500);
      const tokens = batch.map((device) => device.token);

      const response = await messaging.sendEachForMulticast({
        tokens,
        notification: {
          title,
          body,
        },
        data: {
          url: String(url || "/"),
          tag: String(tag || "jajanguys"),
        },
        android: {
          priority: "high",
          notification: {
            sound: "default",
          },
        },
      });

      fcmSent += response.successCount;
      fcmFailed += response.failureCount;

      const invalidTokens = [];

      response.responses.forEach((result, index) => {
        if (!result.success && INVALID_FCM_CODES.has(result.error?.code)) {
          invalidTokens.push(tokens[index]);
        }
      });

      if (invalidTokens.length > 0) {
        const { error: deleteError } = await admin
          .from("device_push_tokens")
          .delete()
          .eq("user_id", userId)
          .in("token", invalidTokens);

        if (deleteError) throw deleteError;
      }
    }
  }

  const webPushFailed = webResults.filter(
    (result) => result.status === "rejected",
  ).length;

  return {
    subscribed: true,
    sent: webPushSent + fcmSent,
    failed: webPushFailed + fcmFailed,
    webPushSent,
    fcmSent,
  };
}
