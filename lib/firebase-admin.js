import { cert, getApps, initializeApp } from "firebase-admin/app";

import { getMessaging } from "firebase-admin/messaging";

export function getFirebaseAdminMessaging() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

  let privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Konfigurasi Firebase Admin belum lengkap.");
  }

  privateKey = privateKey
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n");

  const appName = "jajanguys-firebase-admin";

  const existingApp = getApps().find((app) => app.name === appName);

  const app =
    existingApp ||
    initializeApp(
      {
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      },
      appName,
    );

  return getMessaging(app);
}
