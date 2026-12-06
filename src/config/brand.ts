export const BRAND = {
  appName: "seeyou babe photobooth",
  slug: "seeyou-babe-photobooth",
  wordmark: "seeyou babe",
  shortMark: "seeyou babe",
  creditHandle: "@epidoey",
  creditUrl: "https://instagram.com/epidoey",
  headlineLines: ["Dua kota,", "satu cerita."] as const,
  landingDescription:
    "Abadikan empat pose dari kotamu, kirim satu tautan, lalu biarkan pasanganmu melengkapi sisinya — lengkap dengan peta perjalanan nyata, jam lokal dua kota, dan kartu recap yang hangat.",
  howItWorks: [
    {
      step: "Day 01",
      title: "Ambil empat pose",
      detail:
        "Tentukan kotamu, pilih filter film, bingkai jurnal, dan lagu favorit, lalu jepret empat pose di sisi kiri.",
    },
    {
      step: "24 Jam",
      title: "Kirim satu tautan",
      detail:
        "Tautan undangan aktif 24 jam. Pasanganmu langsung melihat keempat posemu dan melengkapi sisi kanan dari kotanya.",
    },
    {
      step: "Recap",
      title: "Simpan strip & video peta",
      detail:
        "Unduh atau bagikan langsung strip 2×4 dan video peta perjalanan nyata dari perangkatmu. Foto terhapus otomatis setelah 7 hari.",
    },
  ] as const,
  shareHeadlineLines: ["Bagianmu", "sudah siap."] as const,
  shareDescription:
    "Bagikan tautan ini kepada pasanganmu dalam 24 jam. Mereka akan melengkapi sisi kanan dari kotanya.",
  partnerBHeadlineLines: ["Setengah bingkai", "menunggumu."] as const,
  partnerBDescription:
    "Pasanganmu telah menyelesaikan sisi kiri. Tetapkan kotamu untuk menghitung jarak perjalanan kalian, lalu ambil empat pose kanan.",
  finalHeadlineLines: ["Dua kota,", "satu cerita."] as const,
  privacyNotice:
    "Tautan berlaku 24 jam · Foto tersimpan aman 7 hari lalu terhapus otomatis · Video diproses di perangkatmu.",
} as const;

export type StripPaperTheme =
  | "rosy-paper"
  | "boarding-pass"
  | "film-35mm"
  | "picnic-check"
  | "sage-journal"
  | "charcoal-film"
  | "classic-white";

export type StripStampId = "none" | "postmark" | "miss-you" | "two-cities";

export interface StripThemeSpec {
  id: StripPaperTheme;
  label: string;
  shortLabel: string;
  paperBg: string;
  footerColor: string;
  slotBg: string;
  accentColor: string;
  swatch: string;
}

export const STRIP_THEMES: Record<StripPaperTheme, StripThemeSpec> = {
  "rosy-paper": {
    id: "rosy-paper",
    label: "Warm Paper",
    shortLabel: "Warm Paper",
    paperBg: "#FDFBF7",
    footerColor: "#6B655D",
    slotBg: "#EAE5DC",
    accentColor: "#E85D26",
    swatch: "linear-gradient(135deg, #FDFBF7 0%, #EFE8DC 100%)",
  },
  "boarding-pass": {
    id: "boarding-pass",
    label: "Boarding Pass",
    shortLabel: "Ticket",
    paperBg: "#FAF4E8",
    footerColor: "#1D3C34",
    slotBg: "#E6DDD0",
    accentColor: "#1D3C34",
    swatch: "linear-gradient(135deg, #FAF4E8 55%, #1D3C34 55%)",
  },
  "film-35mm": {
    id: "film-35mm",
    label: "35mm Sprocket",
    shortLabel: "35mm Film",
    paperBg: "#1A1918",
    footerColor: "#D6C5A3",
    slotBg: "#292725",
    accentColor: "#E89B48",
    swatch: "linear-gradient(135deg, #1A1918 0%, #3E3A36 100%)",
  },
  "picnic-check": {
    id: "picnic-check",
    label: "Gingham Diary",
    shortLabel: "Gingham",
    paperBg: "#FCF4EE",
    footerColor: "#9B4E38",
    slotBg: "#EFE0D6",
    accentColor: "#E85D26",
    swatch: "repeating-linear-gradient(45deg, #F6D8CE 0 6px, #FCF4EE 6px 12px)",
  },
  "sage-journal": {
    id: "sage-journal",
    label: "Botanical Sage",
    shortLabel: "Sage",
    paperBg: "#EDF2EA",
    footerColor: "#1D3C34",
    slotBg: "#DCE4D7",
    accentColor: "#5D7F57",
    swatch: "linear-gradient(135deg, #EDF2EA 0%, #B8CCA8 100%)",
  },
  "charcoal-film": {
    id: "charcoal-film",
    label: "Darkroom Matte",
    shortLabel: "Darkroom",
    paperBg: "#1D3C34",
    footerColor: "#E6E1D6",
    slotBg: "#142B25",
    accentColor: "#E85D26",
    swatch: "linear-gradient(135deg, #1D3C34 0%, #2C5449 100%)",
  },
  "classic-white": {
    id: "classic-white",
    label: "Pure Matte",
    shortLabel: "White",
    paperBg: "#FFFFFF",
    footerColor: "#6B6563",
    slotBg: "#ECEAE6",
    accentColor: "#1A1918",
    swatch: "#FFFFFF",
  },
};

export const VISIBLE_STRIP_THEMES: readonly StripThemeSpec[] = [
  STRIP_THEMES["rosy-paper"],
  STRIP_THEMES["boarding-pass"],
  STRIP_THEMES["film-35mm"],
  STRIP_THEMES["picnic-check"],
  STRIP_THEMES["sage-journal"],
  STRIP_THEMES["charcoal-film"],
];

export const STRIP_STAMPS: readonly { id: StripStampId; label: string; text: string }[] = [
  { id: "postmark", label: "Stempel Pos", text: "AIRMAIL" },
  { id: "two-cities", label: "Two Cities", text: "TWO CITIES · ONE STORY" },
  { id: "miss-you", label: "Miss You", text: "see you soon ♡" },
  { id: "none", label: "Polos", text: "" },
];
