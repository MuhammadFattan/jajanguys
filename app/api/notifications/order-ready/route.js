import {
  getActivePushRole,
  getAuthenticatedPushUser,
} from "@/lib/notification-auth";

import { sendPushToUser } from "@/lib/push-notification-delivery";

import {
  claimPushDelivery,
  completePushDelivery,
  releasePushDelivery,
} from "@/lib/push-delivery";

export const runtime = "nodejs";

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof body.orderId !== "string" ||
    !body.orderId
  ) {
    return Response.json(
      { error: "Nomor pesanan tidak valid." },
      { status: 400 },
    );
  }

  let admin;
  let claim;

  try {
    const context = await getAuthenticatedPushUser(request);

    if (!context) {
      return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
    }

    const { user } = context;
    admin = context.admin;

    const role = await getActivePushRole(admin, user.id);

    if (!["owner", "admin"].includes(role)) {
      return Response.json(
        {
          error:
            "Hanya pemilik kantin aktif atau admin yang dapat mengirim push.",
        },
        { status: 403 },
      );
    }

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, user_id, status, canteen_id, updated_at")
      .eq("id", body.orderId)
      .single();

    if (orderError) throw orderError;

    const { data: canteen, error: canteenError } = await admin
      .from("canteens")
      .select("name, owner_id")
      .eq("id", order.canteen_id)
      .single();

    if (canteenError) throw canteenError;

    if (role !== "admin" && canteen.owner_id !== user.id) {
      return Response.json(
        { error: "Tidak memiliki akses ke pesanan ini." },
        { status: 403 },
      );
    }

    const statusMessages = {
      Diproses: {
        title: "Pesanan mulai diproses",
        body: `Kantin ${canteen.name} mulai menyiapkan pesananmu.`,
      },

      "Siap Diambil": {
        title: "Pesanan siap diambil",
        body: `Pesananmu dari ${canteen.name} sudah siap. Silakan ambil di kantin.`,
        requireInteraction: true,
      },

      Selesai: {
        title: "Pesanan selesai",
        body: `Pesananmu dari ${canteen.name} telah selesai.`,
      },

      Dibatalkan: {
        title: "Pesanan dibatalkan",
        body: `Pesananmu dari ${canteen.name} telah dibatalkan.`,
      },
    };

    if (!statusMessages[order.status]) {
      return Response.json(
        { error: "Status pesanan ini tidak mendukung notifikasi." },
        { status: 409 },
      );
    }

    // Periksa kedua kanal: Web Push dan FCM.
    const [
      { data: subscriptions, error: subscriptionError },
      { data: devices, error: deviceError },
    ] = await Promise.all([
      admin
        .from("web_push_subscriptions")
        .select("endpoint")
        .eq("user_id", order.user_id),

      admin
        .from("device_push_tokens")
        .select("token")
        .eq("user_id", order.user_id),
    ]);

    if (subscriptionError) throw subscriptionError;
    if (deviceError) throw deviceError;

    if (!subscriptions.length && !devices.length) {
      return Response.json({
        sent: 0,
        failed: 0,
        subscribed: false,
      });
    }

    // Satu event hanya boleh diproses satu kali.
    const eventKey = `order_status:${order.status}:${order.updated_at}`;

    claim = await claimPushDelivery(admin, {
      order_id: order.id,
      recipient_id: order.user_id,
      event_key: eventKey,
      event_type: "order_status",
    });

    if (!claim.claimed) {
      return Response.json({
        sent: claim.sent,
        failed: claim.failed,
        subscribed: true,
        duplicate: true,
        pending: claim.status === "pending",
      });
    }

    // Kirim melalui FCM dan Web Push.
    const result = await sendPushToUser({
      admin,
      userId: order.user_id,
      title: statusMessages[order.status].title,
      body: statusMessages[order.status].body,
      url: `/orders/${order.id}`,
      tag: `order-status-${order.id}`,
      requireInteraction:
        statusMessages[order.status].requireInteraction || false,
    });

    // Semua kanal ternyata sudah tidak memiliki perangkat aktif.
    if (result.sent === 0 && result.failed === 0) {
      await completePushDelivery(admin, claim.id, 0, 0);

      return Response.json({
        sent: 0,
        failed: 0,
        subscribed: false,
      });
    }

    // Kedua kanal gagal mengirim. Lepaskan klaim agar dapat dicoba lagi.
    if (result.sent === 0 && result.failed > 0) {
      await releasePushDelivery(admin, claim.id);

      return Response.json(
        {
          error: "FCM dan Web Push gagal mengirim notifikasi kepada pelanggan.",
        },
        { status: 503 },
      );
    }

    await completePushDelivery(admin, claim.id, result.sent, result.failed);

    return Response.json({
      ...result,
      subscribed: true,
    });
  } catch (error) {
    console.error("Order status push error:", error);

    if (admin && claim?.claimed) {
      try {
        await releasePushDelivery(admin, claim.id);
      } catch (releaseError) {
        console.error("Could not release push delivery claim:", releaseError);
      }
    }

    return Response.json(
      { error: "Push notification gagal dikirim." },
      { status: 503 },
    );
  }
}
