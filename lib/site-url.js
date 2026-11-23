const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://jajanguys.vercel.app";

export function getSiteUrl() {
  return siteUrl.replace(/\/+$/, "");
}
