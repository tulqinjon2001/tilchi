import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tilchi",
    short_name: "Tilchi",
    description: "Darslik asosida AI bilan ingliz va rus tillarini o'rganing",
    lang: "uz",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#065e67",
    icons: [
      { src: "/icons/tilchi-ilova-belgisi-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/tilchi-ilova-belgisi-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/tilchi-ilova-belgisi-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
