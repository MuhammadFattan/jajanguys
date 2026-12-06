import { createClient } from "@supabase/supabase-js";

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
      { error: "Konfigurasi penghapusan akun belum lengkap." },
      { status: 503 },
    );
  }
  if (!accessToken) {
    return Response.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: userData, error: userError } =
      await userClient.auth.getUser(accessToken);
    if (userError || !userData.user) {
      return Response.json({ error: "Sesi tidak valid." }, { status: 401 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: orderProofs, error: proofError } = await adminClient
      .from("orders")
      .select("payment_proof_path")
      .eq("user_id", userData.user.id)
      .not("payment_proof_path", "is", null);
    if (proofError) throw proofError;

    const paths = (orderProofs || [])
      .map((row) => row.payment_proof_path)
      .filter((path) => typeof path === "string" && path.length > 0);
    if (paths.length) {
      await adminClient.storage.from("payment-proofs").remove(paths);
    }

    const { error: rpcError } = await userClient.rpc("delete_my_account");
    if (rpcError) throw rpcError;

    const { error: deleteError } =
      await adminClient.auth.admin.deleteUser(userData.user.id);
    if (deleteError) throw deleteError;

    return Response.json({ deleted: true });
  } catch (error) {
    console.error("Account deletion failed:", error);
    return Response.json(
      { error: "Akun tidak dapat dihapus. Silakan coba lagi atau hubungi dukungan." },
      { status: 400 },
    );
  }
}
