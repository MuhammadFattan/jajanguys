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
    !body.orderId ||
    (body.requestId !== undefined &&
      (typeof body.requestId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          body.requestId,
        )))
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

    const { data: subscriptions, error: subscriptionError } = await admin
      .from("web_push_subscriptions")
      .select("endpoint, subscription")
      .eq("user_id", order.user_id);
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions.length) {
      return Response.json({ sent: 0, subscribed: false });
    }

    const eventKey = [
      `order_status:${order.status}:${order.updated_at}`,
      body.requestId || "",
    ]
      .filter(Boolean)
      .join(":");
    const claim = await claimPushDelivery(admin, {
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

    const results = await Promise.allSettled(
      subscriptions.map(async (entry) => {
        try {
          await sendWebPush(entry.subscription, {
            ...statusMessages[order.status],
            url: `/orders/${order.id}`,
            tag: `order-ready-${order.id}`,
          });
          return entry.endpoint;
        } catch (error) {
          if (error.statusCode === 404 || error.statusCode === 410) {
            const { error: deleteError } = await admin
              .from("web_push_subscriptions")
              .delete()
              .eq("endpoint", entry.endpoint);
            if (deleteError) throw deleteError;
          } else {
            console.error(
              "Web Push delivery failed:",
              error.statusCode || error.message,
            );
          }
          throw error;
        }
      }),
    );

    const sent = results.filter(
      (result) => result.status === "fulfilled",
    ).length;
    const failed = results.length - sent;
    if (!sent) {
      try {
        await releasePushDelivery(admin, claim.id);
      } catch (error) {
        console.error("Could not release failed push event:", error);
      }
      return Response.json(
        { error: "Push notification gagal dikirim ke perangkat pembeli." },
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
    console.error("Order-ready push error:", error);
    return Response.json(
      { error: error.message || "Push notification gagal dikirim." },
      { status: 503 },
    );
  }
}
