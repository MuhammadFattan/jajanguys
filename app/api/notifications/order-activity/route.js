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

    if ((await getActivePushRole(admin, user.id)) !== "student") {
      return Response.json(
        {
          error: "Hanya pelanggan aktif yang dapat mengirim aktivitas pesanan.",
        },
        { status: 403 },
      );
    }

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select(
        "id, user_id, status, canteen_id, customer_name, created_at, updated_at",
      )
      .eq("id", body.orderId)
      .eq("user_id", user.id)
      .single();

    if (orderError) throw orderError;

    const { data: canteen, error: canteenError } = await admin
      .from("canteens")
      .select("name, owner_id")
      .eq("id", order.canteen_id)
      .single();

    if (canteenError) throw canteenError;

    const isNewOrder =
      order.status === "Menunggu" &&
      Date.now() - new Date(order.created_at).getTime() < 5 * 60 * 1000;

    const isCancellation = order.status === "Dibatalkan";

    if (!isNewOrder && !isCancellation) {
      return Response.json(
        { error: "Aktivitas pesanan tidak dapat dikirim." },
        { status: 409 },
      );
    }

    // Periksa kedua jalur notifikasi.
    const [
      { data: subscriptions, error: subscriptionError },
      { data: devices, error: deviceError },
    ] = await Promise.all([
      admin
        .from("web_push_subscriptions")
        .select("endpoint")
        .eq("user_id", canteen.owner_id),

      admin
        .from("device_push_tokens")
        .select("token")
        .eq("user_id", canteen.owner_id),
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

    const eventType = isNewOrder ? "order_created" : "order_cancelled";

    const eventKey = isNewOrder
      ? `order_created:${order.created_at}`
      : `order_cancelled:${order.updated_at}`;

    claim = await claimPushDelivery(admin, {
      order_id: order.id,
      recipient_id: canteen.owner_id,
      event_key: eventKey,
      event_type: eventType,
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

    const title = isNewOrder ? "Pesanan baru" : "Pesanan dibatalkan";

    const message = isNewOrder
      ? `${order.customer_name || "Pelanggan"} membuat pesanan di ${canteen.name}.`
      : `Pelanggan membatalkan pesanan dari ${canteen.name}.`;

    const result = await sendPushToUser({
      admin,
      userId: canteen.owner_id,
      title,
      body: message,
      url: "/owner/orders",
      tag: `order-activity-${order.id}`,
    });

    if (!result.subscribed) {
      await completePushDelivery(admin, claim.id, 0, 0);

      return Response.json({
        sent: 0,
        failed: 0,
        subscribed: false,
      });
    }

    if (result.sent === 0 && result.failed > 0) {
      await releasePushDelivery(admin, claim.id);

      return Response.json(
        {
          error:
            "FCM dan Web Push gagal mengirim notifikasi kepada pemilik kantin.",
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
    console.error("ORDER_ACTIVITY_ERROR", {
      message: error?.message,
      code: error?.code,
      statusCode: error?.statusCode,
      name: error?.name,
      stack: error?.stack,
    });

    if (admin && claim?.claimed) {
      try {
        await releasePushDelivery(admin, claim.id);
      } catch (releaseError) {
        console.error("PUSH_RELEASE_ERROR", {
          message: releaseError?.message,
          code: releaseError?.code,
        });
      }
    }

    return Response.json(
      { error: "Push notification gagal dikirim." },
      { status: 503 },
    );
  }
}
