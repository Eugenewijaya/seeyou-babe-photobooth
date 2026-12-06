import { describe, expect, it } from "vitest";
import { applyLife4CutMonochrome, computeExposureGain } from "@/lib/photo-processor";

describe("Life4Cut Monochrome & LDR Auto-Exposure Matching", () => {
  it("boosts dark room frames toward daytime partner luminance without clipping", () => {
    const darkToBrightGain = computeExposureGain(65, 145);
    expect(darkToBrightGain).toBeGreaterThan(1.1);
    expect(darkToBrightGain).toBeLessThanOrEqual(1.34);

    const brightToDarkGain = computeExposureGain(190, 100);
    expect(brightToDarkGain).toBeLessThan(0.95);
    expect(brightToDarkGain).toBeGreaterThanOrEqual(0.78);
  });

  it("converts RGB pixels to pure balanced monochrome grayscale", () => {
    // 2x1 pixels: bright warm red & dark blue
    const rgba = new Uint8ClampedArray([
      220, 80, 60, 255,
      40, 50, 140, 255,
    ]);
    const avgLum = applyLife4CutMonochrome(rgba, 128);

    // Every pixel must have R === G === B and unchanged alpha
    expect(rgba[0]).toBe(rgba[1]);
    expect(rgba[1]).toBe(rgba[2]);
    expect(rgba[3]).toBe(255);

    expect(rgba[4]).toBe(rgba[5]);
    expect(rgba[5]).toBe(rgba[6]);
    expect(rgba[7]).toBe(255);

    expect(avgLum).toBeGreaterThan(40);
    expect(avgLum).toBeLessThan(220);
  });
});
