import { sendNotification, setVapidDetails } from "web-push";

function configureWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
  const subject = process.env.WEB_PUSH_VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    throw new Error("Konfigurasi VAPID Web Push belum lengkap.");
  }
  setVapidDetails(subject, publicKey, privateKey);
}

export async function sendWebPush(subscription, payload) {
  configureWebPush();
  return sendNotification(subscription, JSON.stringify(payload), {
    TTL: 3600,
    urgency: "high",
  });
}
