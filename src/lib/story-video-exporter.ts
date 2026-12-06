import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import type { TrackManifest } from "@/config/tracks";
import { boothAudio } from "@/lib/audio-engine";
import { drawEditorialFlightMap } from "@/lib/flight-map-renderer";
import {
  type GeoPoint,
  type TravelVehicle,
  calculateHaversineKm,
  estimateTravelDuration,
  findCityByName,
  formatDistanceKm,
  getVehicleSymbol,
  recommendVehicleForDistance,
} from "@/lib/geo";
import { drawKineticLyricMotionGraph } from "@/lib/kinetic-lyrics";

export type StoryVideoFormat = "9:16" | "4:3" | "3:4";

export const VIDEO_FORMAT_SPECS: Record<
  StoryVideoFormat,
  { id: StoryVideoFormat; label: string; shortLabel: string; width: number; height: number }
> = {
  "9:16": { id: "9:16", label: "IG Story / Reels (9:16)", shortLabel: "9:16 Story", width: 720, height: 1280 },
  "4:3": { id: "4:3", label: "Landscape Card (4:3)", shortLabel: "4:3 Landscape", width: 1200, height: 900 },
  "3:4": { id: "3:4", label: "IG Feed Classic (3:4)", shortLabel: "3:4 Feed", width: 900, height: 1200 },
};

export interface AnimatedStoryOptions {
  leftUrls: readonly string[];
  rightUrls: readonly string[];
  stripTheme: StripPaperTheme;
  track: TrackManifest;
  format: StoryVideoFormat;
  vehicle?: TravelVehicle;
  customAudioFile?: File | null;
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
  vehicle: TravelVehicle;
  track: TrackManifest;
  format: StoryVideoFormat;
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
  const vehicle = opts.vehicle ?? recommendVehicleForDistance(distanceKm);

  return {
    leftImgs,
    rightImgs,
    cityA,
    pointA,
    cityB,
    pointB,
    distanceKm,
    vehicle,
    track: opts.track,
    format: opts.format,
    stripTheme: opts.stripTheme,
    createdAt: opts.createdAt,
  };
}

export const STORY_VIDEO_DURATION_SEC = 10.0;

function drawCollageStripOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stripW: number,
  assets: LoadedStoryAssets,
  revealStartSec: number,
  timeSec: number,
  alpha = 1,
): number {
  const theme = STRIP_THEMES[assets.stripTheme] ?? STRIP_THEMES["rosy-paper"];
  const padX = Math.round(stripW * 0.042);
  const padTop = padX;
  const rowGap = Math.round(stripW * 0.028);
  const halfW = (stripW - padX * 2) / 2;
  const rowH = Math.round(halfW * 0.92);
  const footerH = Math.round(stripW * 0.13);
  const stripH = padTop + rowH * 4 + rowGap * 3 + footerH;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "rgba(45, 28, 26, 0.22)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = theme.paperBg;
  ctx.fillRect(x, y, stripW, stripH);
  ctx.restore();

  for (let row = 0; row < 4; row++) {
    const rowReveal = easeOutQuint(clamp01((timeSec - (revealStartSec + row * 0.22)) / 0.55));
    const ry = y + padTop + row * (rowH + rowGap);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.slotBg;
    ctx.fillRect(x + padX, ry, halfW * 2, rowH);
    ctx.restore();

    if (rowReveal > 0.02) {
      ctx.save();
      ctx.globalAlpha = alpha * rowReveal;
      drawCover(ctx, assets.leftImgs[row], x + padX, ry, halfW, rowH);
      drawCover(ctx, assets.rightImgs[row], x + padX + halfW, ry, halfW, rowH);
      ctx.restore();
    }
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  const footY = y + stripH - footerH * 0.45;
  ctx.fillStyle = theme.footerColor;
  ctx.font = `500 ${Math.max(11, Math.round(stripW * 0.028))}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(`${BRAND.shortMark} ★`, x + padX, footY);
  ctx.textAlign = "right";
  ctx.fillText(`IG ${BRAND.creditHandle}`, x + stripW - padX, footY);
  ctx.restore();

  return stripH;
}

/**
 * Renders a single frame across ALL 3 supported formats (9:16 IG Story, 4:3 Landscape, 3:4 Feed)
 * with cute vehicle map animation + song-specific kinetic lyric motion graphics + 2x4 collage!
 */
export function drawAnimatedStoryFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  assets: LoadedStoryAssets,
): void {
  const sym = getVehicleSymbol(assets.vehicle);
  const cueIdx = Math.min(3, Math.floor((timeSec / STORY_VIDEO_DURATION_SEC) * 4));
  const cueDur = STORY_VIDEO_DURATION_SEC / 4;
  const localCueP = clamp01((timeSec - cueIdx * cueDur) / cueDur);
  const currentLyric = assets.track.storyMotionLines[cueIdx];

  // Warm Sketchbook Cream Canvas (#FBF6EE) matching the Milo-Doodle x Google Maps theme
  ctx.fillStyle = "#FBF6EE";
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative pastel blobs in corners for playful non-stiff warmth
  ctx.save();
  ctx.fillStyle = "rgba(255, 216, 107, 0.24)";
  ctx.beginPath();
  ctx.arc(w - 40, 60, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 107, 123, 0.14)";
  ctx.beginPath();
  ctx.arc(36, h - 70, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(30, 36, 48, 0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // ================= LANDSCAPE 4:3 EDITORIAL POSTCARD LAYOUT (1200x900) =================
  if (assets.format === "4:3") {
    // Top editorial header bar
    ctx.fillStyle = "#7A6E6C";
    ctx.font = '500 16px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${BRAND.wordmark} ★`, 44, 50);
    ctx.textAlign = "right";
    ctx.fillText(`♪ ${assets.track.title.toUpperCase()} · IG ${BRAND.creditHandle}`, w - 44, 50);

    // Left Column (x=44..720): Headline + Animated Cute Map + Kinetic Lyric Motion Graph!
    const leftX = 44;
    const leftW = 684;
    const introEase = easeOutQuint(clamp01(timeSec / 0.85));

    ctx.save();
    ctx.fillStyle = "#171616";
    drawStar(ctx, leftX + 14, 108, 12);
    ctx.font = '900 50px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("TWO CITIES, ONE FRAME", leftX + 36, 111 + (1 - introEase) * 14);

    ctx.fillStyle = "#7A6E6C";
    ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      `${assets.cityA.toUpperCase()}  ${sym}  ${assets.cityB.toUpperCase()}  ·  ${formatDistanceKm(assets.distanceKm)}  ·  ${estimateTravelDuration(assets.distanceKm, assets.vehicle).toUpperCase()}`,
      leftX,
      154,
    );
    ctx.restore();

    const mapProgress = clamp01((timeSec - 0.5) / 6.2);
    drawEditorialFlightMap(ctx, {
      x: leftX,
      y: 180,
      width: leftW,
      height: 492,
      cityA: assets.cityA,
      pointA: assets.pointA,
      cityB: assets.cityB,
      pointB: assets.pointB,
      progress: mapProgress,
      vehicle: assets.vehicle,
      radius: 20,
      showHud: true,
    });

    // Kinetic Lyric Motion Graph Stage below Map (Landscape Left Column)
    drawKineticLyricMotionGraph(ctx, {
      x: leftX,
      y: 748,
      width: leftW,
      line: currentLyric,
      localProgress: localCueP,
      style: assets.track.motionStyle,
      accentHex: assets.track.accentHex,
      fontSize: 34,
      timeSec,
    });

    // Right Column: Enlarged 2x4 Monochrome Photostrip Collage sliding up smoothly
    const stripEnter = easeOutQuint(clamp01((timeSec - 0.8) / 1.1));
    const stripW = 368;
    const stripX = w - stripW - 50;
    const stripY = 92 + (1 - stripEnter) * 70;
    drawCollageStripOnCanvas(ctx, stripX, stripY, stripW, assets, 1.3, timeSec, stripEnter);

    // Subtle footer line
    ctx.fillStyle = "#7A6E6C";
    ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.fillText(`${BRAND.wordmark} · IG ${BRAND.creditHandle}`, 44, h - 36);
    return;
  }

  // ================= PORTRAIT 9:16 (IG STORY) & 3:4 (FEED) LAYOUT =================
  const isFeed34 = assets.format === "3:4";

  ctx.save();
  ctx.fillStyle = "#7A6E6C";
  ctx.font = `500 ${isFeed34 ? 17 : 18}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${BRAND.wordmark} · ♪ ${assets.track.title}`, w / 2, isFeed34 ? 54 : 68);
  ctx.restore();

  // ---- PHASE 1 & 2: CUTE VEHICLE MAP SCENE (0.0s -> 5.6s) ----
  const mapSceneFadeOut = timeSec > 5.0 ? 1 - easeOutQuint(clamp01((timeSec - 5.0) / 0.72)) : 1;

  if (mapSceneFadeOut > 0.01) {
    ctx.save();
    ctx.globalAlpha = mapSceneFadeOut;

    const introEase = easeOutQuint(clamp01(timeSec / 0.9));
    const headY = (isFeed34 ? 118 : 138) + (1 - introEase) * 20;

    ctx.fillStyle = "#171616";
    drawStar(ctx, w / 2, headY - 28, 13);

    ctx.font = `900 ${isFeed34 ? 54 : 56}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("TWO CITIES, ONE FRAME", w / 2, headY);

    ctx.fillStyle = "#7A6E6C";
    ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      `${assets.cityA.toUpperCase()}  ${sym}  ${assets.cityB.toUpperCase()}`,
      w / 2,
      headY + 62,
    );

    const mapEnter = easeOutQuint(clamp01((timeSec - 0.3) / 0.8));
    const travelProgress = clamp01((timeSec - 0.95) / 3.85);
    const mapX = isFeed34 ? 56 : 44;
    const mapW = w - mapX * 2;
    const mapH = isFeed34 ? 610 : 620;
    const mapY = (isFeed34 ? 236 : 272) + (1 - mapEnter) * 40;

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
      progress: travelProgress,
      vehicle: assets.vehicle,
      radius: 22,
      showHud: true,
    });
    ctx.restore();

    // Live Kinetic Lyric Motion Graph below Map!
    drawKineticLyricMotionGraph(ctx, {
      x: 36,
      y: mapY + mapH + (isFeed34 ? 92 : 122),
      width: w - 72,
      line: currentLyric,
      localProgress: localCueP,
      style: assets.track.motionStyle,
      accentHex: assets.track.accentHex,
      fontSize: isFeed34 ? 36 : 34,
      timeSec,
    });

    ctx.restore();
  }

  // ---- PHASE 3: COLLAGE PHOTOSTRIP + KINETIC LYRIC FINALE (5.0s -> 10.0s) ----
  if (timeSec >= 5.0) {
    const tCollage = clamp01((timeSec - 5.0) / 1.1);
    const enter = easeOutQuint(tCollage);

    ctx.save();
    ctx.globalAlpha = enter;

    const pillW = Math.min(w - 110, 620);
    const pillH = 58;
    const pillX = (w - pillW) / 2;
    const pillY = (isFeed34 ? 86 : 102) + (1 - enter) * 16;

    ctx.fillStyle = "#FAF8F7";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 29);
    ctx.fill();
    ctx.strokeStyle = "rgba(23, 22, 22, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#171616";
    ctx.font = '800 25px "Barlow Condensed", "Arial Narrow", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `★  ${assets.cityA.toUpperCase()}  ${sym}  ${assets.cityB.toUpperCase()}  ·  ${formatDistanceKm(assets.distanceKm)}`,
      w / 2,
      pillY + pillH / 2 + 1,
    );

    const stripW = isFeed34 ? 426 : 428;
    const stripX = (w - stripW) / 2;
    const stripY = (isFeed34 ? 164 : 182) + (1 - enter) * 105;
    const stripH = drawCollageStripOnCanvas(ctx, stripX, stripY, stripW, assets, 5.3, timeSec, enter);

    // Kinetic Lyric Motion Graph below Collage Strip!
    drawKineticLyricMotionGraph(ctx, {
      x: 34,
      y: Math.min(h - 94, stripY + stripH + (isFeed34 ? 62 : 84)),
      width: w - 68,
      line: currentLyric,
      localProgress: localCueP,
      style: assets.track.motionStyle,
      accentHex: assets.track.accentHex,
      fontSize: isFeed34 ? 32 : 30,
      timeSec,
    });

    ctx.restore();
  }

  // Persistent Bottom Credit
  ctx.save();
  ctx.fillStyle = "#7A6E6C";
  ctx.font = '500 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${BRAND.wordmark} · IG ${BRAND.creditHandle}`, w / 2, h - 38);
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
 * Generates & downloads the 10-second animated video (9:16, 4:3 Landscape, or 3:4 Feed)
 * directly on the user's device with ZERO bytes saved to server storage.
 */
export async function exportAnimatedStoryVideo(
  opts: AnimatedStoryOptions,
  filenamePrefix: string,
  onProgress?: (pct: number) => void,
): Promise<{ filename: string; extension: "mp4" | "webm" }> {
  const assets = await preloadStoryAssets(opts);
  const spec = VIDEO_FORMAT_SPECS[opts.format];

  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    throw new Error("Video recording is not supported in this browser. Try Chrome or Safari 16+.");
  }

  const videoStream = canvas.captureStream(30);
  const soundtrack = await boothAudio.startExportSoundtrack(
    opts.track,
    STORY_VIDEO_DURATION_SEC,
    opts.customAudioFile,
  );
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (soundtrack) {
    tracks.push(...soundtrack.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(tracks);

  const { mimeType, extension } = pickSupportedVideoMime();
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType ? { mimeType, videoBitsPerSecond: 4_800_000 } : { videoBitsPerSecond: 4_800_000 },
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

  const ratioTag = opts.format.replace(":", "x");
  const filename = `${filenamePrefix}-${ratioTag}.${extension}`;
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
