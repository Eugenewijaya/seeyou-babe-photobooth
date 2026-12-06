# SECURITY-ARCHITECTURE.md

> **Project:** `other-half-photobooth`
> **Version:** `1.0`
> **Last Updated:** `2026-12-06`

---

## 1. Layered Controls Summary

- **Frontend (`src/components/`, `next.config.ts`):**
  - CSP (`default-src 'self'`, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(self)`.
  - Zero `dangerouslySetInnerHTML`; all city labels and URLs rendered as plain React text nodes.
  - Camera frames drawn through `<canvas>` before upload — removing all camera EXIF/GPS metadata client-side.
- **API & Validation (`src/lib/security.ts`, `src/app/api/booths/**`):**
  - Zod schema validation (`CreateBoothSchema`, `RetakePartnerASchema`, `CompletePartnerBSchema`, `SessionIdSchema`, `SlotNameSchema`).
  - Binary magic-bytes inspection (`detectImageMimeFromMagicBytes`) enforcing declared MIME === actual binary header and `<= 600 KB`.
  - Sliding-window per-IP rate limiting on create, complete, and read endpoints.
- **Authorization & Private Media (`src/lib/store.ts`):**
  - Booth IDs are unguessable 16-char base62 capability tokens; mutating creator endpoints (`PATCH`, `DELETE`) require `x-owner-secret` matched via `timingSafeEqual` against `ownerSecretHash`.
  - Binary frames are never stored under `public/`; reads stream through `/api/booths/:id/image/:slot` gated by HMAC-SHA256 tokens expiring after 10 minutes.
- **Retention & Secrets:**
  - Automatic 7-day TTL check on read plus background expired-booth sweep (`sweepExpiredBooths`).
  - `.booth-data/` and `.env*` are strictly gitignored; production signing keys and R2/Firestore credentials live only in platform Secret Manager / Vercel Env.
