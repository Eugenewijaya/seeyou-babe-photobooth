# Motion Template Factory — Blueprint SOP (`seeyou-babe-photobooth`)

> **Tujuan:** Menstandarisasi proses kloning referensi video/UI motion graphic apa pun + lagu baru (full / reff) menjadi template multi-format (`9:16`, `4:3`, `3:4`, `1:1`, `16:9`) yang sinkron lirik & beat, mengimpor foto photobooth pasangan secara dinamis, dan langsung muncul di **Autoplay Landing Showcase** serta siap dipakai di aplikasi (`Rp 0`).

---

## 1. Arsitektur End-to-End (Repeatable 8-Step Loop)

```mermaid
flowchart TD
    S1["Step 1: Intake Referensi & Lagu<br/>(Drive URL / MP4 / Web UI URL + MP3 + Range Reff)"]
    S2["Step 2: Visual & Token Extraction<br/>(extract_style_tokens.py -> Contact Sheet / Live Screenshot + Hex/Font)"]
    S3["Step 3: Brand Logo, Font & UI Primitives<br/>(motion-asset-cloner: SVG Vector Spotify/Google/iOS + Google Fonts)"]
    S4["Step 4: Beat Grid & Lyric Cue Sync<br/>(beat_sync.py -> BPM, 4-Beat Bars, RMS Drop Peaks)"]
    S5{"Step 5: Archetype Baru<br/>atau Pakai Ulang?"}
    S5A["Pakai Archetype Eksisting<br/>(Tulis templates/<id>.json saja)"]
    S5B["Buat Archetype Baru<br/>(promo-hyperframes/<archetype>/index.html<br/>+ GSAP window.__timelines.main)"]
    S6["Step 6: One-Command Factory Render<br/>(add_template_pipeline.py -> 5 Format MP4 + -14 LUFS)"]
    S7["Step 7: motionmaxxing Visual QA Gate<br/>(Inspeksi QA Sheet 4:3 & 9:16 side-by-side vs Referensi)"]
    S8["Step 8: Auto-Register ke Aplikasi & Deploy<br/>(src/config/motion-templates.json -> Autoplay Landing + Vitest + Vercel)"]

    S1 --> S2 --> S3 --> S4 --> S5
    S5 -- "Style sama (mis. iOS Spotify)" --> S5A --> S6
    S5 -- "Style baru (mis. Google Search / IG)" --> S5B --> S6
    S6 --> S7 --> S8
```

---

## 2. Struktur Folder Blueprint di Repo

```text
seeyou-babe-photobooth/
├── promo-hyperframes/
│   ├── BLUEPRINT.md                           # Dokumen SOP ini
│   ├── scripts/
│   │   ├── add_template_pipeline.py           # CLI 1-perintah: validasi -> beat -> render 5 format -> QA -> register
│   │   └── cloner/
│   │       ├── extract_style_tokens.py        # Ekstrak frame video referensi / screenshot live URL (Google, Spotify, dll)
│   │       ├── beat_sync.py                   # Deteksi BPM, 4-beat bars, dan RMS vocal peak
│   │       ├── render_hyperframes_multi.py    # Deterministic headless Chrome + FFmpeg multi-format renderer
│   │       └── ui-primitives.md               # Pustaka SVG vector (Spotify, Apple Photos, Google Search, iOS Glass)
│   └── <archetype-slug>/                      # Contoh: ios-spotify-memories/
│       ├── index.html                         # Engine HTML5 + CSS3 + GSAP 3 adaptif 5 rasio (data-format)
│       ├── assets/                            # gsap.min.js + album covers / brand SVGs
│       └── templates/
│           ├── lany-prettiest.json            # Manifest lagu #1
│           └── chrisye-untukku.json           # Manifest lagu #2
├── public/motion-samples/
│   └── <template-id>-{9x16,4x3,3x4,1x1,16x9}.mp4
└── src/
    ├── config/
    │   ├── motion-templates.json              # Registry deklaratif (di-update otomatis oleh CLI!)
    │   └── motion-templates.ts                # Typed loader untuk LandingPage & Studio
    ├── components/MotionShowcaseSection.tsx   # Autoplay landing showcase + switcher lagu & 5 format
    └── __tests__/motion-templates.test.ts     # Guard otomatis: pastikan 5 MP4 valid untuk setiap template
```

---

## 3. Kontrak Archetype Engine (`index.html`)

Setiap archetype baru (mis. `google-search-memories`, `instagram-story-recap`, `imessage-polaroid-drop`) **wajib** memenuhi 5 kontrak deterministik agar kompatibel 100% dengan `render_hyperframes_multi.py` dan `add_template_pipeline.py`:

1. **Query Parameter Loader:** Membaca `?template=<id>&format=<9:16|4:3|3:4|1:1|16:9>&render=1` dan memuat `./templates/<id>.json` (atau menerima `window.__INJECT_CONFIG__` untuk injeksi foto couple dinamis).
2. **Responsive Format Attribute:** Menyetel `document.documentElement.dataset.format = format` dan menskalakan tipografi/komposisi melalui `--u: min(1vw, 1vh)` + override `html[data-format="..."]` sehingga **nol overflow & nol clipping** pada kelima rasio.
3. **Dynamic Photobooth Photo Slots:** Mengonsumsi array foto dari `cfg.photos` dengan `object-fit: cover; object-position: center 20%` agar wajah pasangan tidak pernah terpotong.
4. **Asset Ready Gate:** Menunggu seluruh `<img>` decode & `document.fonts.ready`, baru menyetel `window.__READY__ = true`.
5. **Deterministic GSAP Seek Hook:**
   ```js
   window.__timelines = { main: tl };
   window.__seek = (sec) => tl.seek(Math.min(cfg.durationSec, Math.max(0, sec)), false);
   ```

---

## 4. Katalog Archetype Siap Ekspansi (Multi-Referensi)

| Archetype Slug | Gaya Visual Referensi | Aset Kunci (`motion-asset-cloner`) | Status |
|---|---|---|---|
| `ios-spotify-memories` | iOS Dark iMessage → Spotify Synced Lyrics 3D Tilt → Apple Photos Parallax + PiP Dock → Split Credits | SF Pro/Inter, SVG Spotify 3-wave, Apple Photos 8-petal, iOS Liquid Glass toolbar | **Aktif (2 Lagu, 10 MP4)** |
| `google-search-memories` | Google Search typing animation → "Did you mean: *nama pasangan*?" → Image Search Bento Grid + Lyric Overlay | Product Sans/Outfit, Google G multicolor SVG, screenshot Google Search pill bar | **Siap Dibangun Saat Referensi Masuk** |
| `ig-story-lyric-scrapbook` | Instagram Story HUD + Polaroid Film Strip drop + Sticker Tanggal & Kota LDR + Kinetic Lyrics | Instrument Serif + Jakarta Sans, IG HUD icons, paper grain overlay | **Siap Dibangun Saat Referensi Masuk** |
| `spotify-vinyl-player` | Full Spotify Now Playing card + Spinning Vinyl Album Cover + Word-Synced Karaoke + 4-Pose Strip Reveal | Plus Jakarta Sans, Spotify progress bar + heart/shuffle SVG, CSS 3D vinyl spin | **Siap Dibangun Saat Referensi Masuk** |

---

## 5. Cara Menjalankan Pipeline Untuk Setiap Referensi & Lagu Baru

### Langkah A — Unduh & Bedah Referensi + Screenshot UI
```bash
# 1. Unduh referensi & lagu dari Google Drive
gdrive readonly download <REF_FILE_ID> --out /tmp/ref.mp4
gdrive readonly download <SONG_FILE_ID> --out /tmp/song.mp3

# 2A. Bedah referensi video frame-by-frame (contact sheet + hex palette)
python3 promo-hyperframes/scripts/cloner/extract_style_tokens.py \
  --video /tmp/ref.mp4 --fps 2 --out-dir /tmp/ref_tokens

# 2B. ATAU screenshot live web UI template (mis. Google Search / Spotify)
python3 promo-hyperframes/scripts/cloner/extract_style_tokens.py \
  --url "https://www.google.com/search?q=why+do+i+miss+you" \
  --viewport 1080x1920 --out-dir /tmp/ui_tokens
```

### Langkah B — Ekstrak Beat Grid & Tulis Manifest JSON
```bash
python3 promo-hyperframes/scripts/cloner/beat_sync.py \
  --audio /tmp/song.mp3 --start 48.5 --duration 30.0 --out /tmp/beats.json
```
Susun manifest `promo-hyperframes/<archetype>/templates/<template-id>.json` dengan kunci beat dari `beats.json` + lirik tepat pada puncak vokal.

### Langkah C — Eksekusi 1 Perintah: Render 5 Format + QA + Auto-Register ke Website
```bash
python3 promo-hyperframes/scripts/add_template_pipeline.py \
  --archetype ios-spotify-memories \
  --manifest promo-hyperframes/ios-spotify-memories/templates/<template-id>.json \
  --audio /tmp/song.mp3 \
  --start 48.5 \
  --quality web \
  --crf 26 \
  --register \
  --edition-tag "Reff Only · 128 BPM" \
  --lyric-highlight "Kutipan lirik utama..." \
  --cover-web-path "/motion-samples/<template-id>-cover.jpg"
```

### Langkah D — Visual QA Gate, Unit Test & Deploy
```bash
# 1. Inspeksi QA sheet (/tmp/motion-blueprint-work/<template-id>/qa_*.jpg)
# 2. Jalankan test suite + production build
npm test && npm run build
```

---

## 6. Format Pengiriman Batch Referensi & Lagu (Intake Form)

Setiap kali kamu ingin menambahkan template baru, cukup kirim daftar singkat seperti ini:

```text
Template #N:
- Referensi Visual: <Link Google Drive video / Link web UI (mis. Google Search, Spotify, IG)>
- Lagu: <Link Google Drive MP3 / Judul + Artis>
- Bagian Lagu: <Reff saja (mm:ss - mm:ss) / Full clip>
- Nuansa Chat/Teks: <ID / EN / Mix LDR>
- Format Prioritas: <Semua 5 format (9:16, 4:3, 3:4, 1:1, 16:9) / khusus tertentu>
```
