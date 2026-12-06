import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as completeBooth } from "@/app/api/booths/[id]/complete/route";
import { GET as getImage } from "@/app/api/booths/[id]/image/[slot]/route";
import {
  DELETE as deleteBooth,
  GET as getBooth,
  PATCH as patchBooth,
} from "@/app/api/booths/[id]/route";
import { POST as createBooth } from "@/app/api/booths/route";
import { GET as healthCheck } from "@/app/api/health/route";
import { resetRateLimitsForTests } from "@/lib/security";

const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

let tempDataDir: string;

beforeAll(async () => {
  tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "seeyou-babe-test-"));
  process.env.BOOTH_DATA_DIR = tempDataDir;
});

afterAll(async () => {
  await fs.rm(tempDataDir, { recursive: true, force: true });
});

beforeEach(() => {
  resetRateLimitsForTests();
});

function makeFourFrames(lum = 128) {
  return Array.from({ length: 4 }, () => ({
    dataUrl: VALID_PNG_DATA_URL,
    avgLuminance: lum,
  }));
}

describe("seeyou babe photobooth API Lifecycle, Dual TTL & Negative Security Tests", () => {
  it("returns 200 on /api/health with seeyou-babe-photobooth identity", async () => {
    const res = await healthCheck();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ok");
    expect(json.service).toBe("seeyou-babe-photobooth");
    expect(json.credit).toBe("@epidoey");
  });

  it("enforces 24h invite TTL -> 7-day completed storage TTL -> Haversine km -> 409 Conflict -> Authorized Delete", async () => {
    // 1. Partner A creates booth with high-precision GPS coords (server must round to 2 decimals)
    const beforeCreateMs = Date.now();
    const createRes = await createBooth(
      new Request("http://localhost:3000/api/booths", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify({
          trackId: "prettiest-glow",
          stripTheme: "rosy-paper",
          cityA: "Jakarta",
          latA: -6.208763,
          lngA: 106.845599,
          frames: makeFourFrames(110),
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.id).toMatch(/^[A-Za-z0-9]{16}$/);
    expect(created.booth.status).toBe("WAITING_PARTNER");
    expect(created.booth.latA).toBe(-6.21);
    expect(created.booth.lngA).toBe(106.85);

    // Verify Stage 1 Invite TTL is ~24 hours (between 23.9h and 24.1h)
    const inviteHours = (new Date(created.booth.expiresAt).getTime() - beforeCreateMs) / 3_600_000;
    expect(inviteHours).toBeGreaterThan(23.9);
    expect(inviteHours).toBeLessThan(24.1);

    const sessionId = created.id as string;
    const ownerSecret = created.ownerSecret as string;

    // 2. Unsigned image access blocked (403)
    const unsignedImgRes = await getImage(
      new Request(`http://localhost:3000/api/booths/${sessionId}/image/a0`),
      { params: Promise.resolve({ id: sessionId, slot: "a0" }) },
    );
    expect(unsignedImgRes.status).toBe(403);

    // 3. Signed image URL succeeds (200)
    const signedUrl: string = created.booth.partnerAFrames[0].url;
    const validImgRes = await getImage(new Request(`http://localhost:3000${signedUrl}`), {
      params: Promise.resolve({ id: sessionId, slot: "a0" }),
    });
    expect(validImgRes.status).toBe(200);

    // 4. Unauthorized PATCH blocked (403 IDOR)
    const unauthPatch = await patchBooth(
      new Request(`http://localhost:3000/api/booths/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frames: makeFourFrames(130) }),
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(unauthPatch.status).toBe(403);

    // 5. Partner B completes strip from Tokyo -> switches TTL to 7 days & computes Haversine km
    const beforeCompleteMs = Date.now();
    const completeRes = await completeBooth(
      new Request(`http://localhost:3000/api/booths/${sessionId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({
          cityB: "Tokyo",
          latB: 35.6762,
          lngB: 139.6503,
          frames: makeFourFrames(140),
        }),
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(completeRes.status).toBe(200);
    const completed = await completeRes.json();
    expect(completed.booth.status).toBe("COMPLETED");
    expect(completed.booth.distanceKm).toBeGreaterThan(5700);
    expect(completed.booth.distanceKm).toBeLessThan(5850);

    // Verify Stage 2 Storage TTL is ~7 days (between 6.99d and 7.01d)
    const storageDays =
      (new Date(completed.booth.expiresAt).getTime() - beforeCompleteMs) / 86_400_000;
    expect(storageDays).toBeGreaterThan(6.99);
    expect(storageDays).toBeLessThan(7.01);

    // 6. Duplicate Partner B completion rejected (409 Conflict)
    const duplicateRes = await completeBooth(
      new Request(`http://localhost:3000/api/booths/${sessionId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.3" },
        body: JSON.stringify({ frames: makeFourFrames(140) }),
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(duplicateRes.status).toBe(409);

    // 7. Unauthorized DELETE rejected (403)
    const unauthDelete = await deleteBooth(
      new Request(`http://localhost:3000/api/booths/${sessionId}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(unauthDelete.status).toBe(403);

    // 8. Authorized DELETE wipes booth permanently
    const authDelete = await deleteBooth(
      new Request(`http://localhost:3000/api/booths/${sessionId}`, {
        method: "DELETE",
        headers: { "x-owner-secret": ownerSecret },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(authDelete.status).toBe(200);
  });

  it("auto-purges expired 24-hour invite links and returns 410 Gone with INVITE_24H_EXPIRED", async () => {
    const createRes = await createBooth(
      new Request("http://localhost:3000/api/booths", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.9" },
        body: JSON.stringify({
          trackId: "prettiest-glow",
          stripTheme: "rosy-paper",
          cityA: "Bandung",
          frames: makeFourFrames(120),
        }),
      }),
    );
    const created = await createRes.json();
    const sessionId = created.id as string;

    // Backdate expiresAt to simulate 24h elapsed
    const metaPath = path.join(tempDataDir, sessionId, "meta.json");
    const meta = JSON.parse(await fs.readFile(metaPath, "utf-8"));
    meta.expiresAt = new Date(Date.now() - 5000).toISOString();
    await fs.writeFile(metaPath, JSON.stringify(meta), "utf-8");

    const expiredRes = await getBooth(
      new Request(`http://localhost:3000/api/booths/${sessionId}`),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(expiredRes.status).toBe(410);
    const body = await expiredRes.json();
    expect(body.expiredReason).toBe("INVITE_24H_EXPIRED");

    // Verify storage directory was permanently deleted from disk
    await expect(fs.access(path.join(tempDataDir, sessionId))).rejects.toThrow();
  });
});
