export const CATEGORIES = [
  { id: "all", label: "Semua" },
  { id: "makanan", label: "Makanan" },
  { id: "minuman", label: "Minuman" },
  { id: "lainnya", label: "Lainnya" },
];

const LEGACY_CATEGORIES = {
  pempek: "makanan",
  mie: "makanan",
  nasi: "makanan",
  snack: "lainnya",
};

export const normalizeCategory = (category) =>
  category === "all"
    ? "all"
    : LEGACY_CATEGORIES[category] ||
      (CATEGORIES.some((item) => item.id === category && item.id !== "all")
        ? category
        : "lainnya");

export const sortByRating = (items) =>
  [...items].sort((left, right) => {
    const leftRated = Number(left.ratingCount) > 0;
    const rightRated = Number(right.ratingCount) > 0;
    if (leftRated !== rightRated) return leftRated ? -1 : 1;
    if (Number(right.ratingAverage) !== Number(left.ratingAverage)) {
      return Number(right.ratingAverage) - Number(left.ratingAverage);
    }
    if (Number(right.ratingCount) !== Number(left.ratingCount)) {
      return Number(right.ratingCount) - Number(left.ratingCount);
    }
    return new Date(right.createdAt || 0) - new Date(left.createdAt || 0);
  });

export const ORDER_TRANSITIONS = {
  Menunggu: ["Diproses", "Dibatalkan"],
  Diproses: ["Siap Diambil", "Dibatalkan"],
  "Siap Diambil": ["Selesai", "Dibatalkan"],
  Selesai: [],
  Dibatalkan: [],
};

export const getOrderDisplayStatus = (order) => {
  if (
    order.status === "Menunggu" &&
    order.paymentMethod === "qris" &&
    order.paymentStatus === "Menunggu Pembayaran"
  ) {
    return "Menunggu Pembayaran";
  }
  return order.status === "Menunggu" ? "Menunggu Konfirmasi" : order.status;
};

export const categoryLabel = (category) =>
  CATEGORIES.find((item) => item.id === normalizeCategory(category))?.label ||
  "Lainnya";
