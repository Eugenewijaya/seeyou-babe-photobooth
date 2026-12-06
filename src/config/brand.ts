export const BRAND = {
  appName: "seeyou babe photobooth",
  slug: "seeyou-babe-photobooth",
  wordmark: "seeyou babe",
  shortMark: "seeyou babe",
  creditHandle: "@epidoey",
  creditUrl: "https://instagram.com/epidoey",
  headlineLines: ["Dua kota,", "satu bingkai", "yang tenang."] as const,
  landingDescription:
    "Ambil empat pose dari kotamu, kirim satu tautan, dan biarkan pasanganmu melengkapi sisinya — lengkap dengan peta perjalanan nyata, waktu lokal dua kota, dan lagu pilihan kalian.",
  howItWorks: [
    {
      step: "01",
      title: "Ambil empat pose",
      detail:
        "Tentukan kotamu, pilih filter film serta lagu yang menemani, lalu ambil empat pose di sisi kiri bingkai.",
    },
    {
      step: "02",
      title: "Kirim satu tautan",
      detail:
        "Tautan undangan aktif selama 24 jam. Pasanganmu akan melihat empat posemu dan melengkapi sisi kanan dari kotanya.",
    },
    {
      step: "03",
      title: "Simpan strip & video peta",
      detail:
        "Unduh strip 2×4 atau video perjalanan peta nyata langsung dari perangkatmu. Foto terhapus otomatis setelah 7 hari.",
    },
  ] as const,
  shareHeadlineLines: ["Bagianmu", "sudah siap."] as const,
  shareDescription:
    "Bagikan tautan ini kepada pasanganmu dalam 24 jam. Mereka akan melengkapi sisi kanan dari kotanya.",
  partnerBHeadlineLines: ["Setengah bingkai", "menunggumu."] as const,
  partnerBDescription:
    "Pasanganmu telah menyelesaikan sisi kiri. Tetapkan kotamu untuk menghitung jarak perjalanan kalian, lalu ambil empat pose kanan.",
  finalHeadlineLines: ["Dua kota,", "satu bingkai."] as const,
  privacyNotice:
    "Tautan aktif 24 jam · Foto tersimpan aman 7 hari lalu terhapus otomatis · Video diproses di perangkatmu.",
} as const;

export type StripPaperTheme = "rosy-paper" | "classic-white" | "charcoal-film";

export const STRIP_THEMES: Record<
  StripPaperTheme,
  {
    id: StripPaperTheme;
    label: string;
    paperBg: string;
    footerColor: string;
    slotBg: string;
  }
> = {
  "rosy-paper": {
    id: "rosy-paper",
    label: "Warm Paper",
    paperBg: "#F9F7F4",
    footerColor: "#78716C",
    slotBg: "#E7E5E0",
  },
  "classic-white": {
    id: "classic-white",
    label: "Pure White",
    paperBg: "#FFFFFF",
    footerColor: "#71717A",
    slotBg: "#EAEAE6",
  },
  "charcoal-film": {
    id: "charcoal-film",
    label: "35mm Darkroom",
    paperBg: "#18181B",
    footerColor: "#A1A1AA",
    slotBg: "#27272A",
  },
};
