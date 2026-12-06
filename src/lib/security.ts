import crypto from "node:crypto";
import { z } from "zod";
import { TRACKS } from "@/config/tracks";
import { roundCoordinateForPrivacy } from "@/lib/geo";

const BASE62_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const VALID_TRACK_IDS = new Set(TRACKS.map((t) => t.id));

/**
 * Generates a cryptographically strong base62 token.
 * 16 base62 chars provide ~95.3 bits of entropy — unguessable for link-only private photo booths.
 */
export function generateSecureToken(length = 16): string {
  const bytes = crypto.randomBytes(length * 2);
  let out = "";
  for (let i = 0; i < bytes.length && out.length < length; i++) {
    if (bytes[i] < 248) {
      out += BASE62_ALPHABET[bytes[i] % 62];
    }
  }
  while (out.length < length) {
    const b = crypto.randomBytes(1)[0];
    if (b < 248) out += BASE62_ALPHABET[b % 62];
  }
  return out;
}

export function getSigningSecret(): string {
  const envSecret = process.env.BOOTH_SIGNING_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalThis.__boothDevSecret) {
    globalThis.__boothDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__boothDevSecret;
}

declare global {
  // eslint-disable-next-line no-var
  var __boothDevSecret: string | undefined;
}

export function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

export function verifyOwnerSecret(provided: string | null, expectedHash: string): boolean {
  if (!provided || provided.length < 16) return false;
  const actualBuf = Buffer.from(hashSecret(provided), "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function signImageAccess(
  sessionId: string,
  slot: string,
  ttlSeconds = 600,
): { exp: number; sig: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${sessionId}:${slot}:${exp}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return { exp, sig };
}

export function verifyImageAccess(
  sessionId: string,
  slot: string,
  expStr: string | null,
  sig: string | null,
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const payload = `${sessionId}:${slot}:${exp}`;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export const MAX_FRAME_BYTES = 600 * 1024; // 600 KB strict cap per half-frame

export type VerifiedImageMime = "image/webp" | "image/jpeg" | "image/png";

export function detectImageMimeFromMagicBytes(buf: Buffer): VerifiedImageMime | null {
  if (buf.length < 12 || buf.length > MAX_FRAME_BYTES) return null;

  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }

  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }

  return null;
}

export function decodeAndValidateDataUrl(
  dataUrl: string,
): { buffer: Buffer; mime: VerifiedImageMime } | null {
  const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const declaredMime = match[1] as VerifiedImageMime;
  const buffer = Buffer.from(match[2], "base64");
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime || detectedMime !== declaredMime) return null;
  return { buffer, mime: detectedMime };
}

// ---------- Strict Zod Schemas ----------

export const SessionIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9]{12,24}$/, "Invalid session ID format");

export const SlotNameSchema = z.enum(["a0", "a1", "a2", "a3", "b0", "b1", "b2", "b3"]);

const CityNameSchema = z
  .string()
  .trim()
  .max(28, "City name max 28 characters")
  .regex(/^[A-Za-z0-9À-ÖØ-öø-ÿ .,'-]*$/, "City name contains unsupported characters")
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const LatSchema = z
  .number()
  .min(-90)
  .max(90)
  .optional()
  .transform((v) => (typeof v === "number" ? roundCoordinateForPrivacy(v) : undefined));

const LngSchema = z
  .number()
  .min(-180)
  .max(180)
  .optional()
  .transform((v) => (typeof v === "number" ? roundCoordinateForPrivacy(v) : undefined));

export const FrameInputSchema = z.object({
  dataUrl: z.string().min(40).max(850_000),
  avgLuminance: z.number().min(0).max(255),
});

export const CreateBoothSchema = z.object({
  trackId: z.string().refine((id) => VALID_TRACK_IDS.has(id), "Unsupported trackId"),
  stripTheme: z
    .enum([
      "rosy-paper",
      "classic-white",
      "charcoal-film",
      "boarding-pass",
      "film-35mm",
      "picnic-check",
      "sage-journal",
    ])
    .default("rosy-paper"),
  cityA: CityNameSchema,
  latA: LatSchema,
  lngA: LngSchema,
  frames: z.array(FrameInputSchema).length(4),
});

export const RetakePartnerASchema = z.object({
  frames: z.array(FrameInputSchema).length(4),
  cityA: CityNameSchema,
  latA: LatSchema,
  lngA: LngSchema,
});

export const CompletePartnerBSchema = z.object({
  cityB: CityNameSchema,
  latB: LatSchema,
  lngB: LngSchema,
  frames: z.array(FrameInputSchema).length(4),
});

// ---------- Sliding Window Rate Limiter ----------

interface RateEntry {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateEntry>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = rateBuckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, entry);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  entry.timestamps.push(now);
  rateBuckets.set(key, entry);
  return { allowed: true, remaining: limit - entry.timestamps.length, retryAfterSec: 0 };
}

export function resetRateLimitsForTests(): void {
  rateBuckets.clear();
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "127.0.0.1";
}
