import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { MOTION_FORMATS, MOTION_TEMPLATES } from "@/config/motion-templates";
import { describe, expect, it } from "vitest";

describe("motion-templates catalog", () => {
  it("registers both initial song templates with valid beat and duration metadata", () => {
    expect(MOTION_TEMPLATES.length).toBeGreaterThanOrEqual(2);
    const ids = MOTION_TEMPLATES.map((t) => t.id);
    expect(ids).toContain("lany-prettiest");
    expect(ids).toContain("chrisye-untukku");

    for (const tpl of MOTION_TEMPLATES) {
      expect(tpl.durationSec).toBeGreaterThan(10);
      expect(tpl.bpm).toBeGreaterThan(60);
      expect(tpl.actsSummary.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("provides all 5 output aspect formats (9:16, 4:3, 3:4, 1:1, 16:9) with real MP4 assets", () => {
    const expectedFormats = ["9:16", "4:3", "3:4", "1:1", "16:9"] as const;
    expect(MOTION_FORMATS.map((f) => f.id).sort()).toEqual([...expectedFormats].sort());

    const publicDir = join(process.cwd(), "public");
    for (const tpl of MOTION_TEMPLATES) {
      for (const fmt of expectedFormats) {
        const rel = tpl.videos[fmt];
        expect(rel).toMatch(/^\/motion-samples\/.+\.mp4$/);
        const abs = join(publicDir, rel.replace(/^\//, ""));
        expect(existsSync(abs), `Missing rendered sample video: ${abs}`).toBe(true);
        expect(statSync(abs).size).toBeGreaterThan(50_000);
      }
    }
  });
});
