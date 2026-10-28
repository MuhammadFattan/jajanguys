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

export const ORDER_TRANSITIONS = {
  Menunggu: ["Diproses", "Dibatalkan"],
  Diproses: ["Siap Diambil", "Dibatalkan"],
  "Siap Diambil": ["Selesai", "Dibatalkan"],
  Selesai: [],
  Dibatalkan: [],
};

export const categoryLabel = (category) =>
  CATEGORIES.find((item) => item.id === normalizeCategory(category))?.label ||
  "Lainnya";
