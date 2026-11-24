"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Clock3, MapPin, Store, Utensils } from "lucide-react";
import CategoryStrip from "@/components/CategoryStrip";
import ProductCard from "@/components/ProductCard";
import FoodImage from "@/components/FoodImage";
import { EmptyState, StatusBadge } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { normalizeCategory, sortByRating } from "@/lib/data";
import RatingSummary from "@/components/RatingSummary";

export default function CanteenDetail({ canteenId }) {
  const { canteens, products } = useStore();
  const [category, setCategory] = useState("all");
  const canteen = canteens.find((item) => item.id === canteenId);
  if (!canteen)
    return (
      <div className="page-container">
        <Link href="/canteens" className="back-link">
          <ArrowLeft size={15} />
          Kembali ke kantin
        </Link>
        <EmptyState
          icon={Utensils}
          title="Kantin tidak ditemukan"
          description="Kantin tidak tersedia atau belum aktif."
        />
      </div>
    );
  const menu = sortByRating(
    products.filter(
      (item) =>
        item.canteenId === canteen.id &&
        (category === "all" || normalizeCategory(item.category) === category),
    ),
  );
  return (
    <div className="page-container">
      <Link href="/canteens" className="back-link">
        <ArrowLeft size={15} />
        Semua kantin
      </Link>
      <section className="detail-banner">
        <FoodImage src={canteen.image} alt={canteen.name} />
        <div className="detail-banner-copy">
          <StatusBadge status={canteen.status} />
          <h1>{canteen.name}</h1>
          <RatingSummary
            average={canteen.ratingAverage}
            count={canteen.ratingCount}
          />
          {canteen.description && <p>{canteen.description}</p>}
          <div className="detail-meta">
            <span>
              <MapPin size={14} />
              {canteen.location}
            </span>
            <span>
              <Clock3 size={14} />
              {canteen.hours || "08.00–16.00"}
            </span>
          </div>
        </div>
      </section>
      <div className="canteen-capacity-strip">
        <span>
          <Store size={16} />
          Pesanan dapat diambil langsung di kantin
        </span>
        <span>
          {canteen.status === "Buka"
            ? "Pickup tersedia"
            : "Kantin sedang tutup"}
        </span>
      </div>
      <div className="section-heading">
        <div>
          <h2>Menu kantin</h2>
          <p>
            {menu.length} pilihan menu
            {canteen.status === "Tutup" ? " · Kantin sedang tutup" : ""}
          </p>
        </div>
      </div>
      <CategoryStrip active={category} onSelect={setCategory} compact />
      {menu.length ? (
        <div className="product-grid" style={{ marginTop: 18 }}>
          {menu.map((product) => (
            <ProductCard key={product.id} product={product} canteen={canteen} />
          ))}
        </div>
      ) : (
        <div style={{ marginTop: 18 }}>
          <EmptyState
            icon={Utensils}
            title="Belum ada menu pada kategori ini"
            description="Coba pilih kategori menu yang lain."
          />
        </div>
      )}
    </div>
  );
}
