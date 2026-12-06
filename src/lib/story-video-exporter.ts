import { BRAND, STRIP_THEMES, type StripPaperTheme, type StripStampId } from "@/config/brand";
import type { TrackManifest } from "@/config/tracks";
import { boothAudio } from "@/lib/audio-engine";
import { type CityLiveContext, drawEditorialFlightMap } from "@/lib/flight-map-renderer";
import {
  type GeoPoint,
  type TravelVehicle,
  calculateHaversineKm,
  estimateTravelDuration,
  findCityByName,
  formatDistanceKm,
  recommendVehicleForDistance,
} from "@/lib/geo";
import { type LoadedTileSet, preloadRealMapTiles } from "@/lib/real-map-tiles";

export type StoryVideoFormat = "9:16" | "4:3" | "3:4";

export const VIDEO_FORMAT_SPECS: Record<
  StoryVideoFormat,
  { id: StoryVideoFormat; label: string; shortLabel: string; width: number; height: number }
> = {
  "9:16": { id: "9:16", label: "Story / Reels (9:16)", shortLabel: "9:16 Story", width: 720, height: 1280 },
  "4:3": { id: "4:3", label: "Landscape (4:3)", shortLabel: "4:3 Landscape", width: 1200, height: 900 },
  "3:4": { id: "3:4", label: "Feed Portrait (3:4)", shortLabel: "3:4 Feed", width: 900, height: 1200 },
};

export interface AnimatedStoryOptions {
  leftUrls: readonly string[];
  rightUrls: readonly string[];
  stripTheme: StripPaperTheme;
  stampId?: StripStampId;
  coupleNames?: string;
  loveNote?: string;
  track: TrackManifest;
  format: StoryVideoFormat;
  vehicle?: TravelVehicle;
  customAudioFile?: File | null;
  realTrackTitle?: string | null;
  realTrackArtist?: string | null;
  realTrackPreviewUrl?: string | null;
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
  realTrackLabel?: string;
  coupleNames?: string;
  loveNote?: string;
  format: StoryVideoFormat;
  stripTheme: StripPaperTheme;
  tileSet: LoadedTileSet | null;
  contextA: CityLiveContext | null;
  contextB: CityLiveContext | null;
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

async function fetchCityContextQuietly(point: GeoPoint): Promise<CityLiveContext | null> {
  if (typeof fetch === "undefined") return null;
  try {
    const res = await fetch(`/api/city-context?lat=${point.lat}&lng=${point.lng}`);
    if (!res.ok) return null;
    const data = (await res.json()) as CityLiveContext;
    if (typeof data.tempC === "number" && typeof data.localTime === "string") {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const sr = img.naturalWidth / Math.max(1, img.naturalHeight);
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

export async function preloadStoryAssets(opts: AnimatedStoryOptions): Promise<LoadedStoryAssets> {
  const fallbackA = findCityByName(opts.cityA ?? "") ?? { name: "Jakarta", lat: -6.21, lng: 106.85 };
  const fallbackB = findCityByName(opts.cityB ?? "") ?? { name: "Tokyo", lat: 35.68, lng: 139.69 };

  const cityA = opts.cityA?.trim() || fallbackA.name;
  const cityB = opts.cityB?.trim() || fallbackB.name;
  const pointA = opts.pointA ?? { lat: fallbackA.lat, lng: fallbackA.lng };
  const pointB = opts.pointB ?? { lat: fallbackB.lat, lng: fallbackB.lng };
  const distanceKm = calculateHaversineKm(pointA, pointB);
  const vehicle = opts.vehicle ?? recommendVehicleForDistance(distanceKm);
  const spec = VIDEO_FORMAT_SPECS[opts.format];

  const [leftImgs, rightImgs, tileSet, contextA, contextB] = await Promise.all([
    Promise.all(opts.leftUrls.map(loadImage)),
    Promise.all(opts.rightUrls.map(loadImage)),
    preloadRealMapTiles(pointA, pointB, spec.width - 72, Math.round(spec.height * 0.56)).catch(() => null),
    fetchCityContextQuietly(pointA),
    fetchCityContextQuietly(pointB),
  ]);

  const realTrackLabel = opts.realTrackTitle
    ? opts.realTrackArtist
      ? `${opts.realTrackTitle} — ${opts.realTrackArtist}`
      : opts.realTrackTitle
    : undefined;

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
    realTrackLabel,
    coupleNames: opts.coupleNames?.trim() || undefined,
    loveNote: opts.loveNote?.trim() || undefined,
    format: opts.format,
    stripTheme: opts.stripTheme,
    tileSet,
    contextA,
    contextB,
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
  const padX = Math.round(stripW * (assets.stripTheme === "film-35mm" ? 0.055 : 0.045));
  const padTop = padX;
  const rowGap = Math.round(stripW * 0.025);
  const halfW = (stripW - padX * 2) / 2;
  const rowH = Math.round(halfW * 0.92);
  const footerH = Math.round(stripW * (assets.coupleNames || assets.loveNote ? 0.17 : 0.13));
  const stripH = padTop + rowH * 4 + rowGap * 3 + footerH;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "rgba(29, 60, 52, 0.16)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = theme.paperBg;
  ctx.beginPath();
  ctx.roundRect(x, y, stripW, stripH, 10);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(26, 25, 24, 0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();

  if (assets.stripTheme === "boarding-pass") {
    ctx.fillStyle = "#1D3C34";
    ctx.fillRect(x, y, stripW, 8);
  } else if (assets.stripTheme === "film-35mm") {
    ctx.fillStyle = "#FAF6F0";
    for (let sy = y + 22; sy < y + stripH - footerH; sy += 34) {
      ctx.fillRect(x + 5, sy, 8, 12);
      ctx.fillRect(x + stripW - 13, sy, 8, 12);
    }
  }
  ctx.restore();

  for (let row = 0; row < 4; row++) {
    const rowReveal = easeOutQuint(clamp01((timeSec - (revealStartSec + row * 0.2)) / 0.52));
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
  ctx.fillStyle = theme.footerColor;
  ctx.textBaseline = "middle";
  if (assets.coupleNames) {
    ctx.font = `700 ${Math.max(16, Math.round(stripW * 0.048))}px "Caveat", cursive`;
    ctx.textAlign = "left";
    ctx.fillText(assets.coupleNames, x + padX, y + stripH - footerH * 0.65);
  }
  const footY = y + stripH - footerH * 0.3;
  ctx.font = `500 ${Math.max(10, Math.round(stripW * 0.026))}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = "left";
  ctx.fillText(BRAND.wordmark, x + padX, footY);
  ctx.textAlign = "right";
  ctx.fillText(`${assets.cityA} — ${assets.cityB}`, x + stripW - padX, footY);
  ctx.restore();

  return stripH;
}

export function drawAnimatedStoryFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  assets: LoadedStoryAssets,
): void {
  const cueIdx = Math.min(3, Math.floor((timeSec / STORY_VIDEO_DURATION_SEC) * 4));
  const captionText = assets.loveNote || assets.track.storyMotionLines[cueIdx].toLowerCase();
  const songLabel = assets.realTrackLabel ?? assets.track.title;

  // Warm book-paper cream backdrop (#FAF6F0) matching our literary journal design system
  ctx.fillStyle = "#FAF6F0";
  ctx.fillRect(0, 0, w, h);

  // Subtle forest pine top accent bar
  ctx.fillStyle = "#1D3C34";
  ctx.fillRect(0, 0, w, 6);

  const isFeed34 = assets.format === "3:4";
  const isLandscape = assets.format === "4:3";

  if (isLandscape) {
    ctx.fillStyle = "#6B655D";
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(BRAND.wordmark, 44, 44);
    ctx.textAlign = "right";
    ctx.fillText(songLabel, w - 44, 44);

    const mapProgress = clamp01((timeSec - 0.35) / 6.2);
    drawEditorialFlightMap(ctx, {
      x: 44,
      y: 78,
      width: 684,
      height: 740,
      cityA: assets.cityA,
      pointA: assets.pointA,
      cityB: assets.cityB,
      pointB: assets.pointB,
      distanceKm: assets.distanceKm,
      vehicle: assets.vehicle,
      progress: mapProgress,
      tileSet: assets.tileSet,
      avatarA: assets.leftImgs[0] ?? null,
      avatarB: assets.rightImgs[0] ?? null,
      contextA: assets.contextA,
      contextB: assets.contextB,
    });

    const stripEnter = easeOutQuint(clamp01((timeSec - 0.7) / 1.0));
    drawCollageStripOnCanvas(ctx, w - 418, 92 + (1 - stripEnter) * 48, 374, assets, 1.1, timeSec, stripEnter);

    ctx.fillStyle = "#6B655D";
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText(`${BRAND.appName} · ${BRAND.creditHandle}`, 44, h - 34);
    return;
  }

  // Minimal editorial top header
  ctx.save();
  ctx.fillStyle = "#6B655D";
  ctx.font = `500 ${isFeed34 ? 14 : 15}px "JetBrains Mono", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    `${BRAND.wordmark}  ·  ${songLabel.length > 34 ? `${songLabel.slice(0, 33)}…` : songLabel}`,
    w / 2,
    isFeed34 ? 46 : 60,
  );
  ctx.restore();

  // ---- PHASE 1: REAL ESRI MAP JOURNEY (0.0s -> 5.6s) ----
  const mapSceneFadeOut = timeSec > 5.0 ? 1 - easeOutQuint(clamp01((timeSec - 5.0) / 0.65)) : 1;

  if (mapSceneFadeOut > 0.01) {
    ctx.save();
    ctx.globalAlpha = mapSceneFadeOut;

    const introEase = easeOutQuint(clamp01(timeSec / 0.85));
    const headY = (isFeed34 ? 88 : 110) + (1 - introEase) * 14;

    ctx.fillStyle = "#1A1918";
    ctx.font = `700 ${isFeed34 ? 44 : 46}px "Fraunces", Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(assets.coupleNames || `${assets.cityA} to ${assets.cityB}`, w / 2, headY);

    ctx.fillStyle = "#E85D26";
    ctx.font = '600 24px "Caveat", cursive';
    ctx.fillText(
      `${assets.cityA} — ${assets.cityB} · ${formatDistanceKm(assets.distanceKm)} (${estimateTravelDuration(assets.distanceKm, assets.vehicle)})`,
      w / 2,
      headY + 54,
    );

    const mapEnter = easeOutQuint(clamp01((timeSec - 0.25) / 0.75));
    const travelProgress = clamp01((timeSec - 0.75) / 4.05);
    const mapX = isFeed34 ? 50 : 38;
    const mapW = w - mapX * 2;
    const mapH = isFeed34 ? 726 : 786;
    const mapY = (isFeed34 ? 196 : 220) + (1 - mapEnter) * 28;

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
      distanceKm: assets.distanceKm,
      vehicle: assets.vehicle,
      progress: travelProgress,
      tileSet: assets.tileSet,
      avatarA: assets.leftImgs[0] ?? null,
      avatarB: assets.rightImgs[0] ?? null,
      contextA: assets.contextA,
      contextB: assets.contextB,
    });
    ctx.restore();

    ctx.fillStyle = "#1D3C34";
    ctx.font = `600 ${isFeed34 ? 28 : 30}px "Caveat", cursive`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(captionText, w / 2, Math.min(h - 90, mapY + mapH + 54));

    ctx.restore();
  }

  // ---- PHASE 2: EDITORIAL JOURNAL STRIP REVEAL (5.0s -> 10.0s) ----
  if (timeSec >= 5.0) {
    const enter = easeOutQuint(clamp01((timeSec - 5.0) / 1.0));
    ctx.save();
    ctx.globalAlpha = enter;

    const pillW = Math.min(w - 96, 540);
    const pillH = 46;
    const pillX = (w - pillW) / 2;
    const pillY = (isFeed34 ? 80 : 96) + (1 - enter) * 14;

    ctx.fillStyle = "#1D3C34";
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 23);
    ctx.fill();

    ctx.fillStyle = "#FAF6F0";
    ctx.font = '600 15px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `${assets.cityA}  —  ${assets.cityB}   ·   ${formatDistanceKm(assets.distanceKm)}`,
      w / 2,
      pillY + pillH / 2,
    );

    const stripW = isFeed34 ? 426 : 434;
    const stripX = (w - stripW) / 2;
    const stripY = (isFeed34 ? 148 : 170) + (1 - enter) * 68;
    const stripH = drawCollageStripOnCanvas(ctx, stripX, stripY, stripW, assets, 5.25, timeSec, enter);

    ctx.fillStyle = "#E85D26";
    ctx.font = `600 ${isFeed34 ? 28 : 30}px "Caveat", cursive`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(captionText, w / 2, Math.min(h - 84, stripY + stripH + 44));

    ctx.restore();
  }

  ctx.save();
  ctx.fillStyle = "#8C8479";
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${BRAND.appName}  ·  ${BRAND.creditHandle}`, w / 2, h - 34);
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

export async function exportAnimatedStoryVideo(
  opts: AnimatedStoryOptions,
  filenamePrefix: string,
  onProgress?: (pct: number) => void,
  preferNativeShare = false,
): Promise<{ filename: string; extension: "mp4" | "webm"; delivery: "shared" | "downloaded" }> {
  const assets = await preloadStoryAssets(opts);
  const spec = VIDEO_FORMAT_SPECS[opts.format];

  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
    throw new Error("Ekspor video belum didukung di browser ini. Coba buka di Safari 16+ atau Chrome.");
  }

  const videoStream = canvas.captureStream(30);
  const soundtrack = await boothAudio.startExportSoundtrack(
    opts.track,
    STORY_VIDEO_DURATION_SEC,
    opts.customAudioFile,
    opts.realTrackPreviewUrl,
  );
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (soundtrack) {
    tracks.push(...soundtrack.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(tracks);

  const { mimeType, extension } = pickSupportedVideoMime();
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType ? { mimeType, videoBitsPerSecond: 5_000_000 } : { videoBitsPerSecond: 5_000_000 },
  );

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType || `video/${extension}` }));
    };
    recorder.onerror = () => reject(new Error("Proses perekaman video terhenti"));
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

  if (
    preferNativeShare &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof File !== "undefined"
  ) {
    try {
      const file = new File([blob], filename, { type: blob.type || `video/${extension}` });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: BRAND.appName,
        });
        return { filename, extension, delivery: "shared" };
      }
    } catch {
      // Fallback to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6000);

  return { filename, extension, delivery: "downloaded" };
}
