import { createClient } from "@supabase/supabase-js";

export function normalizeIndonesianPhone(value) {
  const trimmed = String(value || "").trim();
  const digits = trimmed.replace(/\D/g, "");
  let normalized;

  if (trimmed.startsWith("+") && digits.startsWith("62")) {
    normalized = `+${digits}`;
  } else if (digits.startsWith("0")) {
    normalized = `+62${digits.slice(1)}`;
  } else if (digits.startsWith("62")) {
    normalized = `+${digits}`;
  } else {
    throw new Error("Gunakan nomor telepon Indonesia, misalnya 08xxxxxxxxxx.");
  }

  if (!/^\+628\d{8,11}$/.test(normalized)) {
    throw new Error("Nomor telepon Indonesia tidak valid.");
  }
  return normalized;
}

export function getAdminSupabaseClient() {
  const key =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !key) {
    throw new Error(
      "SUPABASE_SECRET_KEY atau SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.",
    );
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
