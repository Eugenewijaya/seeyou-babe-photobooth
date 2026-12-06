# Design System: LDR Couple Photobooth (*Editorial Split-Strip Aesthetic*)

> **Sumber Visual:** Reverse-engineered dari Instagram Reel `@itsmaddykim` (`DgjuMAbMaoh`) — *4 Poses · 1 Song · 2 Cities*
> **Standar Craft:** Google Stitch `taste-design` + `anti-slop-guardrails` + `animation-motion-skills`

---

## 1. Visual Theme & Atmosphere

Sebuah antarmuka **editorial minimalis yang hangat, intim, dan bernuansa kertas cetak analog (*gallery-airy editorial zine*)** — menggabungkan ketenangan ruang putih lapang dengan kontras fotografis *Korean Life4Cut* hitam-putih.

- **Density:** `2/10` — *Art Gallery Airy*. Tidak ada navbar penuh menu, tidak ada sidebar, tidak ada kartu bertumpuk. Hanya 3 zona visual bersih di desktop yang menuntun mata langsung ke strip foto di tengah.
- **Variance:** `6/10` — *Asymmetric Editorial Balance*. Komposisi 3 kolom dengan hierarki tipografi padat di kiri, objek fisik strip photobooth di tengah, dan blok lirik dinamis di kanan.
- **Motion:** `7/10` — *Tactile Analog Choreography*. Tenang saat diam, namun terasa hidup dan fisik saat kamera menghitung mundur, menyala (*shutter flash*), dan mencetak strip dari slot metalik perak.

---

## 2. Color Palette & Functional Roles

Palet dikalibrasi secara ketat pada **suhu warna hangat (*warm neutral-rosy paper*)** dengan satu kontras monokrom pekat — tanpa warna neon atau gradien mencolok.

| Descriptive Name | Hex / Value | Functional Role |
|---|---|---|
| **Rosy Cream Canvas** | `#F3E8E6` | Permukaan latar halaman utama (*primary viewport surface*), memberi rasa hangat romantis khas kertas blush tipis. |
| **Warm Paper Frame** | `#FAF8F7` | Bingkai luar strip photobooth 2×4 dan garis pembatas horizontal antar 4 baris foto. |
| **Matte Charcoal Ink** | `#171616` | Tipografi headline, ikon bintang `★`, teks lirik aktif, tombol pill primer, dan dasar sel foto kosong (menghindari `#000000` murni). |
| **Darkroom Slot** | `#1D1B1B` | Warna isian sel kosong (`their half`) sebelum diisi foto webcam. |
| **Muted Warm Taupe** | `#7A6E6C` | Label wordmark `other half`, subcopy deskripsi, counter `1/4`–`4/4`, teks `their half`, dan track progress bar tidak aktif. |
| **Hairline Blush Border** | `rgba(23, 22, 22, 0.16)` | Garis tepi tombol pill sekunder (`RETAKE`, `CLOSE`), kotak URL sesi, dan pembatas halus. |
| **Shutter Pure Flash** | `#FFFFFF` | Kilatan kamera sesaat (`180ms`), angka hitung mundur raksasa `3-2-1`, dan ikon hati mikro `♥` di dalam tombol hitam. |
| **Brushed Silver Slot** | `linear-gradient(180deg, #E2E0DE 0%, #B8B5B2 48%, #8F8C89 100%)` | Permukaan bodi dispenser printer photobooth metalik pada Layar 5, dipadukan celah mulut printer `#141313` dengan bayangan dalam (*inner slot depth*). |
| **Warm Rose Accent (Subtle)** | `#C86D73` | Aksen tunggal opsional bersaturasi rendah (< 50%) — hanya dipakai untuk status *copied/active pulse* atau indikator rekaman halus bila diperlukan. |

**Aturan Kontras:** Seluruh teks utama (`#171616` di atas `#F3E8E6`) mencapai rasio kontras **`> 14:1`** (melampaui WCAG AAA). Teks sekunder (`#7A6E6C` di atas `#F3E8E6`) tetap nyaman di atas `4.5:1`.

---

## 3. Typography Rules

Tipografi memegang peran sebagai dekorasi utama sehingga antarmuka tidak membutuhkan ilustrasi atau ikon berlebihan.

- **Display Headlines & Synced Lyrics:** **`Barlow Condensed`** (fallback: `'Oswald'`, `'Arial Narrow'`, sans-serif)
  - Bobot: `800` (*ExtraBold*) hingga `900` (*Black*)
  - Transform: `uppercase`
  - Letter-spacing: `-0.03em` (*track-tight*)
  - Line-height: `0.92` – `0.96` (bertumpuk rapat seperti poster editorial / zine)
  - Skala Responsif: `clamp(2.25rem, 4.2vw, 3.75rem)` untuk headline utama (`4 POSES / 1 SONG / 2 CITIES`), dan `clamp(1.25rem, 2.2vw, 1.85rem)` untuk blok lirik kanan.
- **UI Body, Wordmark & Pill Buttons:** **`Plus Jakarta Sans`** (fallback: `'Satoshi'`, system-ui)
  - Bobot: `400` (*Regular*) untuk subcopy (lebar maksimal `34ch`, *line-height* `1.55`), `600` (*SemiBold*) untuk label tombol pill (`uppercase`, *tracking* `+0.08em`, ukuran `0.78rem`–`0.85rem`).
  - Wordmark `other half`: `lowercase`, ukuran `0.8rem`, warna `#7A6E6C`, *tracking* `+0.02em`.
- **Metadata, Counters & Session URL:** **`JetBrains Mono`** (fallback: `'Geist Mono'`, monospace)
  - Wajib `font-variant-numeric: tabular-nums` untuk angka `1/4`–`4/4`, timer, dan kotak tautan `?b=<token>`.
- **Font Terlarang:** `Inter`, `Roboto` default, serif generik (`Times New Roman`, `Georgia`), dan font tulisan tangan norak.

---

## 4. Component Stylings & 2×4 Photostrip Anatomy

### 4.1 Strip Photobooth 2×4 (*Hero Focal Object*)
- **Proporsi Strip:** Rasio tinggi-lebar sekitar `1 : 2.15` (misal di layar desktop lebar `300px–340px`, tinggi `640px–720px`; ekspor PNG `1200 × 2580 px`).
- **Bingkai Kertas (*Paper Padding*):** `12px` pada sisi kiri, kanan, dan atas; `16px–24px` pada margin bawah (memberi bobot visual kertas foto fisik + ruang opsional untuk stempel kota super minimalis).
- **Sudut (*Border Radius*):** Tajam bersih (`2px`–`3px` *razor-crisp paper corner*, bukan sudut membulat besar ala kartu SaaS!).
- **Struktur 4 Baris × 2 Kolom:**
  - `gap-y`: `8px`–`10px` (garis putih kertas yang memisahkan 4 momen pose).
  - `gap-x`: **`0px`** (*zero horizontal gap* antara kolom kiri & kanan agar pose *hand-heart*, tatapan, atau sentuhan terasa menyatu sebagai satu bingkai utuh!).
  - Rasio tiap setengah-sel: ~`4 : 5` atau `1 : 1.05` (proporsional bagi potret setengah badan dan tangan mendekati garis tengah).
- **Bayangan (*Elevation*):** `0 20px 50px -18px rgba(45, 28, 26, 0.14), 0 4px 12px -4px rgba(45, 28, 26, 0.08)` — bayangan bernuansa hangat yang menyatu dengan warna kanvas `#F3E8E6`.
- **Perlakuan Foto Monochrome:**
  - CSS Preview: `filter: grayscale(1) contrast(1.14) brightness(1.03); transform: scaleX(-1);`
  - Canvas Bake: Konversi *Rec.709 luminance grayscale* + *gentle S-curve contrast* + normalisasi kecerahan ringan agar foto Partner A & Partner B senada.

### 4.2 Tombol (*Pill Buttons*)
- **Primary (`START ♥`, `SEND THE LINK`, `SAVE THIS STRIP`):**
  - Bentuk: *Full pill* (`border-radius: 9999px`), tinggi minimum `44px`, padding horizontal `28px`.
  - Warna: Latar `#171616`, teks `#FAF8F7`.
  - Interaksi: Hover sedikit terangkat (`translateY(-1px)` + latar `#2B2929`), Active *tactile press* (`scale(0.97)`). Tanpa *outer glow*.
- **Secondary (`RETAKE`, `SAVE FOR IG STORY`, `CLOSE`):**
  - Bentuk: *Full pill* seragam, latar transparan, garis tepi `1.5px solid #171616`, teks `#171616`.
  - Hover: Latar isi tipis `rgba(23, 22, 22, 0.06)`.

### 4.3 Ikon Bintang (`★`) & Mikro-Aksen
- **5-Point Star (`★`):** SVG kustom `24px–28px`, sudut sedikit organik/tegas, warna `#171616`, ditempatkan langsung di atas blok headline kiri sebagai tanda tangan merek (*brand mark*).
- **Center-Seam Heart Guide (Aktif saat Capture Row 1 saja):** Garis putus/tipis putih `1.5px`, `opacity: 0.25`, membentuk lengkungan setengah hati di sisi sambungan tengah — otomatis disembunyikan sebelum frame disalin ke Canvas.

### 4.4 Dispenser Printer Metalik (Layar 5)
- Bodi horizontal metalik perak `width: min(420px, 90vw)`, sudut melengkung halus (`14px`), efek bevel atas-bawah halus + celah slot gelap `#141313` di tengah bawah bodi.
- Strip 2×4 berada di dalam kontainer `overflow: hidden` tepat di bawah bibir celah slot sehingga tampak benar-benar "keluar dari dalam mesin".

---

## 5. Layout Principles & Responsive Rules

### Desktop (`>= 1024px`) — Faithful 3-Column Stage
- Menggunakan CSS Grid: `grid-template-columns: minmax(240px, 1fr) auto minmax(240px, 1fr)` di dalam kontainer `max-width: 1280px`, `min-h-[100dvh]`, terpusat vertikal dan horizontal dengan padding `clamp(1.5rem, 4vw, 3.5rem)`.
- **Kolom Kiri:** Branding (`other half` + `★`), headline status, subcopy, dan tombol aksi.
- **Kolom Tengah:** Strip Photobooth 2×4 yang selalu utuh terlihat di dalam 1 viewport tanpa perlu scroll vertikal!
- **Kolom Kanan:** Blok lirik tersinkron + garis progress bar tipis (muncul pada Layar 2 & 4) atau tumpukan tombol hasil akhir (`SAVE THIS STRIP` / `CLOSE` pada Layar 6).

### Tablet & Mobile (`< 1024px` / `< 768px`) — Mobile-First Focus
- Wajib menggunakan `min-h-[100dvh]` (bukan `100vh`) untuk menghindari lompatan bar alamat Safari iOS.
- Tidak boleh ada *horizontal scroll* pada lebar layar `360px` sekalipun.
- **Saat Landing & Share:** Susunan vertikal rapi (Header kompak `other half ★` + headline → Strip 2×4 → Tombol aksi pill *full-width* minimum tinggi `48px`).
- **Saat Active Capture (`1/4`–`4/4`):**
  - Banner lirik + progress bar diletakkan persis di atas strip.
  - Strip menampilkan baris aktif dengan skala jelas (*auto-focus* ke baris aktif) sehingga Partner B di layar HP kecil tetap bisa melihat pose Partner A di sebelah kirinya dengan sangat jelas untuk mencocokkan jari/wajah!

---

## 6. Motion & Choreography Spec (`animation-motion-skills`)

Seluruh animasi hanya memanipulasi properti *compositor-friendly* (`transform`, `opacity`, `clip-path`). Dilarang menganimasikan `top`, `left`, `width`, atau `height`.

| Momen Interaksi | Durasi | Kurva Easing | Perilaku Visual |
|---|---|---|---|
| **Transisi Antar Layar** | `380ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | *Cross-fade* + geser vertikal halus `8px`. |
| **Countdown Digit (`3`, `2`, `1`)** | `260ms` masuk / `740ms` tahan | `cubic-bezier(0.22, 1, 0.36, 1)` | Muncul dengan *pop* `scale(1.18 → 1.0)` dan *opacity* `0 → 1` di pusat sel aktif. |
| **Shutter Flash** | `40ms` puncak + `220ms` luruh | `ease-out` | Overlay putih penuh di dalam sel aktif, bertepatan dengan penguncian frame B&W. |
| **Progress Bar Lirik** | Sesuai durasi beat (~`3.2s`–`4.0s`) | `linear` (sinkron `audio.currentTime`) | `transform-origin: left; transform: scaleX(progress)` setebal `2px` warna `#171616`. |
| **Metallic Printer Dispense** | `1450ms` | Multi-keyframe *mechanical ease* (3 tarikan halus + berhenti teredam) | Strip meluncur turun dari `translateY(-104%)` ke `translateY(0%)` keluar dari celah slot perak. |
| **Final Strip Reveal** | `500ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | Strip membesar ringan `scale(1.0 → 1.06)` dan bergeser halus saat tombol `SAVE THIS STRIP` muncul *staggered* (`+120ms`). |
| **`prefers-reduced-motion`** | Instant (`150ms`) | `ease` | Nonaktifkan efek *flash* penuh & gerakan cetak panjang; ganti dengan *fade* lembut yang ramah aksesibilitas. |

---

## 7. Anti-Patterns (Explicitly Banned)

- ❌ **TIDAK ADA** warna ungu/indigo neon, latar hitam murni `#000000`, atau efek *glow* cyberpunk.
- ❌ **TIDAK ADA** font `Inter` atau serif kaku default (`Times New Roman` / `Georgia`).
- ❌ **TIDAK ADA** stiker kawaii murahan, frame warna-warni ramai, atau filter *rainbow* yang merusak kesan editorial minimalis.
- ❌ **TIDAK ADA** gap/celah antar kolom kiri & kanan di tengah strip (karena akan memutus pose *hand-heart* pasangan).
- ❌ **TIDAK ADA** navbar bertingkat, iklan pop-up, atau halaman registrasi wajib sebelum mencoba photobooth.
- ❌ **TIDAK ADA** teks pengisi AI (*"Elevate your love"*, *"Seamless AI Photobooth"*, *"99.9% uptime"*). Copy wajib singkat, manusiawi, dan terasa seperti surat catatan personal.
