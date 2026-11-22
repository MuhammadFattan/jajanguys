"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  MapPin,
  ShoppingBag,
  Store,
} from "lucide-react";
import {
  EmptyState,
  LoadingState,
  PageHeading,
  StatusBadge,
} from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { formatDate, formatRupiah } from "@/lib/utils";
import QrisDownload from "@/components/QrisDownload";

export default function OrderDetail({ orderId }) {
  const { orders, canteens, currentUser, hydrated, submitPaymentProof } =
    useStore();
  const [success, setSuccess] = useState(false);
  const [paymentFile, setPaymentFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    setSuccess(
      new URLSearchParams(window.location.search).get("success") === "1",
    );
  }, []);
  if (!hydrated)
    return (
      <div className="page-container">
        <LoadingState />
      </div>
    );

  const order = orders.find((item) => item.id === orderId);
  if (!order)
    return (
      <div className="page-container">
        <Link href="/orders" className="back-link">
          <ArrowLeft size={15} />
          Riwayat pesanan
        </Link>
        <EmptyState
          icon={ShoppingBag}
          title="Pesanan tidak ditemukan"
          description="Pesanan tidak ditemukan atau akun ini tidak memiliki akses."
          action={
            <Link href="/canteens" className="button button-primary button-md">
              Jelajahi kantin
            </Link>
          }
        />
      </div>
    );
  if (currentUser?.role !== "student" || order.userId !== currentUser.id)
    return (
      <div className="page-container">
        <EmptyState
          icon={ShoppingBag}
          title="Pesanan ini bukan milik akun kamu"
          description="Masuk dengan akun mahasiswa/staf yang membuat pesanan untuk melihat detailnya."
          action={
            <Link href="/login" className="button button-primary button-md">
              Masuk
            </Link>
          }
        />
      </div>
    );

  const canteen = canteens.find((item) => item.id === order.canteenId);
  const steps = ["Menunggu", "Diproses", "Siap Diambil", "Selesai"];
  const cancelled = order.status === "Dibatalkan";
  const activeIndex = steps.indexOf(order.status);
  const serviceLabel = "Ambil di kantin";
  async function uploadProof(event) {
    event.preventDefault();
    if (!paymentFile) return;
    setUploading(true);
    try {
      const saved = await submitPaymentProof(order.id, paymentFile);
      if (saved) setPaymentFile(null);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="page-container">
      <Link href="/orders" className="back-link">
        <ArrowLeft size={15} />
        Riwayat pesanan
      </Link>
      <PageHeading
        eyebrow="Pelacakan pesanan"
        title={`Pesanan #${order.id}`}
        description={`Dibuat ${formatDate(order.createdAt)} · ${canteen?.name || "Kantin kampus"}`}
        action={
          <StatusBadge
            status={
              order.status === "Menunggu" ? "Menunggu Konfirmasi" : order.status
            }
          />
        }
      />
      {success && (
        <div className="pickup-note order-created-note">
          <CheckCircle2 size={17} />
          <span>
            Pesanan berhasil dibuat.{" "}
            {order.paymentMethod === "qris"
              ? "Selesaikan pembayaran dan unggah screenshot bukti di bawah."
              : "Bayar di kantin saat mengambil pesanan."}
          </span>
        </div>
      )}
      <div className="order-detail-grid">
        <section className="checkout-card">
          <h2>Status pesanan</h2>
          {cancelled ? (
            <div className="cancel-state">
              <div className="cancel-icon">
                <Circle size={18} />
              </div>
              <div>
                <b>Pesanan dibatalkan</b>
                <p>
                  Pesanan ini tidak akan dilanjutkan. Hubungi pemilik kantin
                  jika membutuhkan informasi.
                </p>
              </div>
            </div>
          ) : (
            <div className="timeline">
              {steps.map((step, index) => {
                const done = index < activeIndex;
                const current = index === activeIndex;
                const Icon = done ? Check : current ? Clock3 : Circle;
                return (
                  <div
                    key={step}
                    className={`timeline-row ${done ? "done" : ""} ${current ? "current" : ""}`}
                  >
                    <span className="timeline-node">
                      <Icon size={15} />
                    </span>
                    <span className="timeline-text">
                      <b>
                        {step === "Menunggu" ? "Pesanan dibuat" : step}
                        {index === 0 && order.status === "Menunggu"
                          ? " · Menunggu Konfirmasi"
                          : ""}
                      </b>
                      <small>
                        {done
                          ? "Selesai"
                          : current
                            ? step === "Menunggu"
                              ? "Menunggu pemilik kantin"
                              : "Status saat ini"
                            : "Menunggu tahap sebelumnya"}
                      </small>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="pickup-note">
            <MapPin size={15} />
            <span>
              Metode: <b>{serviceLabel}</b>. Ambil di{" "}
              {canteen?.name || "kantin"} setelah pesanan siap.
            </span>
          </div>
          {order.paymentMethod === "qris" && (
            <section className="order-payment-section">
              <h2>Pembayaran QRIS</h2>
              <p>
                Status: <b>{order.paymentStatus}</b>. Pemilik kantin akan
                memeriksa bukti pembayaran sebesar{" "}
                <b>{formatRupiah(order.total)}</b> sebelum memproses pesanan.
              </p>
              {canteen?.qrisImage && (
                <div className="qris-preview">
                  <img src={canteen.qrisImage} alt={`QRIS ${canteen.name}`} />
                  <QrisDownload src={canteen.qrisImage} name={canteen.name} />
                </div>
              )}
              {order.paymentProofPath ? (
                <p className="payment-proof-status">
                  <CheckCircle2 size={15} />
                  Screenshot pembayaran sudah dikirim untuk diperiksa.
                </p>
              ) : order.status === "Menunggu" ? (
                <form className="payment-proof-form" onSubmit={uploadProof}>
                  <label className="field-label" htmlFor="payment-proof">
                    Screenshot bukti pembayaran
                  </label>
                  <input
                    id="payment-proof"
                    className="field-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    required
                    onChange={(event) =>
                      setPaymentFile(event.target.files?.[0] || null)
                    }
                  />
                  <small>JPG, PNG, atau WebP. Maksimal 5 MB.</small>
                  <button
                    type="submit"
                    className="button button-primary button-md"
                    disabled={uploading || !paymentFile}
                  >
                    {uploading ? "Mengunggah..." : "Kirim bukti pembayaran"}
                  </button>
                </form>
              ) : null}
            </section>
          )}
        </section>
        <aside className="summary-card">
          <h2>Detail pesanan</h2>
          <div className="product-info-box" style={{ margin: "0 0 12px" }}>
            <span className="hero-image-label-icon">
              <Store size={17} />
            </span>
            <span>
              <b>{canteen?.name || "Kantin Kampus"}</b>
              <small>
                <MapPin size={12} />
                {canteen?.location || "UIN Raden Fatah"}
              </small>
            </span>
          </div>
          {order.items.map((item, index) => (
            <div
              key={`${item.productId}-${index}`}
              className="checkout-summary-item"
            >
              <span>
                {item.productName} × {item.quantity}
              </span>
              <b>{formatRupiah(item.subtotal)}</b>
            </div>
          ))}
          <div className="summary-row">
            <span>Metode</span>
            <span>
              {serviceLabel} ·{" "}
              {order.paymentMethod === "qris" ? "QRIS" : "Bayar di tempat"}
            </span>
          </div>
          <div className="summary-row summary-total">
            <span>Total</span>
            <strong>{formatRupiah(order.total)}</strong>
          </div>
          {order.note && (
            <p className="summary-helper">Catatan: {order.note}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
