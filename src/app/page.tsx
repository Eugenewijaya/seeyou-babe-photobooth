import type { Metadata } from "next";
import { PhotoboothApp } from "@/components/PhotoboothApp";
import { SessionIdSchema } from "@/lib/security";

interface PageProps {
  searchParams: Promise<{ b?: string | string[] }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const rawBooth = Array.isArray(params.b) ? params.b[0] : params.b;
  const hasBooth = rawBooth && SessionIdSchema.safeParse(rawBooth).success;

  if (hasBooth) {
    // Privacy-first OpenGraph: NEVER expose couple face photos in public link previews!
    return {
      title: "Your half is waiting ★ — seeyou babe photobooth",
      description:
        "Pasanganmu meninggalkan 4 pose photobooth untukmu (aktif 24 jam). Buka link ini untuk lengkapi sisi kanan & cetak strip LDR kalian!",
      openGraph: {
        title: "Your half is waiting ★ — seeyou babe photobooth",
        description:
          "4 Poses · 1 Song · 2 Cities · Link aktif 24 jam · Crafted by @epidoey",
        type: "website",
      },
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: "seeyou babe photobooth ★ — 4 Poses · 1 Song · 2 Cities",
    description:
      "Photobooth LDR bergaya editorial: ambil 4 pose kiri, kirim link 24 jam ke pasangan, lalu cetak strip & video IG Story pesawat + jarak km. Crafted by @epidoey.",
  };
}

export default async function HomePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawBooth = Array.isArray(params.b) ? params.b[0] : params.b;
  const validBoothId =
    rawBooth && SessionIdSchema.safeParse(rawBooth).success ? rawBooth : undefined;

  return <PhotoboothApp initialBoothId={validBoothId} />;
}
