import type { Metadata, Viewport } from "next";
import { Instrument_Serif, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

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
  title: "seeyou babe photobooth — Two cities, one quiet strip",
  description:
    "Photobooth split-strip untuk pasangan jarak jauh dengan peta perjalanan nyata, cuaca & waktu lokal dua kota, pilihan lagu studio, dan ekspor video IG Story.",
  openGraph: {
    title: "seeyou babe photobooth — Two cities, one quiet strip",
    description:
      "Foto 4 pose dari kotamu, kirim satu tautan aktif 24 jam, dan biarkan pasanganmu melengkapi sisinya dengan peta perjalanan nyata.",
    type: "website",
    images: ["/samples/pose-1-full.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "seeyou babe photobooth",
    description: "Two cities, one quiet strip — photobooth untuk pasangan jarak jauh.",
    images: ["/samples/pose-1-full.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F6F5F2",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      className={`${instrumentSerif.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
