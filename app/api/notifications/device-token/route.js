import {
  getActivePushRole,
  getAuthenticatedPushUser,
} from "@/lib/notification-auth";

export const runtime = "nodejs";

async function getPushContext(request) {
  const context = await getAuthenticatedPushUser(request);

  if (!context) {
    return {
      error: Response.json({ error: "Sesi tidak valid." }, { status: 401 }),
    };
  }

  const { user, admin } = context;
  const role = await getActivePushRole(admin, user.id);

  if (!["student", "owner"].includes(role)) {
    return {
      error: Response.json(
        { error: "Akun tidak memiliki akses notifikasi." },
        { status: 403 },
      ),
    };
  }

  return { user, admin, role };
}

async function readBody(request) {
  try {
    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return null;
    }

    return body;
  } catch {
    return null;
  }
}

function isValidToken(token) {
  return (
    typeof token === "string" &&
    token.length >= 20 &&
    token.length <= 4096 &&
    !/\s/.test(token)
  );
}

export async function POST(request) {
  const body = await readBody(request);

  if (!body || !isValidToken(body.token)) {
    return Response.json({ error: "Token FCM tidak valid." }, { status: 400 });
  }

  let context;

  try {
    context = await getPushContext(request);
  } catch (error) {
    console.error("FCM authentication error:", error);

    return Response.json(
      { error: "Autentikasi notifikasi gagal." },
      { status: 503 },
    );
  }

  if (context.error) return context.error;

  const { user, admin, role } = context;

  console.log("FCM_TOKEN_REGISTRATION_ATTEMPT", {
    userId: user.id,
    role,
    tokenSuffix: body.token.slice(-8),
  });
  const { error } = await admin.from("device_push_tokens").upsert(
    {
      user_id: user.id,
      token: body.token,
      platform: "android",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "token" },
  );

  console.log("FCM_TOKEN_REGISTRATION_SUCCESS", {
    userId: user.id,
    role,
  });

  if (error) {
    console.error("FCM token registration failed:", error);

    return Response.json(
      { error: "Token FCM gagal disimpan." },
      { status: 503 },
    );
  }

  return Response.json({ registered: true });
}

export async function DELETE(request) {
  const body = await readBody(request);

  if (!body || !isValidToken(body.token)) {
    return Response.json({ error: "Token FCM tidak valid." }, { status: 400 });
  }

  let context;

  try {
    context = await getPushContext(request);
  } catch (error) {
    console.error("FCM authentication error:", error);

    return Response.json(
      { error: "Autentikasi notifikasi gagal." },
      { status: 503 },
    );
  }

  if (context.error) return context.error;

  const { user, admin } = context;

  const { error } = await admin
    .from("device_push_tokens")
    .delete()
    .eq("user_id", user.id)
    .eq("token", body.token);

  if (error) {
    console.error("FCM token deletion failed:", error);

    return Response.json(
      { error: "Token FCM gagal dihapus." },
      { status: 503 },
    );
  }

  return Response.json({ registered: false });
}
