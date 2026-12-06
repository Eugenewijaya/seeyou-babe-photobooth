import { beforeEach, describe, expect, it } from "vitest";
import {
  CreateBoothSchema,
  checkRateLimit,
  decodeAndValidateDataUrl,
  detectImageMimeFromMagicBytes,
  generateSecureToken,
  hashSecret,
  resetRateLimitsForTests,
  signImageAccess,
  verifyImageAccess,
  verifyOwnerSecret,
} from "@/lib/security";

// Minimal valid 1x1 PNG buffer
const VALID_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("Security utilities", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("generates 16-char base62 tokens with unique high entropy", () => {
    const tokens = new Set(Array.from({ length: 100 }, () => generateSecureToken(16)));
    expect(tokens.size).toBe(100);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9]{16}$/);
    }
  });

  it("verifies ownerSecret using timing-safe hash comparison", () => {
    const secret = generateSecureToken(32);
    const hash = hashSecret(secret);
    expect(verifyOwnerSecret(secret, hash)).toBe(true);
    expect(verifyOwnerSecret("wrong-secret-value-1234", hash)).toBe(false);
    expect(verifyOwnerSecret(null, hash)).toBe(false);
  });

  it("validates HMAC signed image tokens and rejects tampering or expiry", () => {
    const { exp, sig } = signImageAccess("AbCdEf1234567890", "a0", 300);
    expect(verifyImageAccess("AbCdEf1234567890", "a0", String(exp), sig)).toBe(true);
    // Tampered slot (IDOR attempt)
    expect(verifyImageAccess("AbCdEf1234567890", "a1", String(exp), sig)).toBe(false);
    // Tampered session ID
    expect(verifyImageAccess("OtherSession1234", "a0", String(exp), sig)).toBe(false);
    // Expired token
    const expired = signImageAccess("AbCdEf1234567890", "a0", -10);
    expect(
      verifyImageAccess("AbCdEf1234567890", "a0", String(expired.exp), expired.sig),
    ).toBe(false);
  });

  it("validates image magic bytes and rejects forged MIME headers", () => {
    const validPng = decodeAndValidateDataUrl(`data:image/png;base64,${VALID_PNG_BASE64}`);
    expect(validPng).not.toBeNull();
    expect(validPng?.mime).toBe("image/png");

    // Spoofed MIME: claiming image/webp while payload is PNG
    const spoofed = decodeAndValidateDataUrl(`data:image/webp;base64,${VALID_PNG_BASE64}`);
    expect(spoofed).toBeNull();

    // Arbitrary HTML/script disguised as base64 image
    const htmlPayload = Buffer.from("<script>alert(1)</script>").toString("base64");
    expect(decodeAndValidateDataUrl(`data:image/png;base64,${htmlPayload}`)).toBeNull();
    expect(detectImageMimeFromMagicBytes(Buffer.from("not an image"))).toBeNull();
  });

  it("rejects XSS or oversized strings in CreateBoothSchema", () => {
    const frame = {
      dataUrl: `data:image/png;base64,${VALID_PNG_BASE64}`,
      avgLuminance: 120,
    };
    const xssResult = CreateBoothSchema.safeParse({
      trackId: "prettiest-glow",
      stripTheme: "rosy-paper",
      cityA: "<script>alert(1)</script>",
      frames: [frame, frame, frame, frame],
    });
    expect(xssResult.success).toBe(false);

    const validResult = CreateBoothSchema.safeParse({
      trackId: "prettiest-glow",
      stripTheme: "rosy-paper",
      cityA: "Jakarta",
      frames: [frame, frame, frame, frame],
    });
    expect(validResult.success).toBe(true);
  });

  it("enforces sliding-window per-IP rate limiting", () => {
    expect(checkRateLimit("ip:1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("ip:1", 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit("ip:1", 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThanOrEqual(1);
  });
});
