import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function cookieValue(preferences) {
  return encodeURIComponent(JSON.stringify({
    essential: true,
    analytics: Boolean(preferences.analytics),
    functional: Boolean(preferences.functional),
    policyVersion: "1.0",
    recordedAt: new Date().toISOString(),
  }));
}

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

  const preferences = {
    analytics: body.analytics === true,
    functional: body.functional === true,
  };
  const secure = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://")
    ? "; Secure"
    : "";
  const response = Response.json({ saved: true, preferences });
  response.headers.set(
    "Set-Cookie",
    `jajanguys-cookie-consent=${cookieValue(preferences)}; Path=/; Max-Age=15552000; SameSite=Lax; HttpOnly${secure}`,
  );
  return response;
}

export async function DELETE() {
  const response = Response.json({ withdrawn: true });
  response.headers.set(
    "Set-Cookie",
    "jajanguys-cookie-consent=; Path=/; Max-Age=0; SameSite=Lax",
  );
  return response;
}
