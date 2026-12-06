import { BRAND, STRIP_THEMES, type StripPaperTheme, type StripStampId } from "@/config/brand";
import { drawEditorialFlightMap } from "@/lib/flight-map-renderer";
import { type GeoPoint, calculateHaversineKm, findCityByName, formatDistanceKm } from "@/lib/geo";
import { preloadRealMapTiles } from "@/lib/real-map-tiles";

export interface StripComposeOptions {
  leftUrls: readonly string[];
  rightUrls: readonly string[];
  stripTheme: StripPaperTheme;
  stampId?: StripStampId;
  coupleNames?: string;
  loveNote?: string;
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
  const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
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

function drawThematicPaperBackdrop(
  ctx: CanvasRenderingContext2D,
  themeId: StripPaperTheme,
  width: number,
  height: number,
  padX: number,
): void {
  const theme = STRIP_THEMES[themeId] ?? STRIP_THEMES["rosy-paper"];
  ctx.fillStyle = theme.paperBg;
  ctx.fillRect(0, 0, width, height);

  if (themeId === "picnic-check") {
    ctx.save();
    ctx.fillStyle = "rgba(232, 93, 38, 0.09)";
    const cell = 28;
    for (let y = 0; y < height; y += cell * 2) {
      ctx.fillRect(0, y, width, cell);
    }
    for (let x = 0; x < width; x += cell * 2) {
      ctx.fillRect(x, 0, cell, height);
    }
    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(padX - 16, 32, width - (padX - 16) * 2, height - 64);
    ctx.restore();
  } else if (themeId === "film-35mm") {
    ctx.save();
    ctx.fillStyle = "#FAF6F0";
    for (let y = 52; y < height - 160; y += 92) {
      ctx.beginPath();
      ctx.roundRect(14, y, 22, 34, 6);
      ctx.roundRect(width - 36, y, 22, 34, 6);
      ctx.fill();
    }
    ctx.fillStyle = "#E89B48";
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText("KODAK 400 · SEEYOU BABE", width / 2, 28);
    ctx.restore();
  } else if (themeId === "boarding-pass") {
    ctx.save();
    ctx.fillStyle = "#1D3C34";
    ctx.fillRect(0, 0, width, 18);
    // Dashed tear line above footer
    ctx.strokeStyle = "rgba(29, 60, 52, 0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(padX, height - 196);
    ctx.lineTo(width - padX, height - 196);
    ctx.stroke();
    ctx.setLineDash([]);
    // Side ticket notches
    ctx.fillStyle = "#FAF6F0";
    ctx.beginPath();
    ctx.arc(0, height - 196, 20, -Math.PI / 2, Math.PI / 2);
    ctx.arc(width, height - 196, 20, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.fill();
    ctx.restore();
  } else if (themeId === "sage-journal") {
    ctx.save();
    ctx.strokeStyle = "rgba(29, 60, 52, 0.22)";
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, width - 40, height - 40);
    ctx.restore();
  }
}

function drawJournalStamp(
  ctx: CanvasRenderingContext2D,
  stampId: StripStampId,
  width: number,
  height: number,
  dateStr: string,
  accentColor: string,
): void {
  if (!stampId || stampId === "none") return;

  ctx.save();
  ctx.translate(width - 138, height - 154);
  ctx.rotate(-0.14);

  if (stampId === "postmark") {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = accentColor;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("AIRMAIL", 0, -14);
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(dateStr, 0, 4);
    ctx.fillText("SEEYOU BABE", 0, 20);
  } else if (stampId === "miss-you") {
    ctx.fillStyle = "#E85D26";
    ctx.font = '700 34px "Caveat", cursive';
    ctx.textAlign = "center";
    ctx.fillText("see you soon ♡", 0, 0);
  } else if (stampId === "two-cities") {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-78, -22, 156, 44);
    ctx.fillStyle = accentColor;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TWO CITIES", 0, -6);
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText("ONE STORY", 0, 10);
  }

  ctx.restore();
}

/**
 * Renders the print-ready 1200 x 2680 px Editorial 2x4 Photostrip Canvas
 * supporting all 6 thematic journal frames, couple names, short note, and stamps.
 */
export async function renderClassicStripCanvas(
  opts: StripComposeOptions,
): Promise<HTMLCanvasElement> {
  const theme = STRIP_THEMES[opts.stripTheme] ?? STRIP_THEMES["rosy-paper"];
  const width = 1200;
  const padX = opts.stripTheme === "film-35mm" ? 64 : 52;
  const padTop = opts.stripTheme === "film-35mm" ? 56 : 52;
  const rowGap = 30;
  const halfW = (width - padX * 2) / 2;
  const rowH = 540;
  const footerH = 224;
  const height = padTop + rowH * 4 + rowGap * 3 + footerH;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  drawThematicPaperBackdrop(ctx, opts.stripTheme, width, height, padX);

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

  const dateStr = new Date(opts.createdAt ?? Date.now())
    .toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })
    .toUpperCase();

  const distText = typeof opts.distanceKm === "number" ? ` · ${formatDistanceKm(opts.distanceKm)}` : "";
  const citiesLabel =
    opts.cityA && opts.cityB
      ? `${opts.cityA.toUpperCase()} — ${opts.cityB.toUpperCase()}${distText}`
      : opts.cityA || opts.cityB
        ? (opts.cityA ?? opts.cityB ?? "").toUpperCase()
        : dateStr;

  const cleanNames = opts.coupleNames?.trim();
  const cleanNote = opts.loveNote?.trim();

  ctx.fillStyle = theme.footerColor;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  if (cleanNames) {
    ctx.font = '700 42px "Caveat", cursive';
    ctx.fillText(cleanNames, padX, height - 150);
  } else {
    ctx.font = '700 28px "Fraunces", Georgia, serif';
    ctx.fillText(BRAND.wordmark, padX, height - 146);
  }

  if (cleanNote) {
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.font = '600 28px "Caveat", cursive';
    ctx.fillText(cleanNote, padX, height - 102);
    ctx.restore();
  }

  ctx.font = '600 21px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.fillText(citiesLabel, padX, height - 52);

  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.textAlign = "right";
  ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${BRAND.wordmark} · IG ${BRAND.creditHandle}`, width - padX, height - 52);
  ctx.restore();

  drawJournalStamp(
    ctx,
    opts.stampId ?? "postmark",
    width,
    height,
    dateStr,
    theme.accentColor,
  );

  return canvas;
}

/**
 * Renders an Instagram Story ready 1080 x 1920 px editorial travel-journal recap card
 * with real Esri map tiles + couple pins + 2x4 thematic strip.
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

  // Warm book-paper cream backdrop
  ctx.fillStyle = "#FAF6F0";
  ctx.fillRect(0, 0, width, height);

  // Subtle forest pine editorial top strip
  ctx.fillStyle = "#1D3C34";
  ctx.fillRect(0, 0, width, 12);

  ctx.fillStyle = "#1A1918";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 58px "Fraunces", Georgia, serif';
  ctx.fillText(opts.coupleNames?.trim() || "Two cities, one story.", width / 2, 108);

  const fallbackA = findCityByName(opts.cityA ?? "") ?? { name: "Jakarta", lat: -6.21, lng: 106.85 };
  const fallbackB = findCityByName(opts.cityB ?? "") ?? { name: "Tokyo", lat: 35.68, lng: 139.69 };
  const pA = opts.pointA ?? { lat: fallbackA.lat, lng: fallbackA.lng };
  const pB = opts.pointB ?? { lat: fallbackB.lat, lng: fallbackB.lng };
  const distKm = typeof opts.distanceKm === "number" ? opts.distanceKm : calculateHaversineKm(pA, pB);

  ctx.fillStyle = "#E85D26";
  ctx.font = '600 32px "Caveat", cursive';
  ctx.fillText(
    `${opts.cityA?.trim() || fallbackA.name} to ${opts.cityB?.trim() || fallbackB.name} · ${formatDistanceKm(distKm)}`,
    width / 2,
    162,
  );

  // Real Esri Map Banner
  const mapW = 920;
  const mapH = 380;
  const tileSet = await preloadRealMapTiles(pA, pB, mapW, mapH).catch(() => null);
  const [avatarA, avatarB] = await Promise.all([
    opts.leftUrls[0] ? loadImage(opts.leftUrls[0]).catch(() => null) : Promise.resolve(null),
    opts.rightUrls[0] ? loadImage(opts.rightUrls[0]).catch(() => null) : Promise.resolve(null),
  ]);

  drawEditorialFlightMap(ctx, {
    x: 80,
    y: 204,
    width: mapW,
    height: mapH,
    cityA: opts.cityA?.trim() || fallbackA.name,
    pointA: pA,
    cityB: opts.cityB?.trim() || fallbackB.name,
    pointB: pB,
    distanceKm: distKm,
    progress: 1,
    compact: true,
    tileSet,
    avatarA,
    avatarB,
  });

  // Enlarged 2x4 strip centered beneath the real map
  const targetStripH = 1190;
  const scale = targetStripH / stripCanvas.height;
  const targetStripW = stripCanvas.width * scale;
  const stripX = (width - targetStripW) / 2;
  const stripY = 626;

  ctx.save();
  ctx.shadowColor = "rgba(29, 60, 52, 0.14)";
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  ctx.drawImage(stripCanvas, stripX, stripY, targetStripW, targetStripH);
  ctx.restore();

  ctx.fillStyle = "#6B655D";
  ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.fillText(`${BRAND.appName}  ·  IG ${BRAND.creditHandle}`, width / 2, height - 48);

  return canvas;
}

export async function exportCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string,
  preferNativeShare = false,
): Promise<"shared" | "downloaded"> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal membuat file PNG"))),
      "image/png",
      1,
    );
  });

  if (
    preferNativeShare &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof File !== "undefined"
  ) {
    try {
      const file = new File([blob], filename, { type: "image/png" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${BRAND.appName}`,
        });
        return "shared";
      }
    } catch {
      // User dismissed share sheet or unsupported — fall back to clean download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "downloaded";
}
