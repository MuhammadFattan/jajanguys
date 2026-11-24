"use client";

import Link from "next/link";
import { useState } from "react";
import { ClipboardList } from "lucide-react";
import OrderCard from "@/components/OrderCard";
import { EmptyState, PageHeading } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import PushNotificationSettings from "@/components/PushNotificationSettings";
import NotificationPreferences from "@/components/NotificationPreferences";
import { getOrderDisplayStatus } from "@/lib/data";

const orderStatusFilters = [
  "Menunggu Pembayaran",
  "Menunggu Konfirmasi",
  "Diproses",
  "Siap Diambil",
  "Selesai",
  "Dibatalkan",
];

export default function OrdersPage() {
  const { orders, canteens, currentUser } = useStore();
  const [filter, setFilter] = useState("Semua");
  const visibleOrders =
    currentUser?.role === "student"
      ? orders
          .filter((order) => order.userId === currentUser.id)
          .sort(
            (left, right) =>
              new Date(right.createdAt).getTime() -
              new Date(left.createdAt).getTime(),
          )
      : [];
  const filteredOrders = visibleOrders.filter(
    (order) => filter === "Semua" || getOrderDisplayStatus(order) === filter,
  );
  return (
    <div className="page-container">
      <PageHeading
        eyebrow="Pesanan kamu"
        title="Riwayat pesanan"
        description="Lihat pesanan yang sudah dibuat dan pantau statusnya."
      />
      {currentUser?.role === "student" && <PushNotificationSettings />}
      {currentUser?.role === "student" && <NotificationPreferences />}
      {currentUser?.role !== "student" ? (
        <EmptyState
          icon={ClipboardList}
          title="Masuk sebagai mahasiswa atau staf"
          description="Riwayat hanya dapat dilihat oleh akun pembeli yang masuk."
          action={
            <Link href="/login" className="button button-primary button-md">
              Masuk
            </Link>
          }
        />
      ) : visibleOrders.length ? (
        <>
          <div className="console-filter-row">
            <label className="filter-label" htmlFor="customer-order-filter">
              Filter status
            </label>
            <select
              id="customer-order-filter"
              className="field-select"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option>Semua</option>
              {orderStatusFilters.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
            <span className="table-secondary">
              {filteredOrders.length} pesanan
            </span>
          </div>
          {filteredOrders.length ? (
            <div className="order-list">
              {filteredOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  canteen={canteens.find((item) => item.id === order.canteenId)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Tidak ada pesanan pada status ini"
              description="Pilih status lain untuk melihat riwayat pesanan."
            />
          )}
        </>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title="Belum ada pesanan"
          description="Pesanan yang berhasil dibuat akan tercatat di sini."
          action={
            <Link href="/canteens" className="button button-primary button-md">
              Pilih menu
            </Link>
          }
        />
      )}
    </div>
  );
}
