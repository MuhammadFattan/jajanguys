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
    .select("status, sent_count, failed_count")
    .eq("order_id", event.order_id)
    .eq("recipient_id", event.recipient_id)
    .eq("event_key", event.event_key)
    .maybeSingle();
  if (existingError) throw existingError;
  if (!existing) throw error;

  return {
    claimed: false,
    status: existing.status,
    sent: existing.sent_count,
    failed: existing.failed_count,
  };
}

export async function completePushDelivery(admin, eventId, sent, failed) {
  const status = sent === 0 ? "failed" : failed > 0 ? "partial" : "sent";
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
