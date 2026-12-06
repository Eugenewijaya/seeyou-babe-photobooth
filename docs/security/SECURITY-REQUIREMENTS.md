# SECURITY-REQUIREMENTS.md

> **Project:** `other-half-photobooth`
> **Version:** `1.0`
> **Last Updated:** `2026-12-06`
> **Owner:** Eugene Wijaya

---

## 1. Security Objectives

- Protect intimate couple photobooth sessions and face photos shared via zero-login links from enumeration, scraping, unauthorized modification, or lingering retention.
- Enforce strict server-side input validation, image magic-bytes checks, signed short-lived image reads, per-IP rate limits, and 7-day auto-expiry TTL.
- Ensure every critical security requirement is covered by automated unit and negative API tests before production deployment.

---

## 2. Session & Capability-Link Security (Zero-Login Architecture)

- **Unguessable Booth Tokens:** Generate 16-character base62 session IDs using `crypto.randomBytes` with modulo-bias rejection (~95.3 bits of entropy).
- **Creator Ownership Secret:** Issue a 32-character cryptographically random `ownerSecret` on creation (`POST /api/booths`), stored server-side only as a SHA-256 hash and verified with `crypto.timingSafeEqual` on `PATCH` (retake) and `DELETE` (permanent wipe).
- **No Public Listing / Indexing:** Never expose a session list endpoint and return `robots: noindex, nofollow` on `?b=<token>` pages.
- **Privacy-Safe OpenGraph Previews:** Social link previews on `?b=<token>` never expose user face images.

---

## 3. Private Image Access & Upload Validation

- **Signed Short-Lived Image URLs:** Stream stored frames through `/api/booths/:id/image/:slot` gated by HMAC-SHA256 signatures with a 10-minute expiration (`exp` + `sig`).
- **Magic-Bytes Inspection:** Validate binary image headers (`WebP`, `JPEG`, `PNG`) and reject mismatched MIME headers or files exceeding `600 KB` per half-frame.
- **Zero EXIF/GPS Leakage:** Capture frames cleanly through client-side HTML5 `<canvas>` so camera EXIF and GPS coordinates never leave the device.
- **Path Traversal Prevention:** Strictly validate `SessionIdSchema` (`^[A-Za-z0-9]{12,24}$`) and `SlotNameSchema` (`a0`–`b3`) and verify resolved storage paths remain inside the booth data root.

---

## 4. API & Transport Security

- **Rate Limiting:** Sliding-window per-IP rate limits on `POST /api/booths` (`15/hr`), `POST /api/booths/:id/complete` (`20/hr`), and `GET /api/booths/:id` (`120/min`).
- **Atomic Partner B Lock:** Prevent race conditions or overwrites when Partner B completes a strip (`409 Conflict` if already completed).
- **Security Headers (`next.config.ts`):** Enforce `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(self), microphone=(), geolocation=()`.
- **Auto-Expiry TTL:** Default 7-day retention (`BOOTH_TTL_DAYS`), returning `410 Gone` and removing expired artifacts automatically.

---

## 5. Secrets & Supply-Chain Hygiene

- **Zero Hardcoded Secrets:** Production `BOOTH_SIGNING_SECRET`, Cloudflare R2 keys, and Firestore credentials are injected only via Vercel/cloud secret env vars.
- **Client Isolation:** Never place private credentials under `NEXT_PUBLIC_*`.
- **Gitignore Enforcement:** `.env*`, `.booth-data/`, `*.pem`, `*.key`, and service account JSONs are excluded from git.

---

## 6. Requirement Priority Matrix

| ID | Requirement | Priority | Verification Method | Status |
|---|---|---|---|---|
| SEC-01 | 95-bit base62 booth IDs + `ownerSecret` timing-safe auth on `PATCH`/`DELETE` | Critical | `security.test.ts` + `booths-api.test.ts` | Verified |
| SEC-02 | Private images gated by short-lived HMAC signed URLs | Critical | `security.test.ts` + `booths-api.test.ts` | Verified |
| SEC-03 | Magic-bytes + 600 KB upload verification & Zod XSS validation | High | `security.test.ts` | Verified |
| SEC-04 | Atomic Partner B completion lock (`409 Conflict` on replay) | High | `booths-api.test.ts` | Verified |
| SEC-05 | Per-IP sliding-window rate limiting | High | `security.test.ts` | Verified |
| SEC-06 | Security headers (`CSP`, `Permissions-Policy`, `nosniff`, `DENY`) | Medium | `next.config.ts` + live server | Verified |
| SEC-07 | Zero hardcoded secrets & clean dependency audit (`0 vulnerabilities`) | High | Secret scan + `npm audit --omit=dev` | Verified |
