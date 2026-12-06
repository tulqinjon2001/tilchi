import type { Metadata, Viewport } from "next";

export const siteMetadata: Metadata = {
  title: { default: "Tilchi", template: "%s | Tilchi" },
  description: "Darslik asosida AI bilan ingliz va rus tillarini o'rganing",
  applicationName: "Tilchi",
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/favicon.ico" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Tilchi", statusBarStyle: "default" },
};

export const siteViewport: Viewport = {
  themeColor: "#065e67",
  width: "device-width",
  initialScale: 1,
};
