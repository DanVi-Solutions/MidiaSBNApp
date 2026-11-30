export default function manifest() {
  return {
    name: "Servus",
    short_name: "Servus",
    description: "Escalas, agenda e ministérios da igreja em um só lugar.",
    start_url: "/schedule",
    scope: "/",
    display: "standalone",
    background_color: "#05070c",
    theme_color: "#05070c",
    lang: "pt-BR",
    icons: [
      { src: "/icons/icon-192.png?v=servus", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png?v=servus", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png?v=servus",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
