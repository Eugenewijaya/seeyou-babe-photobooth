import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "seeyou babe photobooth",
    short_name: "seeyou babe",
    description:
      "Photobooth split-strip untuk pasangan jarak jauh dengan peta perjalanan nyata, jam dua kota, dan video recap.",
    start_url: "/booth",
    display: "standalone",
    background_color: "#FAF6F0",
    theme_color: "#1D3C34",
    orientation: "portrait",
    icons: [
      {
        src: "/samples/pose-1-full.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
    ],
  };
}
