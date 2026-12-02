import icon192 from "../../public/icons/icon-192.png";
import icon512 from "../../public/icons/icon-512.png";
import iconMaskable from "../../public/icons/icon-maskable-512.png";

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
      { src: icon192.src, sizes: "192x192", type: "image/png" },
      { src: icon512.src, sizes: "512x512", type: "image/png" },
      {
        src: iconMaskable.src,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
