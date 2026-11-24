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
        // Tetap tampil sampai disentuh (dibaca oleh sw.js).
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

    const { data: subscriptions, error: subscriptionError } = await admin
      .from("web_push_subscriptions")
      .select("endpoint, subscription")
      .eq("user_id", order.user_id);
    if (subscriptionError) throw subscriptionError;
    if (!subscriptions.length) {
      return Response.json({ sent: 0, subscribed: false });
    }

    // Key hanya bergantung pada status + updated_at, jadi setiap perubahan
    // status punya tepat satu notifikasi. requestId tidak lagi ikut,
    // sehingga tidak bisa dipakai untuk melewati dedup.
    const eventKey = `order_status:${order.status}:${order.updated_at}`;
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

    // Hasil per perangkat:
    //   true  -> terkirim
    //   false -> endpoint kedaluwarsa (404/410), sudah dihapus; kondisi normal
    //   throw -> gagal sungguhan
    const results = await Promise.allSettled(
      subscriptions.map(async (entry) => {
        try {
          await sendWebPush(entry.subscription, {
            ...statusMessages[order.status],
            url: `/orders/${order.id}`,
            tag: `order-status-${order.id}`,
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
    console.error("Order status push error:", error);
    return Response.json(
      { error: "Push notification gagal dikirim." },
      { status: 503 },
    );
  }
}
