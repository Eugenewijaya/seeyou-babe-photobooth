# seeyou babe photobooth ★

**4 Poses · 1 Song · 2 Cities · 1 Flight Map** — Editorial asynchronous split-strip photobooth for long-distance couples.

Crafted by **Instagram [`@epidoey`](https://instagram.com/epidoey)**.

## Key Features

- **Editorial 2×4 Split-Strip Photobooth:** Warm rosy-cream (`#F3E8E6`) aesthetic, condensed uppercase display typography, zero-gap `0px` center seam so hand-hearts and poses fuse cleanly, plus *Life4Cut* B&W auto-exposure matching across day/night time zones.
- **Privacy-Friendly Location & Distance Engine:** Browser GPS permission (rounded to 2 decimals / city-level privacy) or 72+ Indonesian & international manual city selector calculating real Haversine kilometers & estimated flight time.
- **Moving 9:16 IG Story Video (100% On-Device):** Editorial Google-Maps-style flight animation with a flying airplane, curved contrail route, live kilometer odometer (`0 KM → 5,786 KM`), and animated 2×4 collage reveal — generated locally via HTML5 Canvas + `MediaRecorder` + Web Audio soundtrack (**0 bytes of video stored on server**).
- **Dual-Stage Privacy Retention Policy:**
  - **Invite Link (`WAITING_PARTNER`):** Active for **24 hours (1 day)** — automatically expires (`410 Gone`) and purges Partner A's frames if not completed.
  - **Completed Photos (`COMPLETED`):** Stored securely for **7 days (1 week)**, then automatically deleted permanently (plus instant creator delete).
- **30-Second Web Promo Film (`/promo`):** Official brand & marketing promo film built in code with 9:16 Reels and 16:9 Web toggles + direct 30s video download.

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000` (main photobooth) and `http://localhost:3000/promo` (30s promo film).

## Verification

```bash
npm run typecheck
npm test
npm run build
```

## Deploy to Vercel (Free / Rp 0)

1. Import this GitHub repository in Vercel with project name `seeyou-babe-photobooth`.
2. Add `BOOTH_SIGNING_SECRET` (32+ random hex bytes) in Vercel Environment Variables.
3. For persistent multi-region 7-day photo storage across serverless invocations, configure the optional Cloudflare R2 + Cloud Firestore credentials listed in [`.env.example`](./.env.example).

## Documentation

- Product Requirements: [PRD.md](./PRD.md)
- Semantic Design System: [DESIGN.md](./DESIGN.md)
- Security & Threat Model: [docs/security/](./docs/security/)
