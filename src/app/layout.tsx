import type { Metadata, Viewport } from "next";
import { Caveat, Montserrat, Poppins } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-montserrat",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-poppins",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-caveat",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "https://seeyou-babe-photobooth.vercel.app",
  ),
  title: "seeyou babe photobooth — Two cities, one story",
  description:
    "Photobooth split-strip bernuansa jurnal perjalanan untuk pasangan jarak jauh — peta dunia nyata, jam & cuaca dua kota, lagu studio asli, dan ekspor video recap.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "seeyou babe",
  },
  openGraph: {
    title: "seeyou babe photobooth — Two cities, one story",
    description:
      "Foto empat pose dari kotamu, kirim satu tautan aktif 24 jam, dan biarkan pasanganmu melengkapi sisinya dengan peta perjalanan nyata.",
    type: "website",
    images: ["/samples/pose-1-full.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "seeyou babe photobooth",
    description: "Two cities, one quiet photobooth story.",
    images: ["/samples/pose-1-full.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF6F0",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${montserrat.variable} ${poppins.variable} ${caveat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
