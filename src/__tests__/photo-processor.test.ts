import { describe, expect, it } from "vitest";
import { CAMERA_FILTERS } from "@/config/filters";
import {
  applyCameraFilter,
  applyLife4CutMonochrome,
  computeExposureGain,
} from "@/lib/photo-processor";

describe("Life4Cut Monochrome & Multi-Filter Camera Engine", () => {
  it("boosts dark room frames toward daytime partner luminance without clipping", () => {
    const darkToBrightGain = computeExposureGain(65, 145);
    expect(darkToBrightGain).toBeGreaterThan(1.1);
    expect(darkToBrightGain).toBeLessThanOrEqual(1.34);

    const brightToDarkGain = computeExposureGain(190, 100);
    expect(brightToDarkGain).toBeLessThan(0.95);
    expect(brightToDarkGain).toBeGreaterThanOrEqual(0.78);
  });

  it("converts RGB pixels to pure balanced monochrome grayscale", () => {
    const rgba = new Uint8ClampedArray([220, 80, 60, 255, 40, 50, 140, 255]);
    const avgLum = applyLife4CutMonochrome(rgba, 128);

    expect(rgba[0]).toBe(rgba[1]);
    expect(rgba[1]).toBe(rgba[2]);
    expect(rgba[3]).toBe(255);

    expect(rgba[4]).toBe(rgba[5]);
    expect(rgba[5]).toBe(rgba[6]);
    expect(rgba[7]).toBe(255);

    expect(avgLum).toBeGreaterThan(40);
    expect(avgLum).toBeLessThan(220);
  });

  it("applies all 6 camera filter presets cleanly with valid luminance and preserved alpha", () => {
    expect(CAMERA_FILTERS.length).toBe(6);

    const warmBuf = new Uint8ClampedArray([130, 130, 130, 255]);
    const warmLum = applyCameraFilter(warmBuf, "kodak-warm", 128);
    expect(warmBuf[0]).toBeGreaterThan(warmBuf[2]); // warm amber lift
    expect(warmBuf[3]).toBe(255);
    expect(warmLum).toBeGreaterThan(80);

    const coolBuf = new Uint8ClampedArray([130, 130, 130, 255]);
    applyCameraFilter(coolBuf, "y2k-cool", 128);
    expect(coolBuf[2]).toBeGreaterThan(coolBuf[0]); // cool blue tint

    for (const preset of CAMERA_FILTERS) {
      const sample = new Uint8ClampedArray([180, 120, 110, 255, 90, 140, 160, 255]);
      const lum = applyCameraFilter(sample, preset.id, 130);
      expect(lum).toBeGreaterThan(30);
      expect(lum).toBeLessThan(240);
      expect(sample[3]).toBe(255);
      expect(sample[7]).toBe(255);
    }
  });
});
