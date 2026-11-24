// Klaim lebih lama dari ini dianggap macet (fungsi mati sebelum complete/release)
// dan boleh diambil alih oleh percobaan berikutnya.
const STALE_PENDING_MS = 2 * 60 * 1000;

export async function claimPushDelivery(admin, event) {
  const { data, error } = await admin
    .from("web_push_notification_events")
    .insert(event)
    .select("id")
    .maybeSingle();

  if (!error) {
    if (!data) throw new Error("Push event tidak dapat diklaim.");
    return { claimed: true, id: data.id };
  }
  if (error.code !== "23505") throw error;

  const { data: existing, error: existingError } = await admin
    .from("web_push_notification_events")
    .select("id, status, sent_count, failed_count, updated_at")
    .eq("order_id", event.order_id)
    .eq("recipient_id", event.recipient_id)
    .eq("event_key", event.event_key)
    .maybeSingle();
  if (existingError) throw existingError;
  if (!existing) throw error;

  // Ambil alih klaim pending yang macet. Compare-and-swap pada updated_at
  // memastikan hanya satu proses yang menang jika beberapa mencoba bersamaan.
  if (
    existing.status === "pending" &&
    Date.now() - new Date(existing.updated_at).getTime() > STALE_PENDING_MS
  ) {
    const { data: taken, error: takeError } = await admin
      .from("web_push_notification_events")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", existing.id)
      .eq("status", "pending")
      .eq("updated_at", existing.updated_at)
      .select("id")
      .maybeSingle();
    if (takeError) throw takeError;
    if (taken) return { claimed: true, id: taken.id };
  }

  return {
    claimed: false,
    status: existing.status,
    sent: existing.sent_count,
    failed: existing.failed_count,
  };
}

export async function completePushDelivery(admin, eventId, sent, failed) {
  let status;
  if (sent === 0) status = failed === 0 ? "no_devices" : "failed";
  else status = failed > 0 ? "partial" : "sent";

  const { error } = await admin
    .from("web_push_notification_events")
    .update({
      status,
      sent_count: sent,
      failed_count: failed,
      updated_at: new Date().toISOString(),
    })
    .eq("id", eventId);
  if (error) throw error;
}

export async function releasePushDelivery(admin, eventId) {
  const { error } = await admin
    .from("web_push_notification_events")
    .delete()
    .eq("id", eventId);
  if (error) throw error;
}
