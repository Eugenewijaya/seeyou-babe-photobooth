import type { CameraFilterId } from "@/config/filters";

/**
 * Client-side mirrored webcam & gallery photo capture + 6 diverse aesthetic filters +
 * LDR Auto-Exposure Luminance Matching (balances day/night timezone lighting across partners).
 */

export const CAPTURE_WIDTH = 560;
export const CAPTURE_HEIGHT = 520; // Matches ~1.077 half-cell ratio so 2 halves = ~2.15 wide landscape row

export interface CapturedHalfFrame {
  dataUrl: string;
  avgLuminance: number;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Computes exposure gain multiplier to gently harmonize Partner B's brightness
 * toward Partner A's average luminance without clipping highlights or crushing shadows.
 */
export function computeExposureGain(sourceAvgLum: number, targetAvgLum?: number): number {
  const goal = typeof targetAvgLum === "number" ? targetAvgLum : 128;
  const clampedSource = Math.max(36, Math.min(220, sourceAvgLum));
  const clampedGoal = Math.max(78, Math.min(176, goal));
  const rawGain = clampedGoal / clampedSource;
  // Keep correction natural & subtle (never artificial HDR look)
  return Math.max(0.78, Math.min(1.34, 1 + (rawGain - 1) * 0.65));
}

/**
 * Applies Rec.709 grayscale + gentle Life4Cut S-curve contrast + optional exposure balance
 * directly onto an RGBA pixel buffer (mutates in place, returns final average luminance).
 */
export function applyLife4CutMonochrome(
  rgba: Uint8ClampedArray,
  targetLuminance?: number,
): number {
  const pixelCount = rgba.length / 4;
  if (pixelCount === 0) return 128;

  let lumSum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    lumSum += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
  }
  const sourceAvg = lumSum / pixelCount;
  const gain = computeExposureGain(sourceAvg, targetLuminance);

  let finalSum = 0;
  const contrast = 1.14;
  for (let i = 0; i < rgba.length; i += 4) {
    const baseLum = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) * gain;
    const contrasted = (baseLum - 128) * contrast + 129;
    const clamped = contrasted < 8 ? 8 : contrasted > 250 ? 250 : Math.round(contrasted);

    rgba[i] = clamped;
    rgba[i + 1] = clamped;
    rgba[i + 2] = clamped;
    finalSum += clamped;
  }

  return Math.round(finalSum / pixelCount);
}

/**
 * Applies any of the 6 photobooth camera filters directly onto an RGBA buffer
 * with LDR auto-exposure harmonization, returning final average luminance.
 */
export function applyCameraFilter(
  rgba: Uint8ClampedArray,
  filterId: CameraFilterId = "life4cut-bw",
  targetLuminance?: number,
): number {
  if (filterId === "life4cut-bw") {
    return applyLife4CutMonochrome(rgba, targetLuminance);
  }

  const pixelCount = rgba.length / 4;
  if (pixelCount === 0) return 128;

  let lumSum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    lumSum += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
  }
  const sourceAvg = lumSum / pixelCount;
  const gain = computeExposureGain(sourceAvg, targetLuminance);

  let finalSum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    let r = rgba[i] * gain;
    let g = rgba[i + 1] * gain;
    let b = rgba[i + 2] * gain;

    if (filterId === "kodak-warm") {
      // Warm analog Kodak Gold film: lifted warm shadows + rich amber highlights
      r = (r - 128) * 1.08 + 136;
      g = (g - 128) * 1.06 + 130;
      b = (b - 128) * 1.03 + 116;
      // Subtle film fade lift in shadows
      r = r * 0.96 + 10;
      g = g * 0.96 + 7;
      b = b * 0.95 + 4;
    } else if (filterId === "peach-glow") {
      // Dreamy Korean soft-skin peach glow
      r = (r - 128) * 1.03 + 141;
      g = (g - 128) * 1.02 + 132;
      b = (b - 128) * 1.0 + 123;
    } else if (filterId === "rosy-dream") {
      // Romantic rosy-pink blush aesthetic
      r = (r - 128) * 1.05 + 139;
      g = (g - 128) * 1.02 + 125;
      b = (b - 128) * 1.04 + 134;
    } else if (filterId === "y2k-cool") {
      // Crisp 2000s Tokyo cybersoft cool-blue tint
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = (r * 0.86 + lum * 0.14 - 128) * 1.11 + 124;
      g = (g * 0.9 + lum * 0.1 - 128) * 1.1 + 130;
      b = (b * 0.94 + lum * 0.06 - 128) * 1.12 + 141;
    } else {
      // natural-hd: clean balanced crisp color
      r = (r - 128) * 1.04 + 129;
      g = (g - 128) * 1.04 + 129;
      b = (b - 128) * 1.04 + 129;
    }

    const cr = clampByte(r);
    const cg = clampByte(g);
    const cb = clampByte(b);
    rgba[i] = cr;
    rgba[i + 1] = cg;
    rgba[i + 2] = cb;
    finalSum += 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
  }

  return Math.round(finalSum / pixelCount);
}

/**
 * Samples a tiny 16x16 grid of a <video> element to detect blank/pitch-black camera feeds.
 * Returns average brightness (0..255), or -1 if video has no decoded frames yet.
 */
export function sampleVideoBrightness(video: HTMLVideoElement): number {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    return -1;
  }
  const probe = document.createElement("canvas");
  probe.width = 16;
  probe.height = 16;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  if (!ctx) return -1;
  try {
    ctx.drawImage(video, 0, 0, 16, 16);
    const { data } = ctx.getImageData(0, 0, 16, 16);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    return sum / (data.length / 4);
  } catch {
    return -1;
  }
}

/**
 * Captures a single mirrored half-frame from a live <video>, <canvas>, or gallery <img>,
 * strips all EXIF/GPS by rendering fresh through Canvas, applies the chosen camera filter,
 * and encodes as compact WebP (fallback JPEG).
 */
export function captureHalfFrameFromSource(
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  options?: { mirror?: boolean; targetLuminance?: number; filterId?: CameraFilterId },
): CapturedHalfFrame {
  const mirror = options?.mirror ?? true;
  const filterId = options?.filterId ?? "life4cut-bw";
  const canvas = document.createElement("canvas");
  canvas.width = CAPTURE_WIDTH;
  canvas.height = CAPTURE_HEIGHT;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  const srcW =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth || source.width
        : source.width;
  const srcH =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight || source.height
        : source.height;

  if (!srcW || !srcH) {
    throw new Error("Video stream has not produced frames yet");
  }

  // Center-crop equivalent to object-fit: cover
  const targetRatio = CAPTURE_WIDTH / CAPTURE_HEIGHT;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.save();
  if (mirror) {
    ctx.translate(CAPTURE_WIDTH, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, CAPTURE_WIDTH, CAPTURE_HEIGHT);
  const avgLuminance = applyCameraFilter(imageData.data, filterId, options?.targetLuminance);
  ctx.putImageData(imageData, 0, 0);

  let dataUrl = canvas.toDataURL("image/webp", 0.86);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.86);
  }

  return { dataUrl, avgLuminance };
}
