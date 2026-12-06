import {
  type GeoPoint,
  type TravelVehicle,
  calculateHaversineKm,
  estimateTravelDuration,
  formatDistanceKm,
  recommendVehicleForDistance,
} from "@/lib/geo";
import {
  type LoadedTileSet,
  computeRouteViewport,
  drawRealMapTiles,
  geoToCanvasPx,
} from "@/lib/real-map-tiles";

export interface CityLiveContext {
  tempC: number;
  condition: string;
  localTime: string;
  isDay: boolean;
}

export interface FlightMapRenderOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  cityA: string;
  pointA: GeoPoint;
  cityB: string;
  pointB: GeoPoint;
  distanceKm?: number;
  vehicle?: TravelVehicle;
  /** Progress from 0 (departure) to 1 (arrival) */
  progress: number;
  /** Accent tint */
  accentColor?: string;
  /** Compact mode hides bottom sheet when rendered inside small cards */
  compact?: boolean;
  /** Optional corner radius override */
  radius?: number;
  /** Optional legacy HUD toggle (alias for !compact) */
  showHud?: boolean;
  /** Preloaded CartoDB Voyager real map tiles */
  tileSet?: LoadedTileSet | null;
  /** Optional portrait thumbnails for Partner A and Partner B map pins */
  avatarA?: HTMLImageElement | null;
  avatarB?: HTMLImageElement | null;
  /** Optional live weather/time metadata from Open-Meteo */
  contextA?: CityLiveContext | null;
  contextB?: CityLiveContext | null;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function quadPoint(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function quadTangentAngle(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  t: number,
): number {
  const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  return Math.atan2(dy, dx);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCoverCircle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const sr = img.naturalWidth / Math.max(1, img.naturalHeight);
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (sr > 1) {
    sw = img.naturalHeight;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth;
    sy = (img.naturalHeight - sh) * 0.2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
}

function drawCalmPin(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  cityName: string,
  color: string,
  scale: number,
  avatar?: HTMLImageElement | null,
  alignRight?: boolean,
  liveCtx?: CityLiveContext | null,
): void {
  // Subtle pulsing halo
  ctx.save();
  ctx.fillStyle = color === "#1A73E8" ? "rgba(26, 115, 232, 0.16)" : "rgba(234, 67, 53, 0.16)";
  ctx.beginPath();
  ctx.arc(px, py, 16 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Anchor dot on exact coordinate
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(15, 23, 42, 0.24)";
  ctx.shadowBlur = 8 * scale;
  ctx.shadowOffsetY = 2 * scale;
  ctx.beginPath();
  ctx.arc(px, py, 6.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px, py, 3.8 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Optional circular portrait bubble hovering smoothly above the pin
  if (avatar && avatar.complete && avatar.naturalWidth > 0) {
    const r = 16.5 * scale;
    const cy = py - 24 * scale;
    // Soft stem
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.moveTo(px, py - 6 * scale);
    ctx.lineTo(px, cy + r - 1);
    ctx.stroke();

    // White ring shadow
    ctx.shadowColor = "rgba(15, 23, 42, 0.25)";
    ctx.shadowBlur = 12 * scale;
    ctx.shadowOffsetY = 4 * scale;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(px, cy, r + 2.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";

    drawCoverCircle(ctx, avatar, px, cy, r);
  }

  // Clean Apple/Google Maps frosted city tag
  const label = cityName.length > 18 ? `${cityName.slice(0, 17)}…` : cityName;
  const sub = liveCtx ? `${liveCtx.localTime} · ${liveCtx.tempC}°` : "";
  ctx.font = `600 ${Math.round(11.5 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
  const mainW = ctx.measureText(label).width;
  ctx.font = `500 ${Math.round(9.5 * scale)}px "JetBrains Mono", monospace`;
  const subW = sub ? ctx.measureText(sub).width : 0;

  const pillW = Math.max(mainW, subW) + 18 * scale;
  const pillH = sub ? 32 * scale : 22 * scale;
  const pillX = alignRight ? px - pillW - 10 * scale : px + 10 * scale;
  const pillY = py - pillH / 2;

  ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
  ctx.shadowBlur = 10 * scale;
  ctx.shadowOffsetY = 3 * scale;
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 9 * scale);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#18181B";
  ctx.font = `600 ${Math.round(11.2 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
  ctx.fillText(label, pillX + 9 * scale, sub ? pillY + 11 * scale : pillY + pillH / 2);

  if (sub) {
    ctx.fillStyle = "#64748B";
    ctx.font = `500 ${Math.round(9.2 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(sub, pillX + 9 * scale, pillY + 23 * scale);
  }

  ctx.restore();
}

/** Refined Apple/Google style minimal vector plane */
function drawMinimalPlane(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Subtle ground shadow
  ctx.save();
  ctx.translate(3 * scale, 9 * scale);
  ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 12 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Circular badge carrier (clean Apple Maps style)
  ctx.shadowColor = "rgba(26, 115, 232, 0.35)";
  ctx.shadowBlur = 12 * scale;
  ctx.shadowOffsetY = 3 * scale;
  ctx.fillStyle = "#1A73E8";
  ctx.beginPath();
  ctx.arc(0, 0, 14 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2 * scale;
  ctx.stroke();

  // Crisp airplane silhouette facing +X
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(8.5 * scale, 0);
  ctx.lineTo(1.5 * scale, -1.7 * scale);
  ctx.lineTo(-3.2 * scale, -7.8 * scale);
  ctx.lineTo(-5.0 * scale, -7.2 * scale);
  ctx.lineTo(-2.4 * scale, -1.6 * scale);
  ctx.lineTo(-6.8 * scale, -1.3 * scale);
  ctx.lineTo(-8.5 * scale, -3.5 * scale);
  ctx.lineTo(-9.5 * scale, -3.2 * scale);
  ctx.lineTo(-8.3 * scale, 0);
  ctx.lineTo(-9.5 * scale, 3.2 * scale);
  ctx.lineTo(-8.5 * scale, 3.5 * scale);
  ctx.lineTo(-6.8 * scale, 1.3 * scale);
  ctx.lineTo(-2.4 * scale, 1.6 * scale);
  ctx.lineTo(-5.0 * scale, 7.2 * scale);
  ctx.lineTo(-3.2 * scale, 7.8 * scale);
  ctx.lineTo(1.5 * scale, 1.7 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Refined minimal circular carrier for Car or Scooter */
function drawMinimalGroundVehicle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  scale: number,
  mode: "car" | "scooter",
): void {
  const facingLeft = Math.abs(angle) > Math.PI / 2;
  ctx.save();
  ctx.translate(cx, cy);

  ctx.shadowColor = "rgba(15, 23, 42, 0.25)";
  ctx.shadowBlur = 12 * scale;
  ctx.shadowOffsetY = 3 * scale;
  ctx.fillStyle = mode === "car" ? "#18181B" : "#0F766E";
  ctx.beginPath();
  ctx.arc(0, 0, 14 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2 * scale;
  ctx.stroke();

  if (facingLeft) ctx.scale(-1, 1);

  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#FFFFFF";
  if (mode === "car") {
    drawRoundedRect(ctx, -7.5 * scale, -1.2 * scale, 15 * scale, 5.2 * scale, 2.2 * scale);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4.8 * scale, -1.2 * scale);
    ctx.lineTo(-2.8 * scale, -5.2 * scale);
    ctx.lineTo(2.8 * scale, -5.2 * scale);
    ctx.lineTo(4.8 * scale, -1.2 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#18181B";
    ctx.beginPath();
    ctx.arc(-4.2 * scale, 4.2 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.arc(4.2 * scale, 4.2 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Clean minimal scooter glyph
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.arc(-5 * scale, 4 * scale, 2.6 * scale, 0, Math.PI * 2);
    ctx.arc(5 * scale, 4 * scale, 2.6 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-5 * scale, 4 * scale);
    ctx.lineTo(-2 * scale, 0);
    ctx.lineTo(3 * scale, 0);
    ctx.lineTo(5 * scale, 4 * scale);
    ctx.moveTo(3 * scale, 0);
    ctx.lineTo(2 * scale, -5.5 * scale);
    ctx.lineTo(5 * scale, -5.5 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

/** Graceful minimal cartographic fallback ONLY if real map tiles haven't arrived yet */
function drawCleanFallbackBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "#E4EEF4");
  grad.addColorStop(1, "#D6E6F0");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Subtle graticule grid
  ctx.strokeStyle = "rgba(100, 116, 139, 0.12)";
  ctx.lineWidth = 1;
  const step = Math.max(36, w / 9);
  for (let gx = x; gx <= x + w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y; gy <= y + h; gy += step) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
}

/**
 * Renders a real CartoDB Voyager (Google/Apple-style) animated map with smooth Web Mercator
 * camera flight, authentic blue route, couple portrait pins, and Apple Maps frosted bottom sheet.
 */
export function drawEditorialFlightMap(
  ctx: CanvasRenderingContext2D,
  opts: FlightMapRenderOptions,
): void {
  const {
    x,
    y,
    width,
    height,
    cityA,
    pointA,
    cityB,
    pointB,
    compact = false,
    tileSet,
    avatarA,
    avatarB,
    contextA,
    contextB,
  } = opts;

  const progress = clamp01(opts.progress);
  const totalKm =
    typeof opts.distanceKm === "number" ? opts.distanceKm : calculateHaversineKm(pointA, pointB);
  const vehicle: TravelVehicle = opts.vehicle ?? recommendVehicleForDistance(totalKm);
  const scale = Math.min(1.15, Math.max(0.68, width / 420));

  const sheetH = compact ? 0 : Math.min(120 * scale, height * 0.25);
  const mapViewH = height - sheetH;

  // Compute overview framing inside the visible map area (above bottom sheet)
  const vp = computeRouteViewport(pointA, pointB, width, mapViewH, compact ? 0.22 : 0.24);

  // Smooth cinematic camera choreography:
  // 0.00 -> 0.16: start gently closer to City A, ease out to overview
  // 0.16 -> 0.86: overview glide with slight gentle zoom breathe
  // 0.86 -> 1.00: settle softly toward City B
  let camLat = vp.centerLat;
  let camLng = vp.centerLng;
  let camZoom = vp.zoom;

  if (!compact && tileSet && tileSet.tiles.size > 0) {
    if (progress < 0.18) {
      const k = easeInOutCubic(progress / 0.18);
      camLat = lerp(lerp(pointA.lat, vp.centerLat, 0.35), vp.centerLat, k);
      camLng = lerp(lerp(pointA.lng, vp.centerLng, 0.35), vp.centerLng, k);
      camZoom = lerp(Math.min(11.5, vp.zoom + 1.15), vp.zoom, k);
    } else if (progress > 0.84) {
      const k = easeInOutCubic((progress - 0.84) / 0.16);
      camLat = lerp(vp.centerLat, lerp(vp.centerLat, pointB.lat, 0.22), k);
      camLng = lerp(vp.centerLng, lerp(vp.centerLng, pointB.lng, 0.22), k);
      camZoom = lerp(vp.zoom, Math.min(11.5, vp.zoom + 0.35), k);
    }
  }

  ctx.save();
  drawRoundedRect(ctx, x, y, width, height, compact ? 14 : 20);
  ctx.clip();

  // 1. REAL MAP TILES LAYER (CartoDB Voyager @2x)
  const paintedReal = drawRealMapTiles(
    ctx,
    x,
    y,
    width,
    mapViewH + 14,
    camLat,
    camLng,
    camZoom,
    tileSet,
  );
  if (!paintedReal) {
    drawCleanFallbackBackdrop(ctx, x, y, width, mapViewH + 14);
  }

  // Gentle top scrim for legible search pill
  const topFade = ctx.createLinearGradient(x, y, x, y + 58 * scale);
  topFade.addColorStop(0, "rgba(255, 255, 255, 0.45)");
  topFade.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = topFade;
  ctx.fillRect(x, y, width, 58 * scale);

  // 2. PROJECT CITY A & CITY B ONTO REAL MAP COORDINATES
  const pA = geoToCanvasPx(pointA, x, y, width, mapViewH, camLat, camLng, camZoom);
  const pB = geoToCanvasPx(pointB, x, y, width, mapViewH, camLat, camLng, camZoom);

  // Curved geodesic arc control point
  const midX = (pA.x + pB.x) / 2;
  const midY = (pA.y + pB.y) / 2;
  const distPx = Math.hypot(pB.x - pA.x, pB.y - pA.y);
  const arcLift = Math.min(mapViewH * 0.26, Math.max(24 * scale, distPx * 0.24));
  const ctrl = { x: midX, y: midY - arcLift };

  // Full faint route preview
  ctx.save();
  ctx.strokeStyle = "rgba(26, 115, 232, 0.28)";
  ctx.lineWidth = 4.2 * scale;
  ctx.lineCap = "round";
  ctx.setLineDash([6 * scale, 7 * scale]);
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, pB.x, pB.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Active Google Maps navigation route (white casing + vivid #1A73E8 core)
  const routeT = easeInOutCubic(progress);
  const steps = Math.max(12, Math.round(52 * routeT));
  if (routeT > 0.01) {
    // White border casing
    ctx.strokeStyle = "rgba(255, 255, 255, 0.94)";
    ctx.lineWidth = 7.4 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    for (let i = 1; i <= steps; i++) {
      const pt = quadPoint(pA, ctrl, pB, (i / steps) * routeT);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    // Vivid navigation blue
    ctx.strokeStyle = "#1A73E8";
    ctx.lineWidth = 4.2 * scale;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    for (let i = 1; i <= steps; i++) {
      const pt = quadPoint(pA, ctrl, pB, (i / steps) * routeT);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 3. CITY PINS (WITH COUPLE PORTRAITS WHEN AVAILABLE)
  const alignARight = pA.x > x + width * 0.62;
  const alignBRight = pB.x > x + width * 0.62;
  drawCalmPin(ctx, pA.x, pA.y, cityA, "#1A73E8", scale, avatarA, alignARight, contextA);
  drawCalmPin(ctx, pB.x, pB.y, cityB, "#EA4335", scale, avatarB, alignBRight, contextB);

  // 4. MOVING VEHICLE ALONG REAL ROUTE
  const curPt = quadPoint(pA, ctrl, pB, routeT);
  const curAngle = quadTangentAngle(pA, ctrl, pB, routeT);
  if (vehicle === "plane") {
    drawMinimalPlane(ctx, curPt.x, curPt.y, curAngle, scale);
  } else {
    drawMinimalGroundVehicle(ctx, curPt.x, curPt.y, curAngle, scale, vehicle);
  }

  // 5. FLOATING TOP FROSTED APPLE/GOOGLE MAPS SEARCH BAR
  if (!compact) {
    const barW = Math.min(width - 28 * scale, 290 * scale);
    const barH = 34 * scale;
    const barX = x + (width - barW) / 2;
    const barY = y + 14 * scale;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
    ctx.shadowBlur = 14 * scale;
    ctx.shadowOffsetY = 4 * scale;
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    drawRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Minimal magnifier glyph
    ctx.strokeStyle = "#64748B";
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.arc(barX + 16 * scale, barY + barH / 2 - 1 * scale, 4.5 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(barX + 19.2 * scale, barY + barH / 2 + 2.4 * scale);
    ctx.lineTo(barX + 22.2 * scale, barY + barH / 2 + 5.4 * scale);
    ctx.stroke();

    ctx.fillStyle = "#18181B";
    ctx.font = `600 ${Math.round(11.5 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const routeTitle = `${cityA}  →  ${cityB}`;
    ctx.fillText(
      routeTitle.length > 28 ? `${routeTitle.slice(0, 27)}…` : routeTitle,
      barX + 30 * scale,
      barY + barH / 2,
    );

    // Tiny subtle attribution bottom-right of map pane
    ctx.fillStyle = "rgba(24, 24, 27, 0.42)";
    ctx.font = `500 ${Math.round(8 * scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = "right";
    ctx.fillText("© OpenStreetMap · CARTO", x + width - 10 * scale, y + mapViewH - 8 * scale);
    ctx.restore();
  }

  // 6. AUTHENTIC APPLE / GOOGLE MAPS FROSTED BOTTOM SHEET
  if (!compact && sheetH > 0) {
    const sy = y + mapViewH - 12 * scale;
    const sh = sheetH + 14 * scale;

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
    ctx.shadowBlur = 20 * scale;
    ctx.shadowOffsetY = -4 * scale;
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    drawRoundedRect(ctx, x, sy, width, sh, 18 * scale);
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Top grab handle
    ctx.fillStyle = "#D4D4D8";
    drawRoundedRect(ctx, x + width / 2 - 18 * scale, sy + 7 * scale, 36 * scale, 3.6 * scale, 2);
    ctx.fill();

    const padX = 16 * scale;
    const headerY = sy + 27 * scale;

    // Route headline
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#18181B";
    ctx.font = `700 ${Math.round(15 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.fillText(cityB, x + padX, headerY);

    ctx.fillStyle = "#71717A";
    ctx.font = `500 ${Math.round(10.5 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    const subline = contextB
      ? `Dari ${cityA} · ${contextB.localTime}, ${contextB.condition} ${contextB.tempC}°C`
      : `Dari ${cityA} · ${estimateTravelDuration(totalKm, vehicle)}`;
    ctx.fillText(subline, x + padX, headerY + 17 * scale);

    // Apple Maps crisp blue Directions / Progress pill
    const pct = Math.round(routeT * 100);
    const btnW = 92 * scale;
    const btnH = 30 * scale;
    const btnX = x + width - padX - btnW;
    const btnY = sy + 18 * scale;
    ctx.fillStyle = "#1A73E8";
    drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10 * scale);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = `600 ${Math.round(10.8 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.fillText(pct >= 98 ? "Arrived" : `Directions · ${pct}%`, btnX + btnW / 2, btnY + btnH / 2);

    // Hairline divider
    const divY = sy + 57 * scale;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + padX, divY);
    ctx.lineTo(x + width - padX, divY);
    ctx.stroke();

    // 3-column calm metrics (inspired directly by Reference 5 bottom row!)
    const colW = (width - padX * 2) / 3;
    const metricLabelY = divY + 14 * scale;
    const metricValY = divY + 30 * scale;
    const liveKm = Math.max(1, Math.round(totalKm * Math.max(0.02, routeT)));
    const modeLabel = vehicle === "plane" ? "Flight" : vehicle === "car" ? "Drive" : "Ride";

    const cols = [
      { label: "DISTANCE", val: formatDistanceKm(progress > 0.95 ? totalKm : liveKm) },
      { label: "EST. TIME", val: estimateTravelDuration(totalKm, vehicle).replace(/^~/, "") },
      { label: "MODE", val: modeLabel },
    ];

    cols.forEach((col, i) => {
      const cxCol = x + padX + i * colW;
      ctx.textAlign = "left";
      ctx.fillStyle = "#94A3B8";
      ctx.font = `600 ${Math.round(8.5 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(col.label, cxCol, metricLabelY);

      ctx.fillStyle = "#18181B";
      ctx.font = `700 ${Math.round(12 * scale)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
      ctx.fillText(col.val, cxCol, metricValY);
    });

    ctx.restore();
  }

  // Crisp subtle outer glass hairline
  ctx.strokeStyle = "rgba(15, 23, 42, 0.1)";
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, compact ? 14 : 20);
  ctx.stroke();

  ctx.restore();
}
