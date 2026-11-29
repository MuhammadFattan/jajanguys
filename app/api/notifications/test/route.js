import {
  getActivePushRole,
  getAuthenticatedPushUser,
} from "@/lib/notification-auth";

import { getFirebaseAdminMessaging } from "@/lib/firebase-admin";

export const runtime = "nodejs";

export async function POST(request) {
  // 1. Validasi sesi pengguna
  let context;

  try {
    context = await getAuthenticatedPushUser(request);
  } catch (error) {
    console.error("FCM test authentication error:", error);

    return Response.json({ error: "Autentikasi gagal." }, { status: 503 });
  }

  if (!context) {
    return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
  }

  const { user, admin } = context;

  // 2. Pastikan pengguna memiliki role yang diizinkan
  try {
    const role = await getActivePushRole(admin, user.id);

    if (!["student", "owner"].includes(role)) {
      return Response.json(
        { error: "Akun tidak memiliki akses notifikasi." },
        { status: 403 },
      );
    }
  } catch (error) {
    console.error("FCM test role validation error:", error);

    return Response.json({ error: "Validasi akun gagal." }, { status: 503 });
  }

  // 3. Ambil token FCM milik pengguna
  const { data: devices, error: databaseError } = await admin
    .from("device_push_tokens")
    .select("token")
    .eq("user_id", user.id);

  if (databaseError) {
    console.error("FCM test database error:", databaseError);

    return Response.json(
      { error: "Gagal mengambil token perangkat." },
      { status: 503 },
    );
  }

  if (!devices?.length) {
    return Response.json(
      { error: "Belum ada perangkat yang terdaftar." },
      { status: 404 },
    );
  }

  // 4. Kirim notifikasi melalui Firebase Admin SDK
  try {
    const messaging = getFirebaseAdminMessaging();

    const result = await messaging.sendEachForMulticast({
      tokens: devices.map((device) => device.token),

      notification: {
        title: "JajanGuys",
        body: "Berhasil! Notifikasi FCM sudah terhubung ke perangkatmu.",
      },

      data: {
        type: "test",
        url: "/",
      },

      android: {
        priority: "high",
        notification: {
          sound: "default",
        },
      },
    });

    // 5. Hapus token yang sudah tidak valid
    const invalidTokens = [];

    result.responses.forEach((response, index) => {
      if (
        !response.success &&
        [
          "messaging/registration-token-not-registered",
          "messaging/invalid-registration-token",
        ].includes(response.error?.code)
      ) {
        invalidTokens.push(devices[index].token);
      }
    });

    if (invalidTokens.length) {
      const { error: cleanupError } = await admin
        .from("device_push_tokens")
        .delete()
        .eq("user_id", user.id)
        .in("token", invalidTokens);

      if (cleanupError) {
        console.error("FCM invalid token cleanup error:", cleanupError);
      }
    }

    return Response.json({
      success: result.successCount > 0,
      sent: result.successCount,
      failed: result.failureCount,
      total: devices.length,
    });
  } catch (error) {
    console.error("FCM test sending error:", error);

    return Response.json(
      { error: "Pengiriman notifikasi FCM gagal." },
      { status: 503 },
    );
  }
}
