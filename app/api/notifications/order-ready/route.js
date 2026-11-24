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
    if (
      !["owner", "admin"].includes(profile.role) ||
      profile.status !== "Aktif"
    ) {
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
      .select("id, user_id, status, canteen_id")
      .eq("id", body.orderId)
      .single();
    if (orderError) throw orderError;
    const { data: canteen, error: canteenError } = await admin
      .from("canteens")
      .select("name, owner_id")
      .eq("id", order.canteen_id)
      .single();
    if (canteenError) throw canteenError;
    if (profile.role !== "admin" && canteen.owner_id !== user.id) {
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
      return Response.json(
        { error: "Push notification gagal dikirim ke perangkat pembeli." },
        { status: 503 },
      );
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
