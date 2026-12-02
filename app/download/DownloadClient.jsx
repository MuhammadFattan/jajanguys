"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

function formatDate(date) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

function formatSize(bytes) {
  if (!bytes) return "-";

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DownloadClient({ release }) {
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [downloading, setDownloading] = useState(false);

  async function startDownload() {
    if (!release?.downloadUrl || downloading) return;

    setDownloadStarted(true);
    setDownloading(true);

    try {
      const response = await fetch(release.downloadUrl);
      if (!response.ok) {
        throw new Error(`Unduhan gagal dengan status ${response.status}.`);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = release.fileName || "JajanGuys.apk";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error("Gagal mengunduh APK:", error);

      const anchor = document.createElement("a");
      anchor.href = release.downloadUrl;
      anchor.download = release.fileName || "JajanGuys.apk";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } finally {
      setDownloading(false);
    }
  }

  useEffect(() => {
    if (!release?.hasApk) return;

    const timer = setTimeout(() => {
      startDownload();
    }, 1200);

    return () => clearTimeout(timer);
  }, [release]);

  const containerStyle = {
    width: "min(100%, 560px)",
    margin: "0 auto",
    padding: "54px 22px",
  };

  const cardStyle = {
    background: "#fff",
    border: "1px solid #e8eaf0",
    borderRadius: "22px",
    padding: "30px",
    boxShadow: "0 12px 36px rgba(20, 36, 71, 0.07)",
  };

  const buttonStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
    width: "100%",
    minHeight: "49px",
    marginTop: "22px",
    padding: "12px 18px",
    borderRadius: "12px",
    background: "#ee7046",
    color: "#fff",
    fontSize: "14px",
    fontWeight: 750,
    textDecoration: "none",
    border: 0,
    cursor: downloading ? "wait" : "pointer",
    opacity: downloading ? 0.78 : 1,
  };

  return (
    <section style={containerStyle}>
      <div style={{ textAlign: "center", marginBottom: "28px" }}>
        <div
          style={{
            width: "58px",
            height: "58px",
            margin: "0 auto 16px",
            borderRadius: "16px",
            overflow: "hidden",
            boxShadow: "0 9px 20px rgba(16, 28, 58, 0.16)",
          }}
        >
          <img
            src="/brand/kantin-app-icon.png"
            alt="JajanGuys"
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              objectFit: "cover",
            }}
          />
        </div>

        <p
          style={{
            color: "#ee7046",
            fontSize: "11px",
            fontWeight: 800,
            letterSpacing: "1.5px",
            margin: "0 0 8px",
          }}
        >
          JAJANGUYS ANDROID APP
        </p>

        <h1
          style={{
            color: "#101c3a",
            fontSize: "30px",
            letterSpacing: "-1px",
            margin: 0,
          }}
        >
          Download JajanGuys
        </h1>

        <p
          style={{
            color: "#748096",
            fontSize: "13px",
            lineHeight: 1.6,
            margin: "10px auto 0",
          }}
        >
          Nikmati pengalaman pemesanan makanan kantin langsung dari smartphone
          kamu.
        </p>
      </div>

      <div style={cardStyle}>
        {release?.error ? (
          <div style={{ textAlign: "center" }}>
            <h2 style={{ color: "#101c3a", fontSize: "18px" }}>
              Gagal memuat informasi
            </h2>
            <p style={{ color: "#748096", fontSize: "13px", lineHeight: 1.6 }}>
              Informasi rilis aplikasi belum dapat diambil dari GitHub. Silakan
              coba beberapa saat lagi.
            </p>
          </div>
        ) : !release ? (
          <div style={{ textAlign: "center" }}>
            <h2 style={{ color: "#101c3a", fontSize: "18px" }}>
              Belum ada versi tersedia
            </h2>
            <p style={{ color: "#748096", fontSize: "13px", lineHeight: 1.6 }}>
              APK JajanGuys belum dipublikasikan. Silakan kembali lagi setelah
              rilis aplikasi tersedia.
            </p>
          </div>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  color: "#18855f",
                  background: "#e6f5ef",
                  padding: "6px 10px",
                  borderRadius: "999px",
                  fontSize: "10px",
                  fontWeight: 800,
                }}
              >
                {release.hasApk ? "VERSI TERBARU" : "RILIS TERSEDIA"}
              </span>

              {release.publishedAt && (
                <span style={{ color: "#8993a3", fontSize: "11px" }}>
                  {formatDate(release.publishedAt)}
                </span>
              )}
            </div>

            <h2
              style={{
                color: "#101c3a",
                fontSize: "23px",
                margin: "17px 0 5px",
                overflowWrap: "anywhere",
              }}
            >
              {release.name || release.version}
            </h2>

            <p
              style={{
                color: "#748096",
                fontSize: "12px",
                margin: 0,
              }}
            >
              Versi {release.version}
            </p>

            {release.hasApk && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: release.fileSize ? "1fr 1fr" : "1fr",
                  gap: "10px",
                  marginTop: "22px",
                }}
              >
                {release.fileSize && (
                  <div
                    style={{
                      background: "#f5f6f9",
                      borderRadius: "12px",
                      padding: "13px",
                    }}
                  >
                    <small style={{ color: "#8993a3", fontSize: "10px" }}>
                      UKURAN FILE
                    </small>
                    <strong
                      style={{
                        display: "block",
                        color: "#101c3a",
                        fontSize: "14px",
                        marginTop: "5px",
                      }}
                    >
                      {formatSize(release.fileSize)}
                    </strong>
                  </div>
                )}

                <div
                  style={{
                    background: "#f5f6f9",
                    borderRadius: "12px",
                    padding: "13px",
                    overflow: "hidden",
                  }}
                >
                  <small style={{ color: "#8993a3", fontSize: "10px" }}>
                    FORMAT
                  </small>
                  <strong
                    style={{
                      display: "block",
                      color: "#101c3a",
                      fontSize: "14px",
                      marginTop: "5px",
                    }}
                  >
                    Android APK
                  </strong>
                </div>
              </div>
            )}

            <div
              style={{
                borderTop: "1px solid #e8eaf0",
                marginTop: "23px",
                paddingTop: "18px",
              }}
            >
              <h3
                style={{
                  color: "#101c3a",
                  fontSize: "13px",
                  margin: "0 0 10px",
                }}
              >
                Catatan Perubahan
              </h3>

              <p
                style={{
                  color: "#748096",
                  fontSize: "12px",
                  lineHeight: 1.75,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  margin: 0,
                }}
              >
                {release.body || "Tidak ada catatan perubahan."}
              </p>
            </div>

            {release.hasApk ? (
              <>
                <button
                  type="button"
                  onClick={startDownload}
                  disabled={downloading}
                  style={buttonStyle}
                >
                  <Download
                    size={18}
                    strokeWidth={2.4}
                    style={{ flex: "0 0 auto" }}
                    aria-hidden="true"
                  />
                  {downloading
                    ? "Menyiapkan unduhan..."
                    : downloadStarted
                      ? "Mulai mengunduh ulang APK"
                      : "Download JajanGuys"}
                </button>

                <p
                  style={{
                    color: "#8993a3",
                    fontSize: "10px",
                    lineHeight: 1.6,
                    textAlign: "center",
                    margin: "12px 0 0",
                  }}
                >
                  {downloadStarted
                    ? "Jika unduhan tidak berjalan, tekan tombol di atas."
                    : "Pengunduhan otomatis akan dimulai. Jika tidak berjalan, tekan tombol di atas."}
                </p>
              </>
            ) : (
              <a
                href={release.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  ...buttonStyle,
                  background: "#101c3a",
                }}
              >
                <Download
                  size={18}
                  strokeWidth={2.4}
                  style={{ flex: "0 0 auto" }}
                  aria-hidden="true"
                />
                Download Aplikasi Terbaru
              </a>
            )}
          </>
        )}
      </div>

      <p
        style={{
          color: "#8993a3",
          fontSize: "10px",
          textAlign: "center",
          lineHeight: 1.6,
          marginTop: "22px",
        }}
      >
        Dengan mengunduh aplikasi, kamu menyetujui penggunaan aplikasi JajanGuys
        pada perangkat Android.
      </p>
    </section>
  );
}
