export const BRAND = {
  appName: "seeyou babe photobooth",
  slug: "seeyou-babe-photobooth",
  wordmark: "seeyou babe photobooth",
  shortMark: "seeyou babe",
  creditHandle: "@epidoey",
  creditUrl: "https://instagram.com/epidoey",
  headlineLines: ["4 POSES", "1 SONG", "2 CITIES"] as const,
  landingDescription:
    "Foto 4 pose bagian kirimu mengikuti irama lagu, atur lokasimu, lalu kirim 1 link ke pasanganmu. Mereka melengkapi sisi kanan dari kotanya — lengkap dengan peta penerbangan pesawat, jarak kilometer, dan ekspor video IG Story bergerak.",
  howItWorks: [
    {
      step: "01",
      title: "Set lokasi & ambil 4 pose",
      detail: "Izinkan GPS (level kota) atau pilih kotamu manual, lalu jepret 4 pose di sisi kiri.",
    },
    {
      step: "02",
      title: "Kirim link aktif 24 jam",
      detail: "Link undangan aktif 1 hari (24 jam). Jika lewat dan belum diisi, sesi otomatis dihapus.",
    },
    {
      step: "03",
      title: "Cetak & ekspor video IG Story",
      detail:
        "Video pesawat + peta jarak km & kolase di-generate langsung di HP/browsermu (tidak membebani storage). Foto tersimpan aman 7 hari lalu terhapus otomatis.",
    },
  ] as const,
  shareHeadlineLines: ["YOUR HALF", "IS READY"] as const,
  shareDescription:
    "Kirim link ini ke pasanganmu dalam 24 jam. Mereka akan melihat 4 pose kirimu, menetapkan lokasinya, lalu melengkapi sisi kanan pada beat lagu yang sama.",
  partnerBHeadlineLines: ["YOUR HALF", "IS WAITING"] as const,
  partnerBDescription:
    "Pasanganmu sudah mengambil 4 pose di sisi kiri. Tetapkan lokasimu untuk menghitung jarak kilometer kalian, lalu selesaikan 4 pose kanan.",
  finalHeadlineLines: ["TWO CITIES,", "ONE FRAME"] as const,
  privacyNotice:
    "Link undangan aktif 24 jam · Hasil foto tersimpan 7 hari lalu dihapus otomatis · Video IG Story di-generate di perangkatmu.",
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
    label: "Editorial Paper",
    paperBg: "#FAF8F7",
    footerColor: "#7A6E6C",
    slotBg: "#1A1818",
  },
  "classic-white": {
    id: "classic-white",
    label: "Pure Matte",
    paperBg: "#FFFFFF",
    footerColor: "#6B6563",
    slotBg: "#171616",
  },
  "charcoal-film": {
    id: "charcoal-film",
    label: "Darkroom Film",
    paperBg: "#1E1C1C",
    footerColor: "#B3A9A7",
    slotBg: "#111010",
  },
};
