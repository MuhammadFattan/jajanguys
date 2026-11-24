import { getAuthenticatedPushUser } from "@/lib/notification-auth";

const PUSH_SERVICE_HOSTS = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
];

const isValidEndpoint = (value) => {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      PUSH_SERVICE_HOSTS.some(
        (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
};

const isValidSubscription = (value) =>
  value &&
  typeof value === "object" &&
  isValidEndpoint(value.endpoint) &&
  typeof value.keys?.p256dh === "string" &&
  value.keys.p256dh.length <= 256 &&
  typeof value.keys?.auth === "string" &&
  value.keys.auth.length <= 256;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  let context;
  try {
    context = await getAuthenticatedPushUser(request);
  } catch (error) {
    console.error("Push subscription setup error:", error);
    return Response.json(
      { error: "Konfigurasi push notification belum lengkap." },
      { status: 503 },
    );
  }
  if (!context) {
    return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
  }
  const { user, admin } = context;
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    return Response.json(
      { error: "Profil pengguna tidak dapat diperiksa." },
      { status: 503 },
    );
  }
  if (
    !["student", "owner"].includes(profile?.role) ||
    profile.status !== "Aktif"
  ) {
    return Response.json(
      {
        error:
          "Notifikasi hanya tersedia untuk akun pelanggan atau pemilik aktif.",
      },
      { status: 403 },
    );
  }

  if (body.action === "status") {
    if (!isValidEndpoint(body.endpoint)) {
      return Response.json(
        { error: "Endpoint push tidak valid." },
        { status: 400 },
      );
    }
    const { data, error } = await admin
      .from("web_push_subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .eq("endpoint", body.endpoint)
      .maybeSingle();
    if (error) {
      return Response.json(
        { error: "Status langganan tidak dapat dimuat." },
        { status: 503 },
      );
    }
    return Response.json({ subscribed: Boolean(data) });
  }

  if (body.action !== "subscribe" || !isValidSubscription(body.subscription)) {
    return Response.json(
      { error: "Langganan push tidak valid." },
      { status: 400 },
    );
  }

  const { error } = await admin.from("web_push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: body.subscription.endpoint,
      subscription: body.subscription,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    return Response.json(
      { error: "Langganan push tidak dapat disimpan." },
      { status: 503 },
    );
  }
  return Response.json({ subscribed: true });
}

export async function DELETE(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  if (!isValidEndpoint(body.endpoint)) {
    return Response.json(
      { error: "Endpoint push tidak valid." },
      { status: 400 },
    );
  }

  let context;
  try {
    context = await getAuthenticatedPushUser(request);
  } catch (error) {
    console.error("Push subscription setup error:", error);
    return Response.json(
      { error: "Konfigurasi push notification belum lengkap." },
      { status: 503 },
    );
  }
  if (!context) {
    return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
  }
  const { user, admin } = context;
  const { error } = await admin
    .from("web_push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", body.endpoint);
  if (error) {
    return Response.json(
      { error: "Langganan push tidak dapat dihapus." },
      { status: 503 },
    );
  }
  return Response.json({ subscribed: false });
}
