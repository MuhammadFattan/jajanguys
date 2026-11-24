import {
  getActivePushRole,
  getAuthenticatedPushUser,
} from "@/lib/notification-auth";
import { sendWebPush } from "@/lib/web-push";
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

  try {
    const context = await getAuthenticatedPushUser(request);
    if (!context) {
      return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
    }
    const { user, admin } = context;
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

    const { data: subscriptions, error: subscriptionError } = await admin
      .from("web_push_subscriptions")
      .select("endpoint, subscription")
      .eq("user_id", canteen.owner_id);
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions.length) {
      return Response.json({ sent: 0, subscribed: false });
    }

    const eventType = isNewOrder ? "order_created" : "order_cancelled";
    const eventKey = isNewOrder
      ? `order_created:${order.created_at}`
      : `order_cancelled:${order.updated_at}`;
    const claim = await claimPushDelivery(admin, {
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

    // Hasil per perangkat:
    //   true  -> terkirim
    //   false -> endpoint kedaluwarsa (404/410), sudah dihapus; kondisi normal
    //   throw -> gagal sungguhan
    const results = await Promise.allSettled(
      subscriptions.map(async (entry) => {
        try {
          await sendWebPush(entry.subscription, {
            title,
            body: message,
            url: "/owner/orders",
            tag: `order-activity-${order.id}`,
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
          console.error(
            "Web Push delivery failed:",
            error.statusCode || error.message,
          );
          throw error;
        }
      }),
    );
    const sent = results.filter(
      (result) => result.status === "fulfilled" && result.value,
    ).length;
    const failed = results.filter(
      (result) => result.status === "rejected",
    ).length;

    // Semua perangkat sudah kedaluwarsa: bukan error, tidak perlu retry.
    if (!sent && !failed) {
      try {
        await completePushDelivery(admin, claim.id, 0, 0);
      } catch (error) {
        console.error("Could not record push delivery result:", error);
      }
      return Response.json({ sent: 0, subscribed: false });
    }

    // Gagal sungguhan di semua perangkat: lepas klaim agar bisa dicoba lagi.
    if (!sent) {
      try {
        await releasePushDelivery(admin, claim.id);
      } catch (error) {
        console.error("Could not release failed push event:", error);
      }
      return Response.json(
        { error: "Push notification gagal dikirim ke pemilik kantin." },
        { status: 503 },
      );
    }

    try {
      await completePushDelivery(admin, claim.id, sent, failed);
    } catch (error) {
      console.error("Could not record push delivery result:", error);
    }
    return Response.json({ sent, failed, subscribed: true });
  } catch (error) {
    console.error("Order activity push error:", error);
    return Response.json(
      { error: "Push notification gagal dikirim." },
      { status: 503 },
    );
  }
}
