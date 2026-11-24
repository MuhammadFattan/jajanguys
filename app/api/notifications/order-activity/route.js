import { getAuthenticatedPushUser } from "@/lib/notification-auth";
import { sendWebPush } from "@/lib/web-push";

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
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .single();
    if (profileError) throw profileError;
    if (profile.role !== "student" || profile.status !== "Aktif") {
      return Response.json(
        {
          error: "Hanya pelanggan aktif yang dapat mengirim aktivitas pesanan.",
        },
        { status: 403 },
      );
    }

    const { data: order, error: orderError } = await admin
      .from("orders")
      .select("id, user_id, status, canteen_id, created_at")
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

    const title = isNewOrder ? "Pesanan baru" : "Pesanan dibatalkan";
    const message = isNewOrder
      ? `${order.customer_name || "Pelanggan"} membuat pesanan di ${canteen.name}.`
      : `Pelanggan membatalkan pesanan dari ${canteen.name}.`;
    const results = await Promise.allSettled(
      subscriptions.map(async (entry) => {
        try {
          await sendWebPush(entry.subscription, {
            title,
            body: message,
            url: "/owner/orders",
            tag: `order-activity-${order.id}`,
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
    return Response.json({
      sent,
      failed: results.length - sent,
      subscribed: true,
    });
  } catch (error) {
    console.error("Order activity push error:", error);
    return Response.json(
      { error: error.message || "Push notification gagal dikirim." },
      { status: 503 },
    );
  }
}
