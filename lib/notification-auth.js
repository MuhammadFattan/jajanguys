import { createClient } from "@supabase/supabase-js";
import { getAdminSupabaseClient } from "@/lib/server-integrations";

export async function getAuthenticatedPushUser(request) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!token) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Konfigurasi Supabase public belum lengkap.");
  }

  const client = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data, error } = await client.auth.getUser(token);

  if (error || !data.user) return null;

  return {
    user: data.user,
    admin: getAdminSupabaseClient(),
  };
}

export async function getActivePushRole(admin, userId) {
  const { data, error } = await admin.rpc("get_active_push_role", {
    p_user_id: userId,
  });

  if (error) throw error;

  return data;
}
