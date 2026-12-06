# SECURITY-CHECKLIST.md — Pre-Launch Security Gate

> **Project:** `seeyou-babe-photobooth` (`@epidoey`)
> **Release Target:** `v2.0 (Flight Map + Moving IG Story + 24h/7d Dual TTL + 30s Web Promo)`
> **Last Updated:** `2026-12-06`

---

## 1. Capability Auth, Ownership (IDOR) & Dual Retention TTL

- [x] 16-char crypto base62 session IDs verified (`src/__tests__/security.test.ts`)
- [x] `PATCH` and `DELETE` reject missing/wrong `x-owner-secret` with HTTP `403` (`src/__tests__/booths-api.test.ts`)
- [x] Unsigned or tampered image slot URLs rejected with HTTP `403` (`src/__tests__/booths-api.test.ts`)
- [x] Duplicate Partner B completion rejected with HTTP `409 Conflict` (`src/__tests__/booths-api.test.ts`)
- [x] 24-hour invite link expiry auto-deletes frames & returns `410 Gone` (`INVITE_24H_EXPIRED`)
- [x] 7-day completed photo retention enforced on completion (`STORAGE_7D_EXPIRED`)
- [x] Video IG Story & 30s Promo rendered 100% client-side (zero server video storage)

## 2. Geolocation Privacy, Input Validation & Storage Safety

- [x] GPS coordinates rounded to 2 decimal places (~1.1 km city-level fuzzing, zero home address storage)
- [x] Magic-bytes check rejects forged MIME / non-image payloads (`src/__tests__/security.test.ts`)
- [x] Zod schema blocks XSS payloads in `cityA`/`cityB` (`src/__tests__/security.test.ts`)
- [x] Path traversal blocked on booth storage directory resolution (`src/lib/store.ts`)
- [x] Private frames excluded from `public/` and gitignored (`.booth-data/`)

## 3. Headers, Rate Limits & Secrets

- [x] Per-IP sliding-window rate limiter verified (`src/__tests__/security.test.ts`)
- [x] Security headers (`CSP`, `Permissions-Policy: camera=(self), geolocation=(self)`, `nosniff`, `DENY`) configured
- [x] Zero hardcoded secrets in source tree or client bundle (`CLEAN_SECRETS`)
- [x] `npm audit --omit=dev` clean (`0 vulnerabilities`)

## 4. Build & Live Verification

- [x] `npm run typecheck` passes with 0 errors
- [x] `npm test` passes 100% (`14/14` tests across 4 suites)
- [x] `npm run build` succeeds cleanly with 0 warnings (Next.js 16.5.0 Turbopack)
- [x] Live browser QA passes on `/` (Location + Full Partner A→B + Flight Story Preview + 2×4 Strip) and `/promo` (30s Promo Film 9:16 & 16:9) with `0` console errors

---

## Pre-Launch Status Summary

| Metric | Count |
|---|---|
| Total Checks | `20` |
| Passed (`[x]`) | `20` |
| Critical / High Risks Open | `0` |
| Medium / Low Risks Open | `0` |

**Launch Decision:** `[x] APPROVED FOR PRODUCTION DEPLOYMENT`
