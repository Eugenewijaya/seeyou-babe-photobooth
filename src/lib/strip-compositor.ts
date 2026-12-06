import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import { drawEditorialFlightMap } from "@/lib/flight-map-renderer";
import { type GeoPoint, calculateHaversineKm, findCityByName, formatDistanceKm } from "@/lib/geo";

export interface StripComposeOptions {
  leftUrls: readonly string[];
  rightUrls: readonly string[];
  stripTheme: StripPaperTheme;
  cityA?: string;
  pointA?: GeoPoint;
  cityB?: string;
  pointB?: GeoPoint;
  distanceKm?: number;
  createdAt?: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load frame image: ${src}`));
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

/**
 * Renders the print-ready 1200 x 2620 px Classic Editorial 2x4 Photostrip Canvas.
 * Left & Right halves fuse with 0px center seam, stamped with distance km + @epidoey credit.
 */
export async function renderClassicStripCanvas(
  opts: StripComposeOptions,
): Promise<HTMLCanvasElement> {
  const theme = STRIP_THEMES[opts.stripTheme] ?? STRIP_THEMES["rosy-paper"];
  const width = 1200;
  const padX = 48;
  const padTop = 48;
  const rowGap = 32;
  const halfW = (width - padX * 2) / 2;
  const rowH = 540;
  const footerH = 176;
  const height = padTop + rowH * 4 + rowGap * 3 + footerH;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.fillStyle = theme.paperBg;
  ctx.fillRect(0, 0, width, height);

  const [leftImgs, rightImgs] = await Promise.all([
    Promise.all(opts.leftUrls.map(loadImage)),
    Promise.all(opts.rightUrls.map(loadImage)),
  ]);

  for (let row = 0; row < 4; row++) {
    const y = padTop + row * (rowH + rowGap);
    ctx.fillStyle = theme.slotBg;
    ctx.fillRect(padX, y, halfW * 2, rowH);

    drawCoverImage(ctx, leftImgs[row], padX, y, halfW, rowH);
    drawCoverImage(ctx, rightImgs[row], padX + halfW, y, halfW, rowH);
  }

  const distText = typeof opts.distanceKm === "number" ? ` · ${formatDistanceKm(opts.distanceKm)}` : "";
  const citiesLabel =
    opts.cityA && opts.cityB
      ? `${opts.cityA.toUpperCase()} ✈ ${opts.cityB.toUpperCase()}${distText}`
      : opts.cityA || opts.cityB
        ? (opts.cityA ?? opts.cityB ?? "").toUpperCase()
        : new Date(opts.createdAt ?? Date.now())
            .toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })
            .toUpperCase();

  const footerTopY = height - 102;
  ctx.fillStyle = theme.footerColor;
  ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(`${BRAND.wordmark} ★`, padX, footerTopY);

  ctx.textAlign = "right";
  ctx.fillText(citiesLabel, width - padX, footerTopY);

  ctx.globalAlpha = 0.78;
  ctx.font = '500 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.fillText(`IG ${BRAND.creditHandle}`, padX, height - 48);
  ctx.textAlign = "right";
  ctx.fillText("4 POSES · 1 SONG · 2 CITIES", width - padX, height - 48);
  ctx.globalAlpha = 1;

  return canvas;
}

/**
 * Renders an Instagram Story ready 1080 x 1920 px editorial card with embedded
 * Google-Maps-style route card + distance km + 2x4 strip + @epidoey credit.
 */
export async function renderInstagramStoryCanvas(
  opts: StripComposeOptions,
): Promise<HTMLCanvasElement> {
  const stripCanvas = await renderClassicStripCanvas(opts);
  const width = 1080;
  const height = 1920;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.fillStyle = "#F3E8E6";
  ctx.fillRect(0, 0, width, height);

  const fallbackA = findCityByName(opts.cityA ?? "") ?? { name: "Jakarta", lat: -6.21, lng: 106.85 };
  const fallbackB = findCityByName(opts.cityB ?? "") ?? { name: "Tokyo", lat: 35.68, lng: 139.69 };
  const cityA = opts.cityA?.trim() || fallbackA.name;
  const cityB = opts.cityB?.trim() || fallbackB.name;
  const pointA = opts.pointA ?? { lat: fallbackA.lat, lng: fallbackA.lng };
  const pointB = opts.pointB ?? { lat: fallbackB.lat, lng: fallbackB.lng };
  const km = opts.distanceKm ?? calculateHaversineKm(pointA, pointB);

  // Header
  ctx.fillStyle = "#171616";
  ctx.textAlign = "center";
  ctx.font = '900 44px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillText(`★  ${cityA.toUpperCase()}  ✈  ${cityB.toUpperCase()}  ·  ${formatDistanceKm(km)}`, width / 2, 108);

  // Compact Editorial Google Maps Route Strip above Collage
  drawEditorialFlightMap(ctx, {
    x: 96,
    y: 146,
    width: width - 192,
    height: 300,
    cityA,
    pointA,
    cityB,
    pointB,
    progress: 0.72,
    radius: 20,
    showHud: false,
  });

  // 2x4 Strip nicely scaled below map
  const targetStripH = 1280;
  const scale = targetStripH / stripCanvas.height;
  const targetStripW = stripCanvas.width * scale;
  const dx = (width - targetStripW) / 2;
  const dy = 486;

  ctx.save();
  ctx.shadowColor = "rgba(45, 28, 26, 0.22)";
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 20;
  ctx.drawImage(stripCanvas, dx, dy, targetStripW, targetStripH);
  ctx.restore();

  ctx.fillStyle = "#7A6E6C";
  ctx.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${BRAND.wordmark} · IG ${BRAND.creditHandle}`, width / 2, height - 76);

  return canvas;
}

export async function exportCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<"downloaded" | "shared"> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
  if (!blob) throw new Error("Failed to encode PNG");

  const isTouchMobile =
    typeof navigator !== "undefined" &&
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) &&
    typeof navigator.share === "function";

  if (isTouchMobile) {
    try {
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${BRAND.wordmark} strip`,
        });
        return "shared";
      }
    } catch {
      // Fall through to standard download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
