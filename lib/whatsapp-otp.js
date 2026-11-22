import { createHmac, randomInt } from "node:crypto";
import { getAdminSupabaseClient } from "@/lib/server-integrations";

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const HOUR = 3600;

export class OtpError extends Error {
  constructor(message, status = 400, retryAfter) {
    super(message);
    this.name = "OtpError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function getConfig() {
  const {
    WHATSAPP_ACCESS_TOKEN,
    WHATSAPP_PHONE_NUMBER_ID,
    WHATSAPP_OTP_TEMPLATE_NAME,
    WHATSAPP_TEMPLATE_LANG = "id",
    WHATSAPP_GRAPH_VERSION = "v23.0",
    OTP_HASH_SECRET,
  } = process.env;

  if (
    !WHATSAPP_ACCESS_TOKEN ||
    !WHATSAPP_PHONE_NUMBER_ID ||
    !WHATSAPP_OTP_TEMPLATE_NAME
  ) {
    throw new Error("Konfigurasi WhatsApp Cloud API belum lengkap.");
  }
  if (!OTP_HASH_SECRET || OTP_HASH_SECRET.length < 32) {
    throw new Error("OTP_HASH_SECRET harus dikonfigurasi minimal 32 karakter.");
  }

  return {
    token: WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: WHATSAPP_PHONE_NUMBER_ID,
    templateName: WHATSAPP_OTP_TEMPLATE_NAME,
    language: WHATSAPP_TEMPLATE_LANG,
    version: WHATSAPP_GRAPH_VERSION,
    secret: OTP_HASH_SECRET,
  };
}

function normalizeEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function hashCode(phone, email, code, secret) {
  return createHmac("sha256", secret)
    .update(`${phone}:${normalizeEmail(email)}:${code}`)
    .digest("hex");
}

async function enforceRateLimit(supabase, key, limit, windowSeconds, message) {
  const { data, error } = await supabase.rpc("hit_otp_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw error;
  if (data !== true) {
    throw new OtpError(message, 429, windowSeconds);
  }
}

async function sendTemplate(config, phone, code) {
  const response = await fetch(
    `https://graph.facebook.com/${config.version}/${config.phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone.replace(/^\+/, ""),
        type: "template",
        template: {
          name: config.templateName,
          language: { code: config.language },
          components: [
            { type: "body", parameters: [{ type: "text", text: code }] },
            {
              type: "button",
              sub_type: "url",
              index: "0",
              parameters: [{ type: "text", text: code }],
            },
          ],
        },
      }),
    },
  );

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("WhatsApp Cloud API error:", result?.error);
    const errorCode = result?.error?.code;
    if (errorCode === 131030) {
      throw new OtpError(
        "Nomor ini belum terdaftar sebagai penerima uji di akun WhatsApp (mode pengembangan).",
        400,
      );
    }
    if (errorCode === 131026) {
      throw new OtpError("Nomor ini tidak terdaftar di WhatsApp.", 400);
    }
    throw new OtpError(
      "Gagal mengirim OTP lewat WhatsApp. Coba lagi sebentar lagi.",
      503,
    );
  }
}

export async function requestWhatsAppOtp({ phone, email, ip }) {
  const config = getConfig();
  const supabase = getAdminSupabaseClient();
  const normalizedEmail = normalizeEmail(email);

  // Batasi pengiriman berdasarkan nomor, email, dan IP.
  await enforceRateLimit(
    supabase,
    `cooldown:${phone}`,
    1,
    RESEND_COOLDOWN_SECONDS,
    `Tunggu ${RESEND_COOLDOWN_SECONDS} detik sebelum meminta kode lagi.`,
  );
  await enforceRateLimit(
    supabase,
    `phone:${phone}`,
    5,
    HOUR,
    "Terlalu banyak permintaan OTP untuk nomor ini. Coba lagi dalam 1 jam.",
  );
  await enforceRateLimit(
    supabase,
    `email:${normalizedEmail}`,
    5,
    HOUR,
    "Terlalu banyak permintaan OTP untuk email ini. Coba lagi dalam 1 jam.",
  );
  if (ip) {
    await enforceRateLimit(
      supabase,
      `ip:${ip}`,
      10,
      HOUR,
      "Terlalu banyak permintaan OTP dari jaringan ini. Coba lagi dalam 1 jam.",
    );
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const { error } = await supabase.from("phone_otps").upsert(
    {
      phone,
      email: normalizedEmail,
      code_hash: hashCode(phone, normalizedEmail, code, config.secret),
      expires_at: new Date(Date.now() + OTP_TTL_MS).toISOString(),
      attempts: 0,
      created_at: new Date().toISOString(),
    },
    { onConflict: "phone" },
  );
  if (error) throw error;

  try {
    await sendTemplate(config, phone, code);
  } catch (sendError) {
    // Hapus OTP yang baru dibuat jika pengiriman gagal.
    await supabase
      .from("phone_otps")
      .delete()
      .eq("phone", phone)
      .eq("email", normalizedEmail);
    throw sendError;
  }
}

export async function verifyWhatsAppOtp({ phone, email, code }) {
  const config = getConfig();
  const supabase = getAdminSupabaseClient();
  const normalizedEmail = normalizeEmail(email);

  const { data, error } = await supabase.rpc("verify_phone_otp", {
    p_phone: phone,
    p_email: normalizedEmail,
    p_code_hash: hashCode(phone, normalizedEmail, code, config.secret),
    p_max_attempts: MAX_ATTEMPTS,
  });
  if (error) throw error;

  if (data === "ok") return true;
  if (data === "invalid") throw new OtpError("Kode OTP salah.", 400);
  if (data === "locked") {
    throw new OtpError("Terlalu banyak percobaan salah. Minta kode baru.", 429);
  }
  if (data === "mismatch") {
    throw new OtpError(
      "Kode OTP tidak cocok dengan email yang digunakan.",
      400,
    );
  }
  throw new OtpError(
    "Kode OTP kedaluwarsa atau belum diminta. Kirim ulang kode.",
    400,
  );
}
