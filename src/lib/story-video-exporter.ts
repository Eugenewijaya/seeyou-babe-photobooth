import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import type { TrackManifest } from "@/config/tracks";
import { boothAudio } from "@/lib/audio-engine";
import { drawEditorialFlightMap } from "@/lib/flight-map-renderer";
import {
  type GeoPoint,
  calculateHaversineKm,
  estimateFlightDuration,
  findCityByName,
  formatDistanceKm,
} from "@/lib/geo";

export interface AnimatedStoryOptions {
  leftUrls: readonly string[];
  rightUrls: readonly string[];
  stripTheme: StripPaperTheme;
  track: TrackManifest;
  cityA?: string;
  pointA?: GeoPoint;
  cityB?: string;
  pointB?: GeoPoint;
  createdAt?: string;
}

export interface LoadedStoryAssets {
  leftImgs: HTMLImageElement[];
  rightImgs: HTMLImageElement[];
  cityA: string;
  pointA: GeoPoint;
  cityB: string;
  pointB: GeoPoint;
  distanceKm: number;
  stripTheme: StripPaperTheme;
  createdAt?: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const sr = img.naturalWidth / img.naturalHeight;
  const dr = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (sr > dr) {
    sw = img.naturalHeight * dr;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dr;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function easeOutQuint(t: number): number {
  return 1 - (1 - Math.max(0, Math.min(1, t))) ** 5;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.42;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export async function preloadStoryAssets(opts: AnimatedStoryOptions): Promise<LoadedStoryAssets> {
  const [leftImgs, rightImgs] = await Promise.all([
    Promise.all(opts.leftUrls.map(loadImage)),
    Promise.all(opts.rightUrls.map(loadImage)),
  ]);

  const fallbackA = findCityByName(opts.cityA ?? "") ?? { name: "Jakarta", lat: -6.21, lng: 106.85 };
  const fallbackB = findCityByName(opts.cityB ?? "") ?? { name: "Tokyo", lat: 35.68, lng: 139.69 };

  const cityA = opts.cityA?.trim() || fallbackA.name;
  const cityB = opts.cityB?.trim() || fallbackB.name;
  const pointA = opts.pointA ?? { lat: fallbackA.lat, lng: fallbackA.lng };
  const pointB = opts.pointB ?? { lat: fallbackB.lat, lng: fallbackB.lng };
  const distanceKm = calculateHaversineKm(pointA, pointB);

  return {
    leftImgs,
    rightImgs,
    cityA,
    pointA,
    cityB,
    pointB,
    distanceKm,
    stripTheme: opts.stripTheme,
    createdAt: opts.createdAt,
  };
}

export const STORY_VIDEO_DURATION_SEC = 10.0;

/**
 * Renders a single 9:16 frame (720x1280) of the moving IG Story video:
 * 0.0s–1.1s : Editorial title reveal
 * 1.1s–5.3s : Google-Maps-style flight animation + flying airplane + live km counter
 * 5.3s–10.0s: Compact distance route card + animated 2x4 monochrome collage reveal + @epidoey credit
 */
export function drawAnimatedStoryFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  assets: LoadedStoryAssets,
): void {
  const theme = STRIP_THEMES[assets.stripTheme] ?? STRIP_THEMES["rosy-paper"];

  // Warm Rosy-Cream Editorial Canvas (#F3E8E6)
  ctx.fillStyle = "#F3E8E6";
  ctx.fillRect(0, 0, w, h);

  // Subtle paper grain accent border frame
  ctx.strokeStyle = "rgba(23, 22, 22, 0.06)";
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Persistent editorial top wordmark (inside IG Story safe zone)
  ctx.save();
  ctx.fillStyle = "#7A6E6C";
  ctx.font = '500 19px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(BRAND.wordmark, w / 2, 74);
  ctx.restore();

  // ---- PHASE 1 & 2: FLIGHT MAP SCENE (0.0s -> 5.6s, fades neatly into collage) ----
  const mapSceneFadeOut = timeSec > 5.0 ? 1 - easeOutQuint(clamp01((timeSec - 5.0) / 0.75)) : 1;

  if (mapSceneFadeOut > 0.01) {
    ctx.save();
    ctx.globalAlpha = mapSceneFadeOut;

    const introEase = easeOutQuint(clamp01(timeSec / 0.95));
    const headY = 152 + (1 - introEase) * 24;

    ctx.fillStyle = "#171616";
    drawStar(ctx, w / 2, headY - 34, 15);

    ctx.font = '900 58px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("TWO CITIES, ONE FRAME", w / 2, headY);

    ctx.fillStyle = "#7A6E6C";
    ctx.font = '500 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      `${assets.cityA.toUpperCase()}  ✈  ${assets.cityB.toUpperCase()}`,
      w / 2,
      headY + 68,
    );

    // Animated Google-Maps-style Flight Card
    const mapEnter = easeOutQuint(clamp01((timeSec - 0.35) / 0.85));
    const flightProgress = clamp01((timeSec - 1.1) / 3.7);
    const mapX = 48;
    const mapW = w - 96;
    const mapH = 660;
    const mapY = 300 + (1 - mapEnter) * 44;

    ctx.save();
    ctx.globalAlpha = mapSceneFadeOut * mapEnter;
    drawEditorialFlightMap(ctx, {
      x: mapX,
      y: mapY,
      width: mapW,
      height: mapH,
      cityA: assets.cityA,
      pointA: assets.pointA,
      cityB: assets.cityB,
      pointB: assets.pointB,
      progress: flightProgress,
      radius: 22,
      showHud: true,
    });
    ctx.restore();

    // Subtitle below map
    ctx.fillStyle = "#473F3E";
    ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(
      `${formatDistanceKm(assets.distanceKm)} apart · ${estimateFlightDuration(assets.distanceKm)}`,
      w / 2,
      1018,
    );

    ctx.restore();
  }

  // ---- PHASE 3: COLLAGE PHOTOSTRIP REVEAL (5.1s -> 10.0s) ----
  if (timeSec >= 5.0) {
    const tCollage = clamp01((timeSec - 5.0) / 1.15);
    const enter = easeOutQuint(tCollage);

    ctx.save();
    ctx.globalAlpha = enter;

    // Compact Editorial Distance Header Pill above the 2x4 Strip
    const pillW = w - 130;
    const pillH = 66;
    const pillX = (w - pillW) / 2;
    const pillY = 108 + (1 - enter) * 18;

    ctx.fillStyle = "#FAF8F7";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 33);
    ctx.fill();
    ctx.strokeStyle = "rgba(23, 22, 22, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#171616";
    ctx.font = '800 26px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `★  ${assets.cityA.toUpperCase()}  ✈  ${assets.cityB.toUpperCase()}  ·  ${formatDistanceKm(assets.distanceKm)}`,
      w / 2,
      pillY + pillH / 2 + 1,
    );

    // 2x4 Editorial Monochrome Photostrip Collage Sliding Up Smoothly
    const stripW = 474;
    const padX = 20;
    const padTop = 20;
    const rowGap = 14;
    const halfW = (stripW - padX * 2) / 2;
    const rowH = 206;
    const footerH = 64;
    const stripH = padTop + rowH * 4 + rowGap * 3 + footerH;
    const stripX = (w - stripW) / 2;
    const stripY = 198 + (1 - enter) * 120;

    ctx.save();
    ctx.shadowColor = "rgba(45, 28, 26, 0.22)";
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = theme.paperBg;
    ctx.fillRect(stripX, stripY, stripW, stripH);
    ctx.restore();

    // Draw 4 staggered couple rows across the 0px seamless center seam
    for (let row = 0; row < 4; row++) {
      const rowReveal = easeOutQuint(clamp01((timeSec - (5.35 + row * 0.24)) / 0.55));
      const ry = stripY + padTop + row * (rowH + rowGap);

      ctx.fillStyle = theme.slotBg;
      ctx.fillRect(stripX + padX, ry, halfW * 2, rowH);

      if (rowReveal > 0.02) {
        ctx.save();
        ctx.globalAlpha = enter * rowReveal;
        drawCover(ctx, assets.leftImgs[row], stripX + padX, ry, halfW, rowH);
        drawCover(ctx, assets.rightImgs[row], stripX + padX + halfW, ry, halfW, rowH);
        ctx.restore();
      }
    }

    // Paper strip minimalist footer
    const footY = stripY + stripH - 30;
    ctx.fillStyle = theme.footerColor;
    ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`${BRAND.wordmark} ★`, stripX + padX, footY);
    ctx.textAlign = "right";
    ctx.fillText(`IG ${BRAND.creditHandle}`, stripX + stripW - padX, footY);

    ctx.restore();
  }

  // Persistent subtle bottom brand credit (IG Story safe area)
  ctx.save();
  ctx.fillStyle = "#7A6E6C";
  ctx.font = '500 16px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${BRAND.wordmark} · IG ${BRAND.creditHandle}`, w / 2, h - 48);
  ctx.restore();
}

export function pickSupportedVideoMime(): { mimeType: string; extension: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", extension: "webm" };
  }
  const candidates: Array<{ mimeType: string; extension: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", extension: "webm" };
}

/**
 * Generates & downloads the 10-second animated 9:16 IG Story video directly on the client device
 * (ZERO bytes uploaded to server storage!).
 */
export async function exportAnimatedStoryVideo(
  opts: AnimatedStoryOptions,
  filenamePrefix: string,
  onProgress?: (pct: number) => void,
): Promise<{ filename: string; extension: "mp4" | "webm" }> {
  const assets = await preloadStoryAssets(opts);
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    throw new Error("Video recording is not supported in this browser. Try Chrome or Safari 16+.");
  }

  const videoStream = canvas.captureStream(30);
  const soundtrack = boothAudio.startExportSoundtrack(opts.track, STORY_VIDEO_DURATION_SEC);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (soundtrack) {
    tracks.push(...soundtrack.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(tracks);

  const { mimeType, extension } = pickSupportedVideoMime();
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType ? { mimeType, videoBitsPerSecond: 4_500_000 } : { videoBitsPerSecond: 4_500_000 },
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || `video/${extension}` }));
    };
    recorder.onerror = () => reject(new Error("Video encoding interrupted"));
  });

  recorder.start(250);
  const startMs = performance.now();
  const durationMs = STORY_VIDEO_DURATION_SEC * 1000;

  await new Promise<void>((resolve) => {
    const renderTick = (now: number) => {
      const elapsedMs = now - startMs;
      const tSec = Math.min(STORY_VIDEO_DURATION_SEC, elapsedMs / 1000);
      drawAnimatedStoryFrame(ctx, canvas.width, canvas.height, tSec, assets);
      onProgress?.(Math.min(99, Math.round((elapsedMs / durationMs) * 100)));

      if (elapsedMs < durationMs) {
        requestAnimationFrame(renderTick);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(renderTick);
  });

  recorder.stop();
  soundtrack?.stop();
  videoStream.getTracks().forEach((t) => t.stop());

  const blob = await recordingFinished;
  onProgress?.(100);

  const filename = `${filenamePrefix}.${extension}`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6000);

  return { filename, extension };
}
