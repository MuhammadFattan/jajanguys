export default function manifest() {
  return {
    name: "JajanGuys",
    short_name: "JajanGuys",
    description: "Pemesanan makanan kantin kampus.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f7f3",
    theme_color: "#101c3a",
    icons: [
      {
        src: "/brand/kantin-app-icon.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
