import { createClient } from "@supabase/supabase-js";
import { normalizeIndonesianPhone } from "@/lib/server-integrations";
import { getSiteUrl } from "@/lib/site-url";

const requiredText = (value, label, minLength, maxLength) => {
  if (
    typeof value !== "string" ||
    value.trim().length < minLength ||
    value.trim().length > maxLength
  ) {
    throw new Error(`${label} tidak valid.`);
  }
  return value.trim();
};

export const runtime = "nodejs";

export async function POST(request) {
  const authorization = request.headers.get("authorization") || "";
  const accessToken = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return Response.json(
      { error: "Konfigurasi Supabase server belum lengkap." },
      { status: 503 },
    );
  }
  if (!accessToken) {
    return Response.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: userData, error: userError } =
      await userClient.auth.getUser(accessToken);
    if (userError || !userData.user) {
      return Response.json(
        { error: "Sesi admin tidak valid." },
        { status: 401 },
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("role, status")
      .eq("id", userData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "admin" || profile.status !== "Aktif") {
      return Response.json(
        { error: "Hanya admin yang dapat mengundang pemilik." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const email = requiredText(body.email, "Email", 6, 254).toLowerCase();
    const username = requiredText(
      body.username,
      "Username",
      3,
      30,
    ).toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      throw new Error(
        "Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, dan tanda hubung.",
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Alamat email tidak valid.");
    }

    let phone;
    try {
      phone = normalizeIndonesianPhone(body.phone);
    } catch (error) {
      throw new Error(error.message || "Nomor telepon tidak valid.");
    }

    const { error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${getSiteUrl()}/reset-password`,
        data: {
          name: requiredText(body.name, "Nama pemilik", 2, 100),
          username,
          phone,
          role: "owner",
          canteen_name: requiredText(body.canteenName, "Nama kantin", 2, 120),
          location: requiredText(body.location, "Lokasi", 2, 180),
          description:
            typeof body.description === "string"
              ? body.description.trim().slice(0, 500)
              : "",
          products_list: requiredText(body.products, "Daftar produk", 5, 2000),
        },
      });
    if (inviteError) throw inviteError;

    return Response.json({ invited: true }, { status: 201 });
  } catch (error) {
    console.error("Invite owner route error:", error);
    return Response.json(
      { error: error.message || "Undangan pemilik gagal dikirim." },
      { status: 400 },
    );
  }
}
