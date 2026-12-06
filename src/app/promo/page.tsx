import type { Metadata } from "next";
import { PromoPlayer } from "@/components/PromoPlayer";

export const metadata: Metadata = {
  title: "30s Promo Film ★ — seeyou babe photobooth (@epidoey)",
  description:
    "Watch the official 30-second web promo film for seeyou babe photobooth — 4 Poses, 1 Song, 2 Cities & Moving Flight Map IG Story. Crafted by @epidoey.",
};

export default function PromoPage() {
  return <PromoPlayer />;
}
