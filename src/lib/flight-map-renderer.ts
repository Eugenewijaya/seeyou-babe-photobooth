import {
  type GeoPoint,
  calculateHaversineKm,
  estimateFlightDuration,
  formatDistanceKm,
  getCityAirportCode,
} from "@/lib/geo";

export interface FlightMapDrawOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  cityA: string;
  pointA: GeoPoint;
  cityB: string;
  pointB: GeoPoint;
  /** 0..1 flight animation progress */
  progress: number;
  /** Border radius of the map card */
  radius?: number;
  /** Show bottom distance HUD overlay inside the map card */
  showHud?: boolean;
}

// Simplified clean world coastline polygons [lng, lat] for editorial Google-Maps-style vector cartography
const LANDMASS_POLYGONS: readonly (readonly [number, number][])[] = [
  // Sumatra
  [[95.3, 5.5], [98.7, 3.6], [102.5, 1.0], [105.8, -5.8], [104.2, -5.9], [100.2, -1.0], [95.3, 5.5]],
  // Java + Bali + Lombok
  [[105.4, -6.1], [108.5, -6.6], [112.9, -7.2], [116.5, -8.7], [114.2, -8.8], [110.2, -8.1], [105.6, -6.9]],
  // Kalimantan / Borneo
  [[109.1, 1.5], [114.5, 4.4], [118.8, 5.2], [117.6, -3.7], [111.5, -3.4], [109.1, 1.5]],
  // Sulawesi
  [[119.2, -5.5], [120.4, -1.5], [125.1, 1.5], [122.8, -4.3], [119.2, -5.5]],
  // Papua
  [[131.0, -1.5], [140.8, -2.5], [149.0, -9.8], [139.0, -8.5], [132.5, -4.1], [131.0, -1.5]],
  // Malay Peninsula & Mainland SE Asia / China / India / Eurasia East
  [[99.5, 1.4], [103.9, 1.3], [104.5, 10.5], [109.2, 13.0], [108.0, 21.5], [121.8, 31.2], [120.0, 40.0], [132.0, 43.0], [142.0, 55.0], [125.0, 68.0], [72.0, 70.0], [60.0, 55.0], [67.0, 25.0], [77.5, 8.1], [89.0, 22.0], [97.5, 16.0], [99.5, 1.4]],
  // Japan Archipelago
  [[130.5, 31.5], [135.5, 34.4], [140.8, 35.8], [141.6, 41.2], [145.0, 43.5], [141.0, 45.2], [139.5, 38.0], [132.0, 34.0], [130.5, 31.5]],
  // Korean Peninsula
  [[126.2, 34.5], [129.3, 35.2], [129.0, 39.0], [125.5, 39.2], [126.2, 34.5]],
  // Philippines
  [[120.2, 18.2], [122.5, 16.5], [125.8, 7.0], [122.0, 6.8], [120.2, 14.5], [120.2, 18.2]],
  // Taiwan
  [[120.3, 22.1], [121.9, 25.2], [121.0, 25.1], [120.1, 23.0]],
  // Australia
  [[113.5, -22.0], [130.0, -12.0], [142.5, -10.8], [153.5, -27.5], [150.2, -37.6], [138.0, -35.8], [115.0, -34.2], [113.5, -22.0]],
  // New Zealand
  [[167.0, -46.0], [174.0, -41.0], [178.0, -37.5], [173.0, -34.8], [172.0, -40.5], [167.0, -46.0]],
  // Europe + UK + Middle East
  [[-9.2, 37.0], [-1.8, 43.4], [4.9, 52.5], [10.5, 57.5], [28.0, 69.0], [60.0, 68.0], [60.0, 40.0], [56.0, 24.0], [44.0, 13.0], [34.5, 31.0], [26.0, 39.0], [15.0, 38.0], [5.0, 43.3], [-5.5, 36.0], [-9.2, 37.0]],
  // UK & Ireland
  [[-5.8, 50.1], [1.7, 51.4], [-1.5, 55.8], [-5.0, 58.5], [-6.5, 54.0], [-5.8, 50.1]],
  // Africa
  [[-17.0, 14.8], [-6.0, 35.8], [11.0, 37.0], [32.5, 31.2], [43.0, 11.8], [51.0, 11.5], [40.5, -10.5], [32.0, -29.0], [18.5, -34.5], [12.0, -16.0], [9.5, 4.0], [-7.5, 4.5], [-17.0, 14.8]],
  // North America
  [[-166.0, 64.0], [-135.0, 69.0], [-82.0, 64.0], [-55.0, 52.0], [-70.0, 42.0], [-81.0, 25.0], [-97.0, 26.0], [-87.0, 14.0], [-105.0, 20.0], [-124.5, 41.0], [-136.0, 58.0], [-166.0, 64.0]],
  // South America
  [[-79.0, 9.0], [-60.0, 10.0], [-35.0, -6.0], [-40.0, -22.0], [-55.0, -35.0], [-68.0, -54.5], [-75.0, -45.0], [-71.0, -18.0], [-81.0, -4.5], [-79.0, 9.0]],
];

function mercatorY(lat: number): number {
  const clamped = Math.max(-78, Math.min(78, lat));
  const rad = (clamped * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawGoogleMapPin(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  color: string,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = "rgba(23, 22, 22, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Teardrop Maps pin
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-11, -10, -13, -24, 0, -24);
  ctx.bezierCurveTo(13, -24, 11, -10, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#FAF8F7";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner white center dot
  ctx.fillStyle = "#FAF8F7";
  ctx.beginPath();
  ctx.arc(0, -14.5, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAirplane(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angleRad: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);

  // Soft altitude shadow offset downward
  ctx.save();
  ctx.translate(4, 11);
  ctx.fillStyle = "rgba(23, 22, 22, 0.16)";
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-14, -18);
  ctx.lineTo(-9, -2);
  ctx.lineTo(-17, -6);
  ctx.lineTo(-15, 0);
  ctx.lineTo(-17, 6);
  ctx.lineTo(-9, 2);
  ctx.lineTo(-14, 18);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp editorial airplane silhouette (pointing +X)
  ctx.fillStyle = "#171616";
  ctx.strokeStyle = "#FAF8F7";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.quadraticCurveTo(12, -3.5, 3, -3.5);
  ctx.lineTo(-7, -18);
  ctx.lineTo(-11, -18);
  ctx.lineTo(-6, -3.2);
  ctx.lineTo(-14, -3);
  ctx.lineTo(-18, -8);
  ctx.lineTo(-20.5, -8);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-20.5, 8);
  ctx.lineTo(-18, 8);
  ctx.lineTo(-14, 3);
  ctx.lineTo(-6, 3.2);
  ctx.lineTo(-11, 18);
  ctx.lineTo(-7, 18);
  ctx.lineTo(3, 3.5);
  ctx.quadraticCurveTo(12, 3.5, 19, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders a warm editorial Google-Maps-style distance map with animated airplane flight
 * and live Haversine kilometer odometer — 100% CORS-safe for HTML5 Canvas video recording.
 */
export function drawEditorialFlightMap(
  ctx: CanvasRenderingContext2D,
  opts: FlightMapDrawOptions,
): void {
  const { x, y, width, height, cityA, pointA, cityB, pointB, progress } = opts;
  const radius = opts.radius ?? 18;
  const showHud = opts.showHud ?? true;
  const clampedP = Math.max(0, Math.min(1, progress));
  const flightT = easeInOutCubic(clampedP);

  const totalKm = calculateHaversineKm(pointA, pointB);
  const displayKm = Math.round(totalKm * easeOutCubic(clampedP));

  ctx.save();
  drawRoundedRectPath(ctx, x, y, width, height, radius);
  ctx.clip();

  // 1. Warm Editorial Google Maps Sea Background
  ctx.fillStyle = "#F6EFEF";
  ctx.fillRect(x, y, width, height);

  // Compute smart bounding viewport framing both cities with generous margins
  let lngA = pointA.lng;
  let lngB = pointB.lng;
  // Handle trans-Pacific shortest wrap if crossing antimeridian
  if (Math.abs(lngB - lngA) > 180) {
    if (lngA < 0) lngA += 360;
    else lngB += 360;
  }

  const minLngRaw = Math.min(lngA, lngB);
  const maxLngRaw = Math.max(lngA, lngB);
  const minLatRaw = Math.min(pointA.lat, pointB.lat);
  const maxLatRaw = Math.max(pointA.lat, pointB.lat);

  const spanLng = Math.max(24, (maxLngRaw - minLngRaw) * 1.9);
  const spanLat = Math.max(18, (maxLatRaw - minLatRaw) * 2.1);
  const centerLng = (minLngRaw + maxLngRaw) / 2;
  const centerY = (mercatorY(minLatRaw) + mercatorY(maxLatRaw)) / 2;

  const mapAreaH = showHud ? height * 0.78 : height;
  const mapCenterX = x + width / 2;
  const mapCenterY = y + mapAreaH / 2;

  const degSpanX = spanLng;
  const radSpanY = Math.max(0.32, Math.abs(mercatorY(Math.min(75, maxLatRaw + spanLat * 0.25)) - mercatorY(Math.max(-75, minLatRaw - spanLat * 0.25))));

  const scaleX = (width * 0.86) / degSpanX;
  const scaleY = (mapAreaH * 0.8) / radSpanY;
  const scale = Math.min(scaleX, scaleY * (Math.PI / 180));

  const project = (lng: number, lat: number): { px: number; py: number } => {
    let adjLng = lng;
    if (adjLng - centerLng > 180) adjLng -= 360;
    if (adjLng - centerLng < -180) adjLng += 360;
    const px = mapCenterX + (adjLng - centerLng) * scale;
    const py = mapCenterY - ((mercatorY(lat) - centerY) * 180 * scale) / Math.PI;
    return { px, py };
  };

  // 2. Subtle Google-Maps-style Lat/Lng Grid
  ctx.strokeStyle = "rgba(122, 110, 108, 0.11)";
  ctx.lineWidth = 1;
  const stepDeg = degSpanX > 90 ? 20 : degSpanX > 40 ? 10 : 5;
  for (let gLng = -180; gLng <= 360; gLng += stepDeg) {
    const p1 = project(gLng, -75);
    const p2 = project(gLng, 75);
    if (p1.px >= x - 10 && p1.px <= x + width + 10) {
      ctx.beginPath();
      ctx.moveTo(p1.px, y);
      ctx.lineTo(p2.px, y + height);
      ctx.stroke();
    }
  }
  for (let gLat = -60; gLat <= 70; gLat += stepDeg) {
    const p = project(centerLng, gLat);
    if (p.py >= y - 10 && p.py <= y + height + 10) {
      ctx.beginPath();
      ctx.moveTo(x, p.py);
      ctx.lineTo(x + width, p.py);
      ctx.stroke();
    }
  }

  // 3. Editorial Warm Landmass Polygons (drawn across wraps for seamless scrolling)
  ctx.fillStyle = "#E8DDD9";
  ctx.strokeStyle = "#D4C5C0";
  ctx.lineWidth = 1.2;
  for (const offsetLng of [-360, 0, 360]) {
    for (const poly of LANDMASS_POLYGONS) {
      ctx.beginPath();
      poly.forEach(([plng, plat], idx) => {
        const pt = project(plng + offsetLng, plat);
        if (idx === 0) ctx.moveTo(pt.px, pt.py);
        else ctx.lineTo(pt.px, pt.py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  const ptA = project(lngA, pointA.lat);
  const ptB = project(lngB, pointB.lat);

  // 4. Subtle Google-Maps-style urban road spokes radiating around both city pins
  ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
  ctx.lineWidth = 1.25;
  [ptA, ptB].forEach((pt) => {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      ctx.beginPath();
      ctx.moveTo(pt.px, pt.py);
      ctx.lineTo(pt.px + Math.cos(a) * 24, pt.py + Math.sin(a) * 18);
      ctx.stroke();
    }
  });

  // 5. Quadratic Great-Circle Flight Arc (curving elegantly upward)
  const dx = ptB.px - ptA.px;
  const dy = ptB.py - ptA.py;
  const chordDist = Math.hypot(dx, dy);
  const arcLift = Math.max(38, Math.min(height * 0.28, chordDist * 0.32));
  const ctrlX = (ptA.px + ptB.px) / 2;
  const ctrlY = (ptA.py + ptB.py) / 2 - arcLift;

  const evalQuad = (t: number) => {
    const u = 1 - t;
    return {
      px: u * u * ptA.px + 2 * u * t * ctrlX + t * t * ptB.px,
      py: u * u * ptA.py + 2 * u * t * ctrlY + t * t * ptB.py,
      tx: 2 * u * (ctrlX - ptA.px) + 2 * t * (ptB.px - ctrlX),
      ty: 2 * u * (ctrlY - ptA.py) + 2 * t * (ptB.py - ctrlY),
    };
  };

  // Faint full planned flight path (dashed)
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = "rgba(23, 22, 22, 0.2)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ptA.px, ptA.py);
  ctx.quadraticCurveTo(ctrlX, ctrlY, ptB.px, ptB.py);
  ctx.stroke();
  ctx.restore();

  // Active flown contrail path up to flightT
  const steps = Math.max(2, Math.round(flightT * 48));
  ctx.save();
  ctx.strokeStyle = "#C86D73";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = (i / 48) * Math.min(1, flightT / (steps / 48 || 1));
    const q = evalQuad(Math.min(flightT, t));
    if (i === 0) ctx.moveTo(q.px, q.py);
    else ctx.lineTo(q.px, q.py);
  }
  ctx.stroke();
  ctx.restore();

  // 6. Departure & Arrival Pulse Rings + Google Maps Pins + Labels
  if (clampedP > 0.02) {
    const pulseA = (clampedP * 3) % 1;
    ctx.strokeStyle = `rgba(23, 22, 22, ${0.35 * (1 - pulseA)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ptA.px, ptA.py, 6 + pulseA * 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (clampedP > 0.82) {
    const pulseB = Math.min(1, (clampedP - 0.82) / 0.18);
    ctx.strokeStyle = `rgba(200, 109, 115, ${0.6 * (1 - pulseB)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ptB.px, ptB.py, 8 + pulseB * 30, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawGoogleMapPin(ctx, ptA.px, ptA.py, "#171616", 0.92);
  drawGoogleMapPin(ctx, ptB.px, ptB.py, "#C86D73", 0.92);

  // Crisp City Label Pills
  const drawCityTag = (px: number, py: number, label: string, alignLeft: boolean) => {
    ctx.save();
    ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
    const textW = ctx.measureText(label).width;
    const tagW = textW + 16;
    const tagH = 22;
    const tx = Math.max(x + 10, Math.min(x + width - tagW - 10, alignLeft ? px - tagW / 2 : px - tagW / 2));
    const ty = Math.min(y + mapAreaH - tagH - 8, py + 8);

    drawRoundedRectPath(ctx, tx, ty, tagW, tagH, 11);
    ctx.fillStyle = "rgba(250, 248, 247, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(23, 22, 22, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#171616";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, tx + tagW / 2, ty + tagH / 2 + 0.5);
    ctx.restore();
  };

  drawCityTag(ptA.px, ptA.py, `${cityA.toUpperCase()}`, true);
  drawCityTag(ptB.px, ptB.py, `${cityB.toUpperCase()}`, false);

  // 7. Animated Airplane Oriented Along Flight Tangent
  const planePos = evalQuad(flightT);
  const heading = Math.atan2(planePos.ty, planePos.tx);
  const planeScale = width < 420 ? 0.85 : 1.15;
  drawAirplane(ctx, planePos.px, planePos.py, heading, planeScale);

  // 8. Top-Left Map Badge ("GOOGLE MAPS · LDR ROUTE" editorial pill) + Compass N
  ctx.save();
  drawRoundedRectPath(ctx, x + 14, y + 14, 152, 24, 12);
  ctx.fillStyle = "rgba(250, 248, 247, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(23, 22, 22, 0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#7A6E6C";
  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("MAP ROUTE · LIVE KM", x + 25, y + 26.5);

  // Mini North compass badge top-right
  ctx.fillStyle = "rgba(250, 248, 247, 0.92)";
  ctx.beginPath();
  ctx.arc(x + width - 26, y + 26, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#171616";
  ctx.textAlign = "center";
  ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText("N", x + width - 26, y + 26.5);
  ctx.restore();

  // 9. Bottom Editorial Distance Odometer HUD
  if (showHud) {
    const hudH = Math.max(76, height * 0.22);
    const hudY = y + height - hudH;
    ctx.fillStyle = "rgba(250, 248, 247, 0.96)";
    ctx.fillRect(x, hudY, width, hudH);
    ctx.strokeStyle = "rgba(23, 22, 22, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, hudY);
    ctx.lineTo(x + width, hudY);
    ctx.stroke();

    const codeA = getCityAirportCode(cityA);
    const codeB = getCityAirportCode(cityB);

    ctx.fillStyle = "#7A6E6C";
    ctx.font = '600 11.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`${codeA}  ✈  ${codeB}  ·  ${estimateFlightDuration(totalKm).toUpperCase()}`, x + 18, hudY + 14);

    ctx.fillStyle = "#171616";
    ctx.font = `900 ${width < 420 ? 30 : 38}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.fillText(formatDistanceKm(displayKm), x + 18, hudY + 32);

    ctx.fillStyle = "#7A6E6C";
    ctx.textAlign = "right";
    ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText("DISTANCE APART", x + width - 18, hudY + 15);
    ctx.fillStyle = "#C86D73";
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${Math.round(clampedP * 100)}% FLIGHT`, x + width - 18, hudY + 46);
  }

  // Outer hairline map card border
  drawRoundedRectPath(ctx, x + 0.5, y + 0.5, width - 1, height - 1, radius);
  ctx.strokeStyle = "rgba(23, 22, 22, 0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}
