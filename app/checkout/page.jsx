"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  MapPin,
  PackageCheck,
  Store,
} from "lucide-react";
import { Button, EmptyState, FormField, PageHeading } from "@/components/ui";
import FoodImage from "@/components/FoodImage";
import QrisDownload from "@/components/QrisDownload";
import { useStore } from "@/context/StoreContext";
import { formatRupiah } from "@/lib/utils";

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, products, canteens, currentUser, placeOrder } = useStore();
  const [values, setValues] = useState({
    name: currentUser?.role === "student" ? currentUser.name : "",
    phone: currentUser?.role === "student" ? currentUser.phone : "",
    note: "",
    fulfillmentMethod: "pickup",
    paymentMethod: "cash",
    checkoutConsent: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const items = cart
    .map((line) => ({
      line,
      product: products.find((product) => product.id === line.productId),
    }))
    .filter((entry) => entry.product);
  const total = items.reduce(
    (sum, { line, product }) => sum + line.quantity * product.price,
    0,
  );
  const canteen = items[0]
    ? canteens.find((item) => item.id === items[0].product.canteenId)
    : null;
  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  }
  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (values.name.trim().length < 2)
      nextErrors.name = "Nama pemesan minimal 2 karakter.";
    if (values.phone.trim().length < 8)
      nextErrors.phone = "Nomor telepon minimal 8 karakter.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    try {
      if (!values.checkoutConsent) {
        setErrors((current) => ({
          ...current,
          checkoutConsent: "Persetujuan ringkasan pesanan diperlukan.",
        }));
        return;
      }
      const order = await placeOrder(values);
      if (order) router.push(`/orders/${order.id}?success=1`);
    } finally {
      setSubmitting(false);
    }
  }

  if (!currentUser || currentUser.role !== "student")
    return (
      <div className="page-container">
        <PageHeading
          eyebrow="Checkout"
          title="Masuk untuk memesan"
          description="Pesanan hanya dapat dibuat dari akun mahasiswa atau staf yang terdaftar."
        />
        <EmptyState
          icon={Store}
          title="Akun pembeli diperlukan"
          description="Masuk atau buat akun pembeli untuk melanjutkan pesanan."
          action={
            <Link href="/login" className="button button-primary button-md">
              Masuk
            </Link>
          }
        />
      </div>
    );

  if (!items.length)
    return (
      <div className="page-container">
        <PageHeading
          eyebrow="Langkah terakhir"
          title="Checkout"
          description="Periksa ringkasan dan informasi pesanan."
        />
        <EmptyState
          icon={ClipboardCheck}
          title="Belum ada pesanan untuk checkout"
          description="Tambahkan produk ke keranjang terlebih dahulu."
          action={
            <Link href="/canteens" className="button button-primary button-md">
              Jelajahi kantin
            </Link>
          }
        />
      </div>
    );

  return (
    <div className="page-container">
      <Link href="/cart" className="back-link">
        <ArrowLeft size={15} />
        Kembali ke keranjang
      </Link>
      <PageHeading
        eyebrow="Langkah terakhir"
        title="Checkout pesanan"
        description="Tentukan cara menerima pesanan dari kantin."
      />
      <div className="checkout-layout">
        <form onSubmit={submit} className="checkout-card">
          <h2>Informasi pemesan</h2>
          <div className="checkout-form">
            <FormField
              id="customer-name"
              label="Nama pemesan"
              required
              error={errors.name}
            >
              <input
                className="field-input"
                id="customer-name"
                required
                minLength={2}
                value={values.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder="Nama lengkap"
              />
            </FormField>
            <FormField
              id="phone"
              label="Nomor telepon"
              required
              error={errors.phone}
            >
              <input
                className="field-input"
                id="phone"
                type="tel"
                required
                minLength={8}
                value={values.phone}
                onChange={(event) => update("phone", event.target.value)}
                placeholder="08xx-xxxx-xxxx"
              />
            </FormField>
            <div className="span-two">
              <FormField
                id="note"
                label="Catatan pesanan"
                hint="Contoh: tidak pedas, sambalnya dipisah."
              >
                <textarea
                  className="field-textarea"
                  id="note"
                  maxLength={240}
                  value={values.note}
                  onChange={(event) => update("note", event.target.value)}
                  placeholder="Ada permintaan khusus? (opsional)"
                />
              </FormField>
            </div>
          </div>
          <h2 style={{ marginTop: 24 }}>Cara menerima pesanan</h2>
          <div className="fulfillment-options">
            <label
              className={`fulfillment-option ${values.fulfillmentMethod === "pickup" ? "selected" : ""}`}
            >
              <input
                type="radio"
                name="fulfillment"
                value="pickup"
                checked={values.fulfillmentMethod === "pickup"}
                onChange={(event) =>
                  update("fulfillmentMethod", event.target.value)
                }
              />
              <PackageCheck size={18} />
              <span>
                <b>Ambil di kantin</b>
                <small>Ambil pesanan langsung setelah siap</small>
              </span>
            </label>
          </div>
          <h2 style={{ marginTop: 24 }}>Metode pembayaran</h2>
          <div className="fulfillment-options">
            <label
              className={`fulfillment-option ${values.paymentMethod === "cash" ? "selected" : ""}`}
            >
              <input
                type="radio"
                name="payment"
                value="cash"
                checked={values.paymentMethod === "cash"}
                onChange={(event) =>
                  update("paymentMethod", event.target.value)
                }
              />
              <Store size={18} />
              <span>
                <b>Bayar di tempat</b>
                <small>Bayar langsung saat mengambil pesanan</small>
              </span>
            </label>
            <label
              className={`fulfillment-option ${values.paymentMethod === "qris" ? "selected" : ""} ${!canteen?.qrisImage ? "disabled" : ""}`}
            >
              <input
                type="radio"
                name="payment"
                value="qris"
                checked={values.paymentMethod === "qris"}
                disabled={!canteen?.qrisImage}
                onChange={(event) =>
                  update("paymentMethod", event.target.value)
                }
              />
              <Check size={18} />
              <span>
                <b>QRIS</b>
                <small>
                  {canteen?.qrisImage
                    ? "Pindai QRIS dan unggah screenshot pembayaran"
                    : "QRIS belum tersedia di kantin ini"}
                </small>
              </span>
            </label>
          </div>
          {values.paymentMethod === "qris" && canteen?.qrisImage && (
            <div className="qris-preview">
              <img src={canteen.qrisImage} alt={`QRIS ${canteen.name}`} />
              <QrisDownload src={canteen.qrisImage} name={canteen.name} />
              <p>
                Bayar sebesar {formatRupiah(total)}. Setelah pesanan dibuat,
                unggah screenshot bukti pembayaran di halaman detail pesanan.
              </p>
            </div>
          )}
          {values.fulfillmentMethod === "pickup" ? (
            <div className="pickup-note">
              <Store size={15} />
              <span>
                Pesanan diambil langsung di {canteen?.name} setelah statusnya
                siap.
              </span>
            </div>
          ) : null}
          <div className="pickup-selected">
            <span>
              <Store size={17} />
            </span>
            <span>
              <b>{canteen?.name}</b>
              <small>
                <MapPin size={12} />
                {canteen?.location}
              </small>
            </span>
            <Check
              size={17}
              style={{ marginLeft: "auto", color: "var(--green)" }}
            />
          </div>
          <Button
            type="submit"
            size="lg"
            variant="accent"
            disabled={submitting}
            style={{ width: "100%", marginTop: 20 }}
          >
            {submitting ? (
              "Membuat pesanan…"
            ) : (
              <>
                Buat Pesanan{" "}
                <ArrowLeft size={16} style={{ transform: "rotate(180deg)" }} />
              </>
            )}
          </Button>
        </form>

        <aside className="summary-card">
          <h2>Ringkasan pesanan</h2>

          <div className="product-info-box" style={{ margin: "0 0 14px" }}>
            <FoodImage src={canteen?.image} alt={canteen?.name} />
            <span>
              <b>{canteen?.name}</b>
              <small>
                <MapPin size={12} />
                {canteen?.location}
              </small>
            </span>
          </div>

          {items.map(({ line, product }) => (
            <div key={product.id} className="checkout-summary-item">
              <span>
                {line.quantity} × {product.name}
              </span>
              <b>{formatRupiah(product.price * line.quantity)}</b>
            </div>
          ))}

          <div className="summary-row summary-total">
            <span>Total</span>
            <strong>{formatRupiah(total)}</strong>
          </div>

          <label className="checkout-consent">
            <input
              type="checkbox"
              checked={values.checkoutConsent}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  checkoutConsent: event.target.checked,
                }))
              }
            />
            <span>
              Saya telah memeriksa ringkasan pesanan dan menyetujui detail
              pesanan sebelum melakukan pemesanan.
            </span>
          </label>

          <p className="summary-helper">
            {values.paymentMethod === "qris"
              ? "Pesanan QRIS diproses setelah screenshot pembayaran dikirim."
              : "Pembayaran dilakukan langsung di kantin saat mengambil pesanan."}
          </p>
        </aside>
      </div>
    </div>
  );
}
