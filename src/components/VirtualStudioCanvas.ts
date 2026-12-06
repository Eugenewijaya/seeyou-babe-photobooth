/**
 * Editorial Sample Studio Renderer — replaces geometric cartoon placeholders
 * with real generated 35mm film couple portraits (/samples/pose-1..4-{left|right}.jpg)
 * when a user tries Sample Mode or tests without a physical webcam.
 */

const sampleImageCache = new Map<string, HTMLImageElement>();

function getSamplePortrait(side: "left" | "right", poseIndex: number): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;
  const idx = ((poseIndex % 4) + 4) % 4 + 1;
  const src = `/samples/pose-${idx}-${side}.jpg`;
  const existing = sampleImageCache.get(src);
  if (existing) return existing;

  const img = new Image();
  img.src = src;
  sampleImageCache.set(src, img);
  return img;
}

export function drawVirtualStudioFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  side: "left" | "right",
  poseIndex: number,
  timeMs: number,
): void {
  ctx.save();
  // Warm editorial studio backdrop
  ctx.fillStyle = "#EFECE6";
  ctx.fillRect(0, 0, width, height);

  const img = getSamplePortrait(side, poseIndex);
  if (img && img.complete && img.naturalWidth > 0) {
    // Very gentle calm film breathing zoom (1.0 -> 1.025)
    const breathe = 1 + Math.sin(timeMs / 2400) * 0.014;
    const sr = img.naturalWidth / img.naturalHeight;
    const dr = width / height;

    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;

    if (sr > dr) {
      sw = img.naturalHeight * dr;
      sx = side === "left" ? img.naturalWidth - sw : 0;
    } else {
      sh = img.naturalWidth / dr;
      sy = (img.naturalHeight - sh) * 0.25;
    }

    const dw = width * breathe;
    const dh = height * breathe;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;

    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  } else {
    // Soft luminous shimmer while sample portrait loads (<100ms)
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#F3EFE9");
    grad.addColorStop(0.5, "#E8E2D9");
    grad.addColorStop(1, "#F3EFE9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
