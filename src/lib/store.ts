import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { StripPaperTheme } from "@/config/brand";
import { calculateHaversineKm, findCityByName, roundCoordinateForPrivacy } from "@/lib/geo";
import {
  type VerifiedImageMime,
  generateSecureToken,
  hashSecret,
  signImageAccess,
} from "@/lib/security";

export type BoothStatus = "WAITING_PARTNER" | "COMPLETED" | "EXPIRED" | "DELETED";
export type ExpiryReason = "INVITE_24H_EXPIRED" | "STORAGE_7D_EXPIRED";

export interface StoredFrameMeta {
  index: 0 | 1 | 2 | 3;
  slot: "a0" | "a1" | "a2" | "a3" | "b0" | "b1" | "b2" | "b3";
  mime: VerifiedImageMime;
  avgLuminance: number;
  capturedAt: string;
}

export interface BoothRecord {
  id: string;
  ownerSecretHash: string;
  status: BoothStatus;
  expiredReason?: ExpiryReason;
  trackId: string;
  stripTheme: StripPaperTheme;
  cityA?: string;
  latA?: number;
  lngA?: number;
  cityB?: string;
  latB?: number;
  lngB?: number;
  distanceKm?: number;
  partnerAFrames: StoredFrameMeta[];
  partnerBFrames?: StoredFrameMeta[];
  createdAt: string;
  completedAt?: string;
  /**
   * Dual-Stage Retention Policy:
   * - WAITING_PARTNER: createdAt + 24 hours (invite link lifetime)
   * - COMPLETED: completedAt + 7 days (completed couple photo storage lifetime)
   * Video IG Story exports are generated client-side on-the-fly and NEVER stored on the server.
   */
  expiresAt: string;
}

export interface PublicFrameView {
  index: 0 | 1 | 2 | 3;
  slot: string;
  url: string;
  avgLuminance: number;
}

export interface PublicBoothView {
  id: string;
  status: BoothStatus;
  trackId: string;
  stripTheme: StripPaperTheme;
  cityA?: string;
  latA?: number;
  lngA?: number;
  cityB?: string;
  latB?: number;
  lngB?: number;
  distanceKm?: number;
  partnerAFrames: PublicFrameView[];
  partnerBFrames?: PublicFrameView[];
  createdAt: string;
  completedAt?: string;
  expiresAt: string;
  retentionLabel: string;
}

export interface DecodedFrameUpload {
  buffer: Buffer;
  mime: VerifiedImageMime;
  avgLuminance: number;
}

export function getInviteTtlMs(): number {
  const hours = Number(process.env.BOOTH_INVITE_TTL_HOURS ?? 24);
  return (Number.isFinite(hours) && hours > 0 ? hours : 24) * 60 * 60 * 1000;
}

export function getCompletedStorageTtlMs(): number {
  const days = Number(process.env.BOOTH_STORAGE_TTL_DAYS ?? 7);
  return (Number.isFinite(days) && days > 0 ? days : 7) * 24 * 60 * 60 * 1000;
}

function getDataRoot(): string {
  if (process.env.BOOTH_DATA_DIR) {
    return path.resolve(process.env.BOOTH_DATA_DIR);
  }
  // Serverless environments (Vercel) have read-only project root; use writable /tmp fallback
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "seeyou-babe-booth-data");
  }
  return path.resolve(process.cwd(), ".booth-data");
}

function getBoothDir(sessionId: string): string {
  if (!/^[A-Za-z0-9]{12,24}$/.test(sessionId)) {
    throw new Error("Invalid session ID");
  }
  const root = getDataRoot();
  const dir = path.resolve(root, sessionId);
  if (!dir.startsWith(root + path.sep)) {
    throw new Error("Path traversal blocked");
  }
  return dir;
}

function resolveCoords(
  city?: string,
  lat?: number,
  lng?: number,
): { lat?: number; lng?: number } {
  if (typeof lat === "number" && typeof lng === "number") {
    return {
      lat: roundCoordinateForPrivacy(lat),
      lng: roundCoordinateForPrivacy(lng),
    };
  }
  if (city) {
    const preset = findCityByName(city);
    if (preset) {
      return { lat: preset.lat, lng: preset.lng };
    }
  }
  return {};
}

const completionLocks = new Set<string>();

export async function createBoothSession(params: {
  trackId: string;
  stripTheme: StripPaperTheme;
  cityA?: string;
  latA?: number;
  lngA?: number;
  frames: DecodedFrameUpload[];
}): Promise<{ record: BoothRecord; ownerSecret: string }> {
  const id = generateSecureToken(16);
  const ownerSecret = generateSecureToken(32);
  const now = new Date();
  // Stage 1 TTL: Invite link active for 24 hours (1 day)
  const expires = new Date(now.getTime() + getInviteTtlMs());

  const dir = getBoothDir(id);
  await fs.mkdir(dir, { recursive: true });

  const partnerAFrames: StoredFrameMeta[] = [];
  for (let i = 0; i < 4; i++) {
    const slot = `a${i}` as "a0" | "a1" | "a2" | "a3";
    const frame = params.frames[i];
    await fs.writeFile(path.join(dir, `${slot}.bin`), frame.buffer);
    partnerAFrames.push({
      index: i as 0 | 1 | 2 | 3,
      slot,
      mime: frame.mime,
      avgLuminance: Math.round(frame.avgLuminance),
      capturedAt: now.toISOString(),
    });
  }

  const coordsA = resolveCoords(params.cityA, params.latA, params.lngA);

  const record: BoothRecord = {
    id,
    ownerSecretHash: hashSecret(ownerSecret),
    status: "WAITING_PARTNER",
    trackId: params.trackId,
    stripTheme: params.stripTheme,
    cityA: params.cityA,
    latA: coordsA.lat,
    lngA: coordsA.lng,
    partnerAFrames,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };

  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(record, null, 2), "utf-8");

  void sweepExpiredBooths().catch(() => undefined);

  return { record, ownerSecret };
}

export async function getBoothRecord(sessionId: string): Promise<BoothRecord | null> {
  try {
    const dir = getBoothDir(sessionId);
    const raw = await fs.readFile(path.join(dir, "meta.json"), "utf-8");
    const record = JSON.parse(raw) as BoothRecord;

    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      const reason: ExpiryReason =
        record.status === "WAITING_PARTNER" ? "INVITE_24H_EXPIRED" : "STORAGE_7D_EXPIRED";
      await deleteBoothSession(sessionId);
      return { ...record, status: "EXPIRED", expiredReason: reason };
    }
    return record;
  } catch {
    return null;
  }
}

export async function updatePartnerAFrames(
  sessionId: string,
  frames: DecodedFrameUpload[],
  cityA?: string,
  latA?: number,
  lngA?: number,
): Promise<BoothRecord | null> {
  const existing = await getBoothRecord(sessionId);
  if (!existing || existing.status !== "WAITING_PARTNER") return null;

  const dir = getBoothDir(sessionId);
  const now = new Date();
  const updatedFrames: StoredFrameMeta[] = [];

  for (let i = 0; i < 4; i++) {
    const slot = `a${i}` as "a0" | "a1" | "a2" | "a3";
    const frame = frames[i];
    await fs.writeFile(path.join(dir, `${slot}.bin`), frame.buffer);
    updatedFrames.push({
      index: i as 0 | 1 | 2 | 3,
      slot,
      mime: frame.mime,
      avgLuminance: Math.round(frame.avgLuminance),
      capturedAt: now.toISOString(),
    });
  }

  const nextCityA = cityA ?? existing.cityA;
  const coordsA = resolveCoords(nextCityA, latA ?? existing.latA, lngA ?? existing.lngA);

  const updated: BoothRecord = {
    ...existing,
    cityA: nextCityA,
    latA: coordsA.lat,
    lngA: coordsA.lng,
    partnerAFrames: updatedFrames,
    // Reset 24h invite window on fresh retake
    expiresAt: new Date(now.getTime() + getInviteTtlMs()).toISOString(),
  };
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(updated, null, 2), "utf-8");
  return updated;
}

export async function completeBoothWithPartnerB(params: {
  sessionId: string;
  cityB?: string;
  latB?: number;
  lngB?: number;
  frames: DecodedFrameUpload[];
}): Promise<
  | { ok: true; record: BoothRecord }
  | { ok: false; code: 404 | 409 | 410; error: string; expiredReason?: ExpiryReason }
> {
  if (completionLocks.has(params.sessionId)) {
    return { ok: false, code: 409, error: "Booth is already being completed" };
  }

  completionLocks.add(params.sessionId);
  try {
    const existing = await getBoothRecord(params.sessionId);
    if (!existing) {
      return { ok: false, code: 404, error: "Booth session not found" };
    }
    if (existing.status === "EXPIRED" || existing.status === "DELETED") {
      return {
        ok: false,
        code: 410,
        expiredReason: existing.expiredReason,
        error:
          existing.expiredReason === "INVITE_24H_EXPIRED"
            ? "Link undangan 24 jam sudah kedaluwarsa dan dihapus otomatis. Buat sesi baru ya!"
            : "Masa simpan foto 7 hari sudah berakhir dan foto telah dihapus otomatis.",
      };
    }
    if (existing.status === "COMPLETED") {
      return { ok: false, code: 409, error: "This photobooth strip is already completed" };
    }

    const dir = getBoothDir(params.sessionId);
    const now = new Date();
    const partnerBFrames: StoredFrameMeta[] = [];

    for (let i = 0; i < 4; i++) {
      const slot = `b${i}` as "b0" | "b1" | "b2" | "b3";
      const frame = params.frames[i];
      await fs.writeFile(path.join(dir, `${slot}.bin`), frame.buffer);
      partnerBFrames.push({
        index: i as 0 | 1 | 2 | 3,
        slot,
        mime: frame.mime,
        avgLuminance: Math.round(frame.avgLuminance),
        capturedAt: now.toISOString(),
      });
    }

    const coordsB = resolveCoords(params.cityB, params.latB, params.lngB);
    let distanceKm: number | undefined;
    if (
      typeof existing.latA === "number" &&
      typeof existing.lngA === "number" &&
      typeof coordsB.lat === "number" &&
      typeof coordsB.lng === "number"
    ) {
      distanceKm = calculateHaversineKm(
        { lat: existing.latA, lng: existing.lngA },
        { lat: coordsB.lat, lng: coordsB.lng },
      );
    }

    // Stage 2 TTL: Completed couple photos remain in storage for 7 days (1 week), then auto-purged
    const completedStorageExpires = new Date(now.getTime() + getCompletedStorageTtlMs());

    const updated: BoothRecord = {
      ...existing,
      status: "COMPLETED",
      cityB: params.cityB,
      latB: coordsB.lat,
      lngB: coordsB.lng,
      distanceKm,
      partnerBFrames,
      completedAt: now.toISOString(),
      expiresAt: completedStorageExpires.toISOString(),
    };

    const tmpPath = path.join(dir, "meta.json.tmp");
    await fs.writeFile(tmpPath, JSON.stringify(updated, null, 2), "utf-8");
    await fs.rename(tmpPath, path.join(dir, "meta.json"));

    return { ok: true, record: updated };
  } finally {
    completionLocks.delete(params.sessionId);
  }
}

export async function readBoothFrameBinary(
  sessionId: string,
  slot: "a0" | "a1" | "a2" | "a3" | "b0" | "b1" | "b2" | "b3",
): Promise<{ buffer: Buffer; mime: VerifiedImageMime } | null> {
  const record = await getBoothRecord(sessionId);
  if (!record || record.status === "EXPIRED" || record.status === "DELETED") return null;

  const allFrames = [...record.partnerAFrames, ...(record.partnerBFrames ?? [])];
  const meta = allFrames.find((f) => f.slot === slot);
  if (!meta) return null;

  try {
    const dir = getBoothDir(sessionId);
    const buffer = await fs.readFile(path.join(dir, `${slot}.bin`));
    return { buffer, mime: meta.mime };
  } catch {
    return null;
  }
}

export async function deleteBoothSession(sessionId: string): Promise<boolean> {
  try {
    const dir = getBoothDir(sessionId);
    await fs.rm(dir, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

export function toPublicBoothView(record: BoothRecord): PublicBoothView {
  const buildFrameUrl = (slot: string): string => {
    const { exp, sig } = signImageAccess(record.id, slot, 600);
    return `/api/booths/${record.id}/image/${slot}?exp=${exp}&sig=${sig}`;
  };

  return {
    id: record.id,
    status: record.status,
    trackId: record.trackId,
    stripTheme: record.stripTheme,
    cityA: record.cityA,
    latA: record.latA,
    lngA: record.lngA,
    cityB: record.cityB,
    latB: record.latB,
    lngB: record.lngB,
    distanceKm: record.distanceKm,
    partnerAFrames: record.partnerAFrames.map((f) => ({
      index: f.index,
      slot: f.slot,
      url: buildFrameUrl(f.slot),
      avgLuminance: f.avgLuminance,
    })),
    partnerBFrames: record.partnerBFrames?.map((f) => ({
      index: f.index,
      slot: f.slot,
      url: buildFrameUrl(f.slot),
      avgLuminance: f.avgLuminance,
    })),
    createdAt: record.createdAt,
    completedAt: record.completedAt,
    expiresAt: record.expiresAt,
    retentionLabel:
      record.status === "WAITING_PARTNER"
        ? "Link aktif 24 jam"
        : "Foto tersimpan 7 hari · Video di-generate di perangkat",
  };
}

export async function sweepExpiredBooths(): Promise<number> {
  const root = getDataRoot();
  let removed = 0;
  try {
    const entries = await fs.readdir(/*turbopackIgnore: true*/ root, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const metaFile = path.join(/*turbopackIgnore: true*/ root, entry.name, "meta.json");
        const raw = await fs.readFile(metaFile, "utf-8");
        const meta = JSON.parse(raw) as BoothRecord;
        if (new Date(meta.expiresAt).getTime() <= Date.now()) {
          await fs.rm(path.join(/*turbopackIgnore: true*/ root, entry.name), {
            recursive: true,
            force: true,
          });
          removed++;
        }
      } catch {
        // Ignore non-booth entries
      }
    }
  } catch {
    // Root may not exist yet
  }
  return removed;
}
