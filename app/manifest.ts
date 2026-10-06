/**
 * @file Web app manifest (installable PWA, code-drawn icons).
 */
import type { MetadataRoute } from "next";

/** Manifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DawaSaathi",
    short_name: "DawaSaathi",
    description: "Find the exact Jan Aushadhi generic for your medicine strip.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0b6e4f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
