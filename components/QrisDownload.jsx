"use client";

import { useState } from "react";
import { useStore } from "@/context/StoreContext";

export default function QrisDownload({ src, name }) {
  const { notify } = useStore();
  const [downloading, setDownloading] = useState(false);

  async function download() {
    setDownloading(true);
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("Gambar QRIS tidak dapat diunduh.");
      const blob = await response.blob();
      const extension =
        blob.type === "image/webp"
          ? "webp"
          : blob.type === "image/png"
            ? "png"
            : "jpg";
      const fileName = (name || "kantin")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, "-");
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `qris-${fileName}.${extension}`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      notify(error.message || "Gambar QRIS tidak dapat diunduh.", "error");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <button
      type="button"
      className="button button-secondary button-sm"
      disabled={downloading}
      onClick={download}
    >
      {downloading ? "Mengunduh..." : "Unduh QRIS"}
    </button>
  );
}
