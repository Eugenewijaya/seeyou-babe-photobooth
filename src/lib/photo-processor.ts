/**
 * Client-side mirrored webcam capture + Korean Life4Cut B&W conversion +
 * LDR Auto-Exposure Luminance Matching (balances day/night timezone lighting across partners).
 */

export const CAPTURE_WIDTH = 560;
export const CAPTURE_HEIGHT = 520; // Matches ~1.077 half-cell ratio so 2 halves = ~2.15 wide landscape row

export interface CapturedHalfFrame {
  dataUrl: string;
  avgLuminance: number;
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

  // Pass 1: Measure source Rec.709 average luminance
  let lumSum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    lumSum += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
  }
  const sourceAvg = lumSum / pixelCount;
  const gain = computeExposureGain(sourceAvg, targetLuminance);

  // Pass 2: Apply monochrome + calibrated film contrast curve
  let finalSum = 0;
  const contrast = 1.14;
  for (let i = 0; i < rgba.length; i += 4) {
    const baseLum = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) * gain;
    // Gentle S-curve centered at mid-gray (128)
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
 * Captures a single mirrored half-frame from a live <video> or <canvas> source,
 * strips all EXIF/GPS by rendering fresh through Canvas, applies Life4Cut B&W,
 * and encodes as compact WebP (fallback JPEG).
 */
export function captureHalfFrameFromSource(
  source: HTMLVideoElement | HTMLCanvasElement,
  options?: { mirror?: boolean; targetLuminance?: number },
): CapturedHalfFrame {
  const mirror = options?.mirror ?? true;
  const canvas = document.createElement("canvas");
  canvas.width = CAPTURE_WIDTH;
  canvas.height = CAPTURE_HEIGHT;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.height;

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
  const avgLuminance = applyLife4CutMonochrome(imageData.data, options?.targetLuminance);
  ctx.putImageData(imageData, 0, 0);

  // Prefer WebP (~80–130 KB); fall back cleanly to JPEG on older Safari builds
  let dataUrl = canvas.toDataURL("image/webp", 0.86);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.86);
  }

  return { dataUrl, avgLuminance };
}
