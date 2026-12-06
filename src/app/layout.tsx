import type { Metadata, Viewport } from "next";
import {
  Caveat,
  Fraunces,
  Instrument_Serif,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-fraunces",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-caveat",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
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
    <html
      lang="id"
      className={`${fraunces.variable} ${caveat.variable} ${instrumentSerif.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
