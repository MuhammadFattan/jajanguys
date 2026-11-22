export async function POST() {
  return Response.json(
    { error: "Verifikasi nomor dengan OTP sedang dinonaktifkan sementara." },
    { status: 410 },
  );
}
