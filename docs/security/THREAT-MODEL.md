# THREAT-MODEL.md — Application Security Risk Assessment

> **Project:** `other-half-photobooth`
> **Version:** `1.0`
> **Last Updated:** `2026-12-06`
> **Scope:** Next.js Frontend, Camera/Canvas Pipeline, Booth REST API, Local/R2 Storage

---

## 1. Threat Model Overview

```mermaid
flowchart LR
    U[Partner A / B Browser] -->|HTTPS + Camera Canvas| FE[Next.js Frontend]
    FE -->|JSON + Base64 WebP| API[Next.js API Routes]
    API -->|Zod + Rate Limit + Magic Bytes| STORE[(Booth Metadata & Private Blobs)]
    API -->|HMAC Signed 10m URL| IMG[Image Stream Route]
    IMG -->|Verified Binary| FE
```

---

## 2. System Context

- **Critical Assets:**
  - Private couple face photographs (`a0`–`a3`, `b0`–`b3`)
  - Session capability tokens (`?b=<16-char>`) and `ownerSecret` hashes
  - `BOOTH_SIGNING_SECRET` (HMAC signing key) and optional R2/Firestore credentials
- **Trust Boundaries:**
  - Client browser (untrusted) ↔ Next.js API routes (trusted validation boundary)
  - Public `?b=<token>` holder (Partner B read + single completion) ↔ Creator `ownerSecret` holder (retake + permanent delete)
- **Entry Points:**
  - `POST /api/booths`, `GET|PATCH|DELETE /api/booths/:id`, `POST /api/booths/:id/complete`, `GET /api/booths/:id/image/:slot`
  - Query string `?b=<token>` and optional `cityA` / `cityB` inputs

---

## 3. Threat & Risk Assessment Matrix

| Threat | Attack Vector | Impact | Risk | Mitigation |
|---|---|---|---|---|
| **Link Enumeration / Scraping (IDOR)** | Guessing sequential booth IDs or altering image slot URLs to harvest strangers' couple photos | High | **CRITICAL** | 16-char crypto base62 IDs (~95 bits), HMAC-signed 10-min image URLs bound to `sessionId:slot:exp`, zero directory/list endpoints |
| **Unauthorized Retake or Deletion** | Third party calling `PATCH` or `DELETE /api/booths/:id` using only the shared `?b=` link | High | **HIGH** | Separate 32-char `ownerSecret` hashed with SHA-256 server-side and verified with `crypto.timingSafeEqual` |
| **Malicious File Upload / Storage DoS** | Uploading HTML/SVG/JS scripts or multi-MB payloads disguised as `image/webp` | High | **HIGH** | Strict magic-bytes validation (`WebP`/`JPEG`/`PNG`), 600 KB/frame cap, per-IP rate limits |
| **Duplicate Completion Race Condition** | Two clients submitting `POST /complete` concurrently to overwrite Partner B's frames | Medium | **MEDIUM** | In-process completion mutex + status check (`409 Conflict`) + atomic metadata rename |
| **XSS via City Stamp Input** | Injecting `<script>` tags into `cityA` or `cityB` rendered in footer or HTML | Medium | **MEDIUM** | Strict Zod regex (`^[A-Za-z0-9 .,'-]*$`, max 24 chars), React auto-escaping, and CSP |
| **EXIF/GPS & Lingering Retention** | Accidentally leaking home GPS coordinates or keeping photos online indefinitely | High | **HIGH** | Fresh client-side `<canvas>` encoding strips all EXIF/GPS; 7-day automatic TTL purge + instant delete |
