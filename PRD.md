# PRD — Aplikasi Photobooth Pasangan LDR (*"Other Half"* Editorial Split-Strip Style)

> **Versi Dokumen:** `1.0 (Draft Review)`
> **Tanggal:** `6 Desember 2026`
> **Pemilik Produk:** Eugene Wijaya
> **Referensi Visual Utama:** Instagram Reel [@itsmaddykim — `DgjuMAbMaoh`](https://www.instagram.com/reel/DgjuMAbMaoh/?jplx=MTB4YXd1d3NrbjRlMA==) (`other half` / *4 Poses · 1 Song · 2 Cities*)
> **Dokumen Pendamping:**
> - Sistem Desain & Token Visual: [DESIGN.md](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/485ae3ab-ba13-44ca-b20e-88e6aaf7fe28/DESIGN.md)
> - Prototype Visual Interaktif (6 Layar): [photobooth-ldr-concept.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/485ae3ab-ba13-44ca-b20e-88e6aaf7fe28/photobooth-ldr-concept.html)

---

## 1. Ringkasan Eksekutif & Hasil Analisis Video Referensi

### 1.1 Bedah Video Referensi (`@itsmaddykim` — Reel `DgjuMAbMaoh`)
Dari observasi langsung frame-by-frame pada Instagram Reel berdurasi ~15 detik tersebut:

| Aspek | Temuan Aktual dari Video |
|---|---|
| **Kreator & Konteks** | `@itsmaddykim` — Caption: *"new date idea for your long distance relationship 🤍"* · Audio: *Wham! — Last Christmas* |
| **Daya Tarik Viral** | **70,4K likes & 12K komentar** dalam ~22 jam karena format *asynchronous date* tanpa ribet install/login + hasil foto yang menyatu utuh melintasi jarak kota. |
| **Konsep Inti** | **`4 POSES · 1 SONG · 2 CITIES`** — Photobooth *Korean 4-Cut* versi split 2×4 (4 baris × 2 kolom). Partner A memotret 4 pose di **sisi kiri**, mengirim satu link unik (`?b=<sessionId>`), lalu Partner B melengkapi **sisi kanan** diiringi lagu dan tempo lirik yang sama. |
| **Alur 6 Layar** | 1. **Landing** (`other half ★`, `4 POSES / 1 SONG / 2 CITIES`, live webcam B&W di slot kiri atas, tombol `START ♥`) → 2. **Partner A Capture** (countdown besar `3-2-1`, flash putih, indikator `1/4`–`4/4`, lirik tersinkron + progress bar di kanan) → 3. **Share Link** (`★ YOUR HALF IS READY`, tombol `SEND THE LINK` + `RETAKE`, teks URL sesi) → 4. **Partner B Waiting & Capture** (`★ YOUR HALF IS WAITING`, 4 foto kiri terkunci sebagai *pose guide*, webcam kanan berjalan per baris dengan lirik yang sama) → 5. **Print Animation** (slot dispenser photobooth metalik perak di tengah, strip 2×4 meluncur turun keluar dari slot) → 6. **Final Result & Save** (strip 2×4 final di kiri-tengah + tombol `SAVE THIS STRIP` & `CLOSE`). |
| **Estetika & Gaya Visual** | **Minimalis Editorial + Korean Life4Cut Monochrome**: latar *warm dusty blush-cream* (putih hangat semu merah muda pucat), tipografi *condensed uppercase grotesk* warna arang gelap (*matte charcoal*), bingkai strip kertas putih bersih dengan pembatas horizontal tipis dan **sambungan tengah tanpa celah (*seamless seam*)** agar pose menyatu (contoh: membentuk *hand-heart* utuh di Frame 1, saling menatap di Frame 2, menopang dagu di Frame 3, saling menunjuk di Frame 4). |
| **Elemen Mikro Ikonik** | Bintang 5 sudut hitam (`★`), hati mini (`♥`) pada tombol `START`, garis samar panduan hati di sambungan Frame 1, kontras foto hitam-putih (*grayscale*) bergaya *Life4Cut*, serta animasi slot printer metalik 3D yang menjadi *payoff* emosional penutup. |

### 1.2 Kenapa Konsep Ini Kuat & Apa Celah yang Bisa Kita Tingkatkan?
Video referensi memiliki eksekusi yang sangat bersih, tetapi versi produksi yang akan dibangun Eugene perlu menutup 5 celah nyata agar jauh lebih tangguh untuk pengguna Indonesia maupun global:

1. **Optimalisasi Mobile & In-App Browser (Kritis):** Video memperlihatkan penggunaan di MacBook (desktop 3 kolom), padahal mayoritas trafik Instagram/TikTok/WhatsApp membuka link dari HP. Aplikasi kita wajib tampil setara memukau di desktop 3-kolom **dan** responsif mulus di mobile (`360px`–`430px`), lengkap dengan deteksi *in-app browser* (IG/LINE/TikTok WebView) jika akses kamera diblokir.
2. **Penyamakan Pencahayaan Lintas Zona Waktu (*LDR Auto-Exposure Balance*):** Pasangan LDR sering berbeda siang dan malam (misal Jakarta malam vs London/Tokyo siang). Kita tambahkan normalisasi kontras & luminans otomatis pada filter B&W agar sisi kiri dan kanan terlihat menyatu seperti diambil di satu bilik photobooth yang sama.
3. **Strategi Audio Bebas Pelanggaran Hak Cipta:** Menaruh file MP3 lagu komersial langsung di server berisiko DMCA. Kita rancang *Track & Beat Manifest Engine* modular dengan pilihan tema musik bebas royalti/original + *4-line poetic prompts* + opsi custom judul/kota.
4. **Ekspor Siap Viral (2 Format):** Selain **Classic Vertical Strip** (resolusi cetak 300 DPI), sediakan ekspor **1-Tap Instagram Story Card (9:16)** berlatar *blush-cream* agar pasangan langsung pamer ke IG Story/TikTok tanpa perlu crop manual.
5. **Privasi & Keamanan Foto Pasangan:** Token link minimal 128-bit/entropi tinggi agar tidak bisa ditebak (*unguessable*), penghapusan metadata EXIF/GPS otomatis di sisi klien, dan fitur *auto-expiry* (TTL 7 hari) + tombol hapus instan.

---

## 2. Visi Produk, Target Pengguna & Nilai Utama

### 2.1 Visi Produk
Menghadirkan pengalaman *virtual photobooth date* berbasis web tanpa login dan tanpa install yang terasa intim, editorial, hangat, dan instan — memungkinkan pasangan LDR (atau sahabat jarak jauh) menciptakan satu strip photobooth 2×4 yang menyatu sempurna seolah mereka duduk bersebelahan.

### 2.2 Persona Pengguna Utama

| Persona | Karakteristik & Situasi | Kebutuhan Utama |
|---|---|---|
| **Partner A (Inisiator Sesi)** | Membuka web dari link IG/TikTok atau browser HP/laptop; ingin bikin kejutan *date* kecil buat pasangan beda kota/negara. | Bisa langsung coba tanpa daftar akun, preview kamera B&W langsung kelihatan estetik, gampang ulang pose kalau gagal, dan kirim link lewat WhatsApp/IG DM dalam 1 ketukan. |
| **Partner B (Pelengkap Sesi)** | Menerima link di WhatsApp/DM saat waktu luang (sering beda zona waktu berjam-jam kemudian). | Begitu buka link langsung melihat 4 pose pasangannya sebagai panduan, gampang menyamakan posisi tangan/wajah tepat di garis sambungan, lalu menikmati momen "strip dicetak". |
| **Pasangan / Sahabat Penyimpan Kenangan** | Ingin menyimpan strip berkualitas tinggi untuk dicetak fisik, dijadikan wallpaper, atau diunggah ke Instagram Story. | File PNG tajam tanpa pecah, format vertikal siap IG Story, serta jaminan foto pribadi tidak berceceran publik di internet. |

---

## 3. Alur Pengguna & State Machine (6 Layar Utama)

```mermaid
stateDiagram-v2
    [*] --> Landing: Buka root URL
    [*] --> PartnerB_Intro: Buka URL ?b=<sessionId>

    state "Sesi Partner A (Kolom Kiri)" as PhaseA {
        Landing --> PermissionCheckA: Klik "START ♥"
        PermissionCheckA --> CaptureA: Kamera + Audio Siap
        CaptureA --> ShareReady: 4/4 Pose Selesai & Upload Sukses
        ShareReady --> CaptureA: Klik "RETAKE" (Ulang Semua / Per Frame)
        ShareReady --> LinkCopied: Klik "SEND THE LINK"
    }

    state "Sesi Partner B (Kolom Kanan)" as PhaseB {
        PartnerB_Intro --> SessionInvalid: Token Expired / Tidak Ditemukan
        PartnerB_Intro --> PermissionCheckB: Klik "COMPLETE OUR STRIP ♥"
        PermissionCheckB --> CaptureB: Kamera + Audio Siap (Foto Kiri Terkunci)
        CaptureB --> Composing: 4/4 Pose Selesai
        Composing --> PrintingAnimation: Strip 2x4 Selesai Dirakit
        PrintingAnimation --> FinalResult: Animasi Dispenser Selesai (1.4s)
        FinalResult --> CaptureB: Klik "RETAKE MY HALF" (Opsional)
        FinalResult --> Downloaded: Klik "SAVE THIS STRIP" / "IG STORY 9:16"
        FinalResult --> Landing: Klik "CLOSE" / "NEW BOOTH"
    }
```

### Rincian Setiap Layar (Setia pada Video Referensi)

1. **Layar 1 — Landing (`other half`)**
   - **Kiri:** Wordmark kecil `other half`, ikon bintang padat `★`, headline *condensed uppercase* bertingkat:
     - `4 POSES`
     - `1 SONG`
     - `2 CITIES`
     - Subcopy singkat (maks 3–4 baris) menjelaskan cara main, tombol pill hitam padat `START ♥`, plus pemilih halus tema lagu/vibe (opsional, non-intrusif, default langsung aktif agar 1 klik langsung jalan seperti di video).
   - **Tengah:** Strip vertikal 2×4 dengan bingkai kertas putih; Row 1 Kiri menampilkan *live grayscale webcam preview* (atau placeholder elegan sebelum izin kamera aktif), Row 1 Kanan berlatar gelap bertuliskan `their half`, Row 2–4 gelap polos.
   - **Kanan:** Area kosong lega (*gallery-airy whitespace*) hingga sesi dimulai (atau tampilkan pratinjau judul track aktif dengan huruf kecil minimalis).

2. **Layar 2 — Partner A Active Capture (`1/4` → `4/4`)**
   - Paragraf intro & tombol `START ♥` menghilang halus (*fade out*) sehingga fokus 100% tertuju pada strip dan tempo.
   - **Strip Tengah:** Sel aktif di kolom kiri (berurutan Row 1 → 2 → 3 → 4) menampilkan *live webcam B&W* + angka hitung mundur putih raksasa `3`, `2`, `1` di tengah baris + efek *camera flash* putih sesaat (`180ms`) saat jepret. Sel pasangan di kanan menampilkan indikator kecil `1/4` hingga `4/4`.
   - **Kolom Kanan:** Blok teks lirik/prompt *condensed uppercase* yang berubah sesuai baris + garis *progress bar* tipis horizontal yang melaju mulus mengikuti durasi beat per frame.
   - **Panduan Sambungan Halus:** Khusus Frame 1 (atau bisa di-toggle), tampilkan *ghost guide* amat tipis (misal setengah lengkung hati samar 20% opacity di tepi kanan sel kiri) agar posisi tangan pas di garis tengah; garis panduan ini **tidak pernah ikut terekam** ke hasil foto.

3. **Layar 3 — Share Link (`★ YOUR HALF IS READY`)**
   - **Kiri:** Headline `★ YOUR HALF IS READY`, instruksi ringkas, tombol utama pill hitam `SEND THE LINK` (otomatis memicu *Web Share API* di mobile atau *Copy to Clipboard* + feedback `"LINK COPIED ✓"` di desktop), tombol sekunder outline `RETAKE` (dan opsi klik salah satu foto kiri untuk retake 1 frame saja), serta kotak tampilan URL sesi (`https://<domain>/?b=<token>`).
   - **Tengah:** Keempat sel kiri menampilkan foto B&W terkunci; keempat sel kanan masih gelap (`their half`).
   - **Opsional Ringkas:** Input mini opsional nama kota pasangan (misal `JAKARTA` — otomatis terisi di *footer* strip nanti bila diinginkan, default kosong agar tetap ultra-minimalis).

4. **Layar 4 — Partner B Waiting & Capture (`★ YOUR HALF IS WAITING`)**
   - Partner B membuka link `?b=<token>`.
   - **Intro singkat sebelum jepret:** Partner B langsung melihat 4 pose Partner A di kolom kiri (sehingga bisa bersiap merencanakan pose balasan di tiap baris!), lalu klik `START MY HALF ♥` (penting juga secara teknis agar gestur klik membuka izin kamera & autoplay audio di Safari/Chrome mobile!).
   - **Saat Memotret:** Sama persis dengan Layar 2, tetapi *live webcam* berjalan turun di **kolom kanan** (Row 1 → 4) sementara 4 foto Partner A di kiri tetap tajam sebagai patokan posisi wajah, mata, dan tangan melintasi sambungan tengah! Lagu dan blok lirik kanan berjalan pada beat yang identik.

5. **Layar 5 — Metallic Photobooth Printer Animation**
   - Teks kiri dan kanan melenyap bersih (*clean center stage*).
   - Muncul **slot dispenser photobooth metalik perak berbayang 3D realistis** (horizontal/vertikal bergaya bilik foto fisik) di bagian atas-tengah layar.
   - Strip 2×4 yang sudah utuh meluncur turun perlahan dari balik celah slot (*mask clip overflow*) dengan ritme sedikit berjeda layaknya mesin cetak termal/foto (*micro-stepped mechanical ease*) + efek suara kertas dicetak lembut via Web Audio API.

6. **Layar 6 — Final Strip & Save Screen**
   - Strip 2×4 hasil akhir tampil lebih besar & megah di kiri-tengah layar dengan bayangan kertas lembut (*soft diffused drop shadow*).
   - Di sebelah kanan tampil tombol pill bertumpuk:
     - `SAVE THIS STRIP` (solid charcoal — unduh PNG resolusi tinggi strip 2×4)
     - `SAVE FOR IG STORY` (outline — unduh versi 9:16 berlatar *blush-cream* siap unggah Story)
     - `CLOSE` (ghost/outline — tutup atau buat sesi baru; disertai tautan kecil *Share Completed Link* agar Partner A juga bisa langsung melihat & menyimpan hasil akhirnya!).
   - **Penting untuk Partner A:** Begitu Partner B selesai, URL `?b=<token>` yang sama otomatis berubah status menjadi `COMPLETED` — jadi ketika Partner A membuka kembali link yang tadi ia kirim, ia langsung disuguhi **Layar 5 (Animasi Cetak)** dan **Layar 6 (Hasil Final)**!

---

## 4. Spesifikasi Fungsional Rinci (MVP vs V1.1 vs V2)

### 4.1 Prioritas Fitur

| Kode | Fitur | Prioritas | Deskripsi & Kriteria Diterima (*Acceptance Criteria*) |
|---|---|---|---|
| **FR-01** | **Split-Strip 2×4 Camera Engine** | **P0 (MVP)** | Akses `getUserMedia` (kamera depan, rasio terkunci sesuai sel setengah-baris), pratinjau *mirrored* secara horizontal, dan hasil tangkapan Canvas juga di-mirror agar arah gerakan tangan sesuai ekspektasi pengguna. |
| **FR-02** | **Beat-Synced Countdown, Flash & Lyrics** | **P0 (MVP)** | Setiap frame memakai jadwal beat presisi (`requestAnimationFrame` sinkron ke `audio.currentTime` atau monotonic timer fallback): durasi persiapan + hitung mundur `3-2-1` + flash putih `180ms` + transisi halus ke baris berikutnya. |
| **FR-03** | **Monochrome Life4Cut Filter & Auto-Exposure Match** | **P0 (MVP)** | Filter B&W kontras editorial diterapkan *real-time* di pratinjau dan dibakar permanen ke Canvas saat capture; tersedia kurva normalisasi *luminance* ringan agar sisi kiri dan kanan tetap seimbang meski diambil di kondisi pencahayaan berbeda (siang vs malam). |
| **FR-04** | **Seamless Center Seam & Mirror Alignment** | **P0 (MVP)** | Jarak horizontal antar kolom kiri & kanan = `0px` (menyatu sempurna), sedangkan jarak antar baris (horizontal divider) adalah bingkai kertas putih seragam (`10px`–`14px` skala ekspor). Kedua sisi memiliki *aspect ratio* & *object-fit: cover* identik. |
| **FR-05** | **Async Session Link (`?b=<token>`)** | **P0 (MVP)** | Partner A mengunggah 4 foto kiri terkompresi WebP/JPEG (total `< 600 KB`) ke storage dan menerima token aman (16 karakter base62). Membuka `?b=<token>` menampilkan sesi `WAITING_PARTNER` untuk Partner B, dan otomatis berubah ke `COMPLETED` setelah Partner B selesai. |
| **FR-06** | **Retake Flow** | **P0 (MVP)** | Partner A dapat menekan `RETAKE` sebelum membagikan link (bisa ulang seluruh 4 pose, atau klik 1 sel tertentu untuk ulang 1 pose saja). Partner B juga punya kesempatan 1 klik `RETAKE MY HALF` sebelum mengunci strip final (opsional toggle agar tidak langsung permanen kalau salah pose). |
| **FR-07** | **Metallic Printer Dispenser Animation** | **P0 (MVP)** | Transisi khusus setelah frame 4/4 selesai: strip keluar perlahan dari celah slot metalik dengan animasi berbasis `transform: translateY()` (60fps GPU-accelerated) + SFX printer lembut. |
| **FR-08** | **High-Res Client-Side Strip Export** | **P0 (MVP)** | Rendering akhir via HTML5 `<canvas>` di browser (0 beban CPU server): ekspor PNG `1200 × 2500 px` (Classic Strip) dan `1080 × 1920 px` (IG Story 9:16 Card). Fallback kompatibel iOS Safari (*share sheet* / long-press preview bila `download` attribute dibatasi). |
| **FR-09** | **In-App Browser & Permission Guard** | **P0 (MVP)** | Deteksi otomatis WebView Instagram/TikTok/LINE yang memblokir kamera atau unduhan, menampilkan kartu panduan 1 langkah ("Buka di Safari / Chrome") dengan tombol salin URL instan. |
| **FR-10** | **Multi-Track Mood Selector & Custom Prompt** | **P1 (V1.1)** | 3–5 paket vibe bebas hak cipta (*Winter Nostalgia*, *Midnight Lo-Fi*, *Sunday Acoustic*, *Silent Editorial*) lengkap dengan 4 baris lirik/prompt tersinkron + opsi ganti warna kertas strip (*Classic Cream*, *Warm Blush*, *Charcoal Film*, *Vintage Sepia*). |
| **FR-11** | **City Stamp & Date Watermark** | **P1 (V1.1)** | Opsional stempel minimalis di margin bawah strip: `JAKARTA ↔ TOKYO · DEC 2026 ★` dengan tipografi monospace ultra-rapi (bisa dinyalakan/dimatikan). |
| **FR-12** | **Couple Sync Status & Partner A Notification** | **P1 (V1.1)** | Saat Partner A kembali membuka link yang sama, langsung diputar animasi printer; opsional tombol *Copy Result Link* bagi Partner B untuk membalas chat Partner A ("Udah jadi nih, buka linknya!"). |
| **FR-13** | **Animated Print Replay Export (MP4/WebM)** | **P2 (V2)** | Ekspor video vertikal 8–10 detik (via WebCodecs/MediaRecorder di browser atau `motlab`/`ffmpeg-skill` pipeline) yang merekam animasi cetak + 4 pose + musik agar pasangan bisa langsung unggah ke Instagram Reels/TikTok. |
| **FR-14** | **Live Mode (WebRTC Optional)** | **P2 (V2)** | Mode tambahan opsional untuk pasangan yang sedang *video call* di jam yang sama agar bisa berpose *real-time* bareng (tetap menjaga mode *Async* sebagai fitur utama). |

### 4.2 Strategi Audio & Lisensi (Anti-DMCA & Anti-Bug iOS Safari)
- **Masalah Legal:** Lagu komersial berhak cipta (*Wham! — Last Christmas*) tidak boleh di-host mentah sebagai MP3 di server publik tanpa lisensi sinkronisasi.
- **Solusi Arsitektur (`TrackManifest`):**
  - Setiap lagu didefinisikan sebagai JSON deklaratif berisi: `id`, `title`, `audioUrl`, `bpm`, dan array 4 cue (`frameIndex`, `startSec`, `shutterSec`, `lyricLine`).
  - **V1 Launch Pack (100% Legal & Rp 0):** Sediakan 4 trek bebas royalti (*CC0 / Openverse / original synth-piano loops*) berdurasi ~20–24 detik + efek suara *shutter* & *printer* hasil sintesis **Web Audio API** (tanpa perlu file eksternal).
  - **Kepatuhan Autoplay Mobile:** `AudioContext.resume()` dan `audio.play()` **wajib** dipanggil secara sinkron di dalam *event handler* klik tombol `START ♥` / `START MY HALF ♥` agar tidak diblokir kebijakan autoplay iOS Safari & Chrome Mobile.
  - **Fallback Mode Hening:** Jika pengguna mematikan suara atau perangkat dalam mode *mute*, tempo hitung mundur tetap berjalan mulus memakai `performance.now()` sehingga alur foto tidak pernah macet.

---

## 5. Desain Visual & Koreografi Motion (Ringkasan)

Spesifikasi semantik lengkap tersedia di [DESIGN.md](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/485ae3ab-ba13-44ca-b20e-88e6aaf7fe28/DESIGN.md). Ringkasan aturan utamanya:

- **Palet Warna Kalibrasi (Editorial Rosy Paper):**
  - **Rosy Cream Canvas (`#F3E8E6`)** — Latar utama hangat bergaya kertas *editorial zine* (identik dengan rona di video `other-half-rosy`).
  - **Photo Paper White (`#FAF8F7`)** — Bingkai luar dan pemisah horizontal strip photobooth.
  - **Matte Charcoal Ink (`#171616`)** — Tipografi utama, ikon bintang `★`, tombol pill primer, dan latar slot kosong (bukan pure `#000000` agar lembut di layar OLED).
  - **Muted Warm Taupe (`#7A6E6C`)** — Teks sekunder, label kecil `other half`, `their half`, dan metadata.
  - **Brushed Aluminum (`#D8D6D4` → `#9E9C9A` → `#2B2A2A`)** — Khusus elemen skeuomorfik celah slot printer photobooth.
- **Tipografi Editorial (Tanpa `Inter` / Font Generik):**
  - **Display & Lirik:** `Barlow Condensed` / `Anton` / `Syne` (*ExtraBold/Black*, *uppercase*, *tight tracking* `-0.03em`, *line-height* `0.94`).
  - **Body & Tombol Pill:** `Plus Jakarta Sans` / `Satoshi` (*Regular/Medium*, *tracking* tombol `+0.08em` uppercase).
  - **URL, Counter (`1/4`), & Stempel Kota:** `JetBrains Mono` / `Geist Mono` (*tabular-nums*).
- **Koreografi Motion (Anti-Linear):**
  - **Countdown `3-2-1`:** *Scale-pop* dari `1.18 → 1.0` + *opacity* `0 → 1` menggunakan kurva `cubic-bezier(0.16, 1, 0.3, 1)` dalam `260ms`.
  - **Camera Shutter Flash:** Overlay `#FFFFFF` naik instan (`40ms`) lalu luruh halus (`220ms` ease-out) dibarengi suara klik mekanis.
  - **Lyric Progress Bar:** Animasi `transform: scaleX(0 → 1)` berbasis waktu aktual lagu (bukan `width` agar 100% GPU-accelerated).
  - **Printer Slot Dispense:** Strip meluncur turun keluar dari slot metalik (`translateY(-102%) → translateY(0%)`) selama `1.45s` dengan kurva *mechanical stepped deceleration* agar terasa seperti mesin cetak fisik.
- **Anti-Slop Guardrails:** Dilarang menggunakan gradien neon ungu/biru, ikon bento generik, emoji berlebihan di UI, bayangan *neon glow*, atau stiker norak yang merusak kesan editorial minimalis.

---

## 6. Arsitektur Teknis (Target Biaya Rp 0 / Always-Free)

### 6.1 Rekomendasi Tech Stack (100% Gratis untuk Launch & Skala Awal)

| Lapisan | Pilihan Utama (Recommended) | Alternatif Rp 0 | Alasan Pemilihan |
|---|---|---|---|
| **Frontend & API** | **Next.js 15 (App Router) + TypeScript + Tailwind/Vanilla CSS** di **Vercel Hobby (Rp 0)** | Astro / Vite SPA + Cloudflare Pages | Deployment cepat, SSR ringan untuk meta tag *OpenGraph* saat link `?b=<token>` dibagikan di WhatsApp/IG DM! |
| **Metadata Sesi (DB)** | **Cloud Firestore (Always-Free `asia-southeast2` Jakarta)** atau **Upstash Redis Free** | Supabase Postgres Free | Latensi ultra-rendah untuk pengguna Indonesia/SEA; cocok dengan infrastruktur *always-free* Eugene. |
| **Penyimpanan Foto** | **Cloudflare R2 Free Tier (10 GB, Rp 0 Egress!)** | Firebase Storage / Supabase Storage | Foto pasangan dibaca bolak-balik saat Partner B buka link & saat hasil dibuka ulang — R2 menghapus risiko biaya *bandwidth egress*! |
| **Image Compositing** | **100% Client-Side HTML5 `<canvas>`** | — | Nol biaya server compute, instan tanpa antrean, dan kualitas penuh langsung di perangkat pengguna. |
| **Audio & SFX** | **Web Audio API + Static Compressed Audio (`.mp3`/`.ogg` `< 250 KB`)** | — | Zero dependency berbayar, responsif di mobile, hemat kuota. |

### 6.2 Model Data Sesi (`booths/{sessionId}`)

```typescript
export type BoothStatus = "WAITING_PARTNER" | "COMPLETED" | "EXPIRED" | "DELETED";

export interface BoothFrame {
  index: 0 | 1 | 2 | 3;
  objectKey: string;         // Path privat di R2/Storage, bukan URL tebakan
  avgLuminance: number;      // 0..255 untuk Auto-Exposure Matching antar pasangan
  capturedAt: string;        // ISO timestamp
}

export interface BoothSession {
  id: string;                // 16-char crypto random base62 (>= 95-bit entropy)
  status: BoothStatus;
  trackId: string;           // ID lagu/beat manifest (mis. "winter-chime-01")
  stripTheme: "rosy-paper" | "classic-white" | "charcoal-film";
  cityA?: string;            // Opsional (maks 24 char, disanitasi)
  cityB?: string;            // Opsional (maks 24 char, disanitasi)
  partnerAFrames: BoothFrame[]; // 4 frame kolom kiri
  partnerBFrames?: BoothFrame[]; // 4 frame kolom kanan (diisi saat Partner B selesai)
  createdAt: string;
  completedAt?: string;
  expiresAt: string;         // Default +7 hari (TTL auto-purge)
}
```

### 6.3 Kontrak API Ringkas

| Method & Endpoint | Fungsi | Validasi & Guard |
|---|---|---|
| `POST /api/booths` | Membuat sesi baru & mengembalikan `sessionId` + 4 *presigned upload URL* (Partner A) + `ownerSecret` (disimpan di `sessionStorage` Partner A untuk hak `RETAKE`/`DELETE`). | Rate limit: `10 sesi / jam / IP`; validasi Zod pada `trackId` & `stripTheme`. |
| `POST /api/booths/:id/commit-a` | Mengonfirmasi 4 foto kiri sudah terunggah & valid, mengaktifkan link `?b=:id`. | Cek keberadaan & *magic bytes* WebP/JPEG (`<= 400 KB/frame`). |
| `GET /api/booths/:id` | Mengambil metadata sesi + *short-lived signed read URLs* (TTL 10 menit) untuk foto yang tersedia. | Jangan pernah kembalikan `ownerSecret`; kembalikan `410 Gone` jika `EXPIRED`/`DELETED`. |
| `POST /api/booths/:id/complete-b` | Mengeluarkan *presigned upload URL* (jika status masih `WAITING_PARTNER`) lalu mengunci 4 foto kanan Partner B dan mengubah status ke `COMPLETED` secara atomik (*transactional lock*). | Cegah *race condition* jika 2 orang membuka link bersamaan; tolak jika status sudah `COMPLETED` (`409 Conflict`). |
| `DELETE /api/booths/:id` | Menghapus permanen sesi & seluruh 8 file foto di storage atas permintaan pasangan. | Wajib menyertakan token otorisasi sesi valid. |
| `GET /api/health` | Endpoint kesehatan deployment. | Mengembalikan HTTP `200 { status: "ok" }`. |

### 6.4 Performa & Batas Teknis (*Performance Budgets*)
- **Ukuran tiap foto setengah-baris (upload):** Maks `600 × 900 px`, format WebP kualitas `0.86` (~70–130 KB per frame → total 4 frame `< 500 KB`, upload selesai `< 1,5 detik` di jaringan 4G).
- **Resolusi Ekspor Strip Final:** `1200 × 2500 px` PNG (cukup tajam untuk dicetak fisik ukuran *photostrip* 2×6 inci @ 300 DPI).
- **Dynamic OpenGraph Card:** Ketika Partner A menempelkan link `?b=<token>` di WhatsApp/IG DM, tampilkan preview kartu editorial netral bertuliskan *"Someone left half a photobooth strip for you ★ — Complete your 4 poses"* (**tanpa** membocorkan foto wajah Partner A di preview publik OG image demi privasi!).

---

## 7. Keamanan, Privasi & Threat Model (`vibe-security-docs`)

Karena aplikasi ini memproses **foto wajah intim pasangan** lewat tautan tanpa login, keamanan dan privasi adalah fitur kelas satu — bukan pelengkap:

| Ancaman | Risiko | Mitigasi Wajib Sebelum Launch |
|---|---|---|
| **Link Enumeration / Scraping Foto Pasangan (IDOR)** | **KRITIS** | Gunakan `crypto.randomBytes` → 16 karakter base62 (~95 bit entropi, mustahil di-bruteforce). Jangan pernah gunakan ID inkremental (`1, 2, 3`) atau mempublikasikan daftar sesi. Bucket storage **wajib privat** dengan *signed URL* berumur pendek (10 menit). |
| **Penyalahgunaan Storage & Spam Upload (DoS)** | **TINGGI** | Rate limiting ketat per IP (`POST /api/booths`), *presigned URL* dibatasi tepat ukuran maksimal (`<= 500 KB/file`) dan `Content-Type` (`image/webp` / `image/jpeg`), plus verifikasi *magic bytes* sebelum commit. |
| **Kebocoran Lokasi & Metadata Foto (EXIF/GPS)** | **TINGGI** | Karena tangkapan berasal dari HTML5 `<canvas>.toBlob()`, seluruh EXIF/GPS otomatis terbuang bersih di sisi klien sebelum menyentuh jaringan. |
| **Foto Tersimpan Selamanya Tanpa Kendali** | **TINGGI** | Terapkan kebijakan **Auto-Expiry TTL 7 Hari** (Firestore TTL policy + Cloudflare R2 Object Lifecycle Rule) sehingga foto otomatis terhapus permanen, ditambah tombol *"Delete This Booth Forever"*. |
| **XSS via Input Nama Kota / Custom Prompt** | **SEDANG** | Validasi skema ketat dengan Zod (alfanumerik + spasi/tanda baca terbatas, maks 24 karakter) dan render teks murni (tanpa `dangerouslySetInnerHTML`). |
| **Race Condition / Timpa Pose Partner B** | **SEDANG** | Transaksi atomik pada database saat mengubah `WAITING_PARTNER` → `COMPLETED`, serta header keamanan standar (`CSP`, `HSTS`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(self)`). |

---

## 8. Rencana Verifikasi, Quality Gates & Deployment

Mengikuti `autonomous-swe-architect`, `anti-slop-guardrails`, dan `deploy-vercel-gcp`:

1. **Automated Testing:**
   - **Unit Test (`Vitest`):** Pengujian *Beat Timing Engine*, fungsi normalisasi luminans B&W, generator token entropi, validasi skema Zod, dan kalkulasi dimensi *canvas compositor* (2×4 Strip & 9:16 IG Story).
   - **E2E Browser Test (`Playwright`):** Menggunakan *fake video stream* Chromium (`--use-fake-device-for-media-stream`) untuk menguji penuh alur Partner A (4 pose + upload + share link) → Partner B (buka `?b=<token>` + 4 pose + animasi printer + download PNG) pada viewport `375×812` (mobile) dan `1440×900` (desktop).
2. **Quality & Security Gates:**
   - Zero TypeScript errors (`tsc --noEmit`), lint bersih (`npx @biomejs/biome check`), audit dependensi (`npm audit`), dan pemindaian keamanan (`semgrep`) + verifikasi zero secret bocor di bundle klien (`NEXT_PUBLIC_*`).
3. **Deployment Pipeline:**
   - Deploy preview di Vercel → Smoke test `/api/health` & alur kamera end-to-end di perangkat mobile nyata (iOS Safari + Android Chrome) → Promosi ke Production.

---

## 9. Metrik Keberhasilan & Roadmap Implementasi

### 9.1 Kerangka Metrik Produk (Tanpa Angka Asumsi)
Metrik nyata yang wajib diukur lewat analitik ringan ramah privasi (misal Vercel Analytics / event counter anonim tanpa pelacakan PII):
- **North Star Metric:** *Completed Couple Strips* (jumlah strip 2×4 yang diselesaikan oleh Partner B dan diunduh).
- **Funnel Kunci:**
  1. `Landing → Camera Allowed` (mengukur hambatan izin kamera / WebView)
  2. `Partner A Started → Link Generated` (tingkat penyelesaian 4 pose pertama)
  3. `Link Generated → Partner B Opened` (efektivitas *sharing loop*)
  4. `Partner B Opened → Strip Saved` (tingkat penyelesaian sesi pasangan)
  5. `Viral Coefficient (K-Factor)` — seberapa banyak penerima strip ikut klik *"Make Your Own Booth"*.

### 9.2 Roadmap Bertahap

| Fase | Lingkup Kerja | Output Deliverable |
|---|---|---|
| **Fase 1 — Foundation & Visual Craft** | Inisialisasi Next.js + token [DESIGN.md](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/485ae3ab-ba13-44ca-b20e-88e6aaf7fe28/DESIGN.md), layout 3 kolom desktop + responsif mobile, komponen 2×4 strip, animasi slot printer metalik. | UI lengkap & interaktif bisa dicoba lokal (*mock camera* / webcam nyata). |
| **Fase 2 — Camera, Beat Sync & Canvas Engine** | Engine `getUserMedia` + mirroring, filter B&W + auto-exposure match, Web Audio beat & lyric sync, ekspor PNG 2×4 & 9:16 IG Story. | Mode *solo test* & komposit strip resolusi cetak bekerja mulus. |
| **Fase 3 — Backend Async Session & Security** | Integrasi Firestore/Upstash + Cloudflare R2 (Rp 0), API *presigned URL*, token aman, auto-expiry TTL 7 hari, OG preview aman privasi, & Playwright E2E tests. | Aplikasi siap dipakai pasangan LDR secara nyata di production Vercel. |
| **Fase 4 — Polish & Viral Expansion (V1.1–V2)** | Multi-track vibe selector, stempel nama kota (`CITY A ↔ CITY B`), variasi warna kertas strip, dan ekspor video animasi cetak untuk Reels/TikTok. | Versi siap pertumbuhan viral organik. |

---

## 10. Pertanyaan Terbuka untuk Konfirmasi Eugene

Sebelum masuk ke tahap coding, beberapa keputusan produk yang perlu kita kunci bareng:
1. **Nama Brand Aplikasi:** Mau pakai gaya nama seperti `other half`, atau bikin brand original buatan Eugene sendiri (misal: *Two Halves*, *Halfway*, *Across*, *Dua Kota*, atau nama khusus pilihanmu)?
2. **Pilihan Audio / Lagu:** Mau langsung pakai **Paket Audio Bebas Royalti + 4-Line Prompt** (100% aman legal & Rp 0), atau mau juga dukungan **30s Preview / Custom Lirik Pasangan**?
3. **Backend Rp 0 Pilihan:** Lebih prefer **Vercel + Firestore (`asia-southeast2` Jakarta) + Cloudflare R2**, atau **Vercel + Supabase (DB & Storage dalam 1 dashboard)**?
4. **Target Simpan Dokumen:** Mau PRD dan `DESIGN.md` ini sekalian diunggah ke folder Google Drive **Photobooth LDR** kamu sekarang?
