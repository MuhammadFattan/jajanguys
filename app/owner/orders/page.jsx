"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ClipboardList,
  Clock3,
  PackageCheck,
  Store,
} from "lucide-react";
import ConsoleShell from "@/components/ConsoleShell";
import { Button, EmptyState, PageHeading, StatusBadge } from "@/components/ui";
import { ORDER_TRANSITIONS } from "@/lib/data";
import { useStore } from "@/context/StoreContext";
import { formatDate, formatRupiah } from "@/lib/utils";
import NotificationPreferences from "@/components/NotificationPreferences";
import PushNotificationSettings from "@/components/PushNotificationSettings";

function nextAction(order) {
  if (order.status === "Menunggu") return ["Diproses", "Terima Pesanan"];
  if (order.status === "Diproses") return ["Siap Diambil", "Siap Diambil"];
  if (order.status === "Siap Diambil") return ["Selesai", "Selesaikan Pesanan"];
  return null;
}
const icons = {
  Menunggu: Clock3,
  Diproses: ClipboardList,
  "Siap Diambil": PackageCheck,
};

export default function OwnerOrdersPage() {
  const {
    currentUser,
    owners,
    canteens,
    orders,
    updateOrderStatus,
    sendOrderReadyPushNotification,
    requestConfirmation,
    getPaymentProofUrl,
    notify,
  } = useStore();
  const owner = owners.find((item) => item.id === currentUser?.id);
  const canteen = canteens.find((item) => item.ownerId === owner?.id);
  const [filter, setFilter] = useState("Semua");
  const [proofUrls, setProofUrls] = useState({});
  const [resendingOrderId, setResendingOrderId] = useState(null);
  const menu = useMemo(
    () =>
      orders.filter(
        (item) =>
          item.canteenId === canteen?.id &&
          (filter === "Semua" || item.status === filter),
      ),
    [canteen?.id, filter, orders],
  );
  useEffect(() => {
    let active = true;
    Promise.all(
      menu
        .filter((order) => order.paymentProofPath)
        .map(async (order) => [
          order.id,
          await getPaymentProofUrl(order.paymentProofPath),
        ]),
    )
      .then((entries) => {
        if (active) setProofUrls(Object.fromEntries(entries));
      })
      .catch((error) => {
        if (active)
          notify(
            error.message || "Bukti pembayaran tidak dapat dimuat.",
            "error",
          );
      });
    return () => {
      active = false;
    };
  }, [getPaymentProofUrl, menu, notify]);
  async function cancel(order) {
    const confirmed = await requestConfirmation({
      title: `Batalkan pesanan ${order.id}?`,
      description:
        "Status pesanan akan menjadi Dibatalkan dan tidak dapat dilanjutkan.",
      confirmLabel: "Batalkan pesanan",
      danger: true,
    });
    if (confirmed) updateOrderStatus(order.id, "Dibatalkan");
  }
  async function resendPush(orderId) {
    setResendingOrderId(orderId);
    try {
      await sendOrderReadyPushNotification(orderId, crypto.randomUUID());
    } finally {
      setResendingOrderId(null);
    }
  }
  return (
    <ConsoleShell type="owner" title="Pesanan">
      <PageHeading
        eyebrow={canteen?.name || "Pesanan kantin"}
        title="Pesanan masuk"
        description="Siapkan pesanan untuk diambil pelanggan setelah siap."
      />
      <NotificationPreferences />
      <PushNotificationSettings />
      <div className="console-filter-row">
        <label className="filter-label" htmlFor="order-status-filter">
          Status
        </label>
        <select
          id="order-status-filter"
          className="field-select"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option>Semua</option>
          <option>Menunggu</option>
          <option>Diproses</option>
          <option>Siap Diambil</option>
          <option>Selesai</option>
          <option>Dibatalkan</option>
        </select>
        <span className="table-secondary">{menu.length} pesanan</span>
      </div>
      {menu.length ? (
        <div>
          {menu.map((order) => {
            const action = nextAction(order);
            const choices = ORDER_TRANSITIONS[order.status] || [];
            const Icon = icons[order.status] || Check;
            return (
              <article className="console-order-card" key={order.id}>
                <div className="console-order-head">
                  <div>
                    <h3 className="console-order-number">Pesanan #{order.id}</h3>
                    <strong className="console-order-customer">
                      {order.customerName}
                    </strong>
                    <small>
                      {formatDate(order.createdAt)} ·{" "}
                      {order.phone || "Tanpa nomor telepon"}
                    </small>
                  </div>
                  <StatusBadge
                    status={
                      order.status === "Menunggu"
                        ? "Menunggu Konfirmasi"
                        : order.status
                    }
                  />
                </div>
                <div className="order-fulfillment-summary order-payment-emphasis">
                  <b>Metode pembayaran</b>
                  <strong>
                    {order.paymentMethod === "qris"
                      ? "QRIS"
                      : "Bayar di tempat"}
                    {" · "}
                    {order.paymentStatus}
                  </strong>
                </div>
                {order.paymentProofPath && proofUrls[order.id] && (
                  <a
                    className="text-link payment-proof-link"
                    href={proofUrls[order.id]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Lihat screenshot bukti pembayaran
                  </a>
                )}
                <div className="console-order-items">
                  {order.items.map((item, index) => (
                    <div
                      key={`${item.productId}-${index}`}
                      className="console-order-item"
                    >
                      <span className="console-order-item-name">
                        {item.productName} × {item.quantity}
                      </span>
                      <span>{formatRupiah(item.subtotal)}</span>
                    </div>
                  ))}
                  {order.note && (
                    <small className="order-note">
                      <b>Catatan:</b> {order.note}
                    </small>
                  )}
                </div>
                <div className="console-order-foot">
                  <strong>Total {formatRupiah(order.total)}</strong>
                  <div className="console-order-actions">
                    {order.paymentMethod === "qris" &&
                      !order.paymentProofPath &&
                      order.status === "Menunggu" && (
                        <small className="payment-proof-required">
                          Menunggu screenshot bukti pembayaran.
                        </small>
                      )}
                    {action && choices.includes(action[0]) && (
                      <Button
                        size="sm"
                        variant={action[0] === "Selesai" ? "primary" : "accent"}
                        disabled={
                          order.paymentMethod === "qris" &&
                          !order.paymentProofPath &&
                          action[0] === "Diproses"
                        }
                        onClick={() => updateOrderStatus(order.id, action[0])}
                      >
                        <Icon size={14} />
                        {action[1]}
                      </Button>
                    )}
                    {order.status === "Siap Diambil" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={resendingOrderId === order.id}
                        onClick={() => resendPush(order.id)}
                      >
                        {resendingOrderId === order.id
                          ? "Mengirim..."
                          : "Kirim ulang push"}
                      </Button>
                    )}
                    {choices.includes("Dibatalkan") && (
                      <Button
                        size="sm"
                        variant="danger-ghost"
                        onClick={() => cancel(order)}
                      >
                        Batalkan
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title="Tidak ada pesanan pada status ini"
          description="Pesanan baru akan muncul di sini setelah pelanggan checkout."
        />
      )}
    </ConsoleShell>
  );
}
