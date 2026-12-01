
"use client";

import { useEffect } from "react";

export default function DownloadPage() {
  useEffect(() => {
    const timer = setTimeout(() => {
      const link = document.createElement("a");

      link.href = "/downloads/JajanGuys.apk";
      link.download = "JajanGuys.apk";

      document.body.appendChild(link);
      link.click();
      link.remove();
    }, 700);

    return () => clearTimeout(timer);
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        textAlign: "center",
        padding: "24px",
      }}
    >
      <h1>Download JajanGuys</h1>

      <p>
        Pengunduhan aplikasi sedang dimulai.
        Jika tidak berjalan otomatis, tekan tombol berikut.
      </p>

      <a
        href="/downloads/JajanGuys.apk"
        download="JajanGuys.apk"
        style={{
          display: "inline-block",
          padding: "14px 24px",
          background: "#F97316",
          color: "white",
          borderRadius: "12px",
          textDecoration: "none",
          fontWeight: "bold",
          marginTop: "16px",
        }}
      >
        Download JajanGuys
      </a>
    </main>
  );
}
