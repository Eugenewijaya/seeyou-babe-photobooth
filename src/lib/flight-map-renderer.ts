import {
  type GeoPoint,
  type TravelVehicle,
  calculateHaversineKm,
  estimateTravelDuration,
  formatDistanceKm,
  getCityAirportCode,
  getVehicleSymbol,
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
  /** 0..1 journey animation progress */
  progress: number;
  /** Choose plane, cute roadtrip car, or cute Vespa scooter */
  vehicle?: TravelVehicle;
  /** Border radius of the map card */
  radius?: number;
  /** Show bottom distance HUD overlay inside the map card */
  showHud?: boolean;
}

const LANDMASS_POLYGONS: readonly (readonly [number, number][])[] = [
  [[95.3, 5.5], [98.7, 3.6], [102.5, 1.0], [105.8, -5.8], [104.2, -5.9], [100.2, -1.0], [95.3, 5.5]],
  [[105.4, -6.1], [108.5, -6.6], [112.9, -7.2], [116.5, -8.7], [114.2, -8.8], [110.2, -8.1], [105.6, -6.9]],
  [[109.1, 1.5], [114.5, 4.4], [118.8, 5.2], [117.6, -3.7], [111.5, -3.4], [109.1, 1.5]],
  [[119.2, -5.5], [120.4, -1.5], [125.1, 1.5], [122.8, -4.3], [119.2, -5.5]],
  [[131.0, -1.5], [140.8, -2.5], [149.0, -9.8], [139.0, -8.5], [132.5, -4.1], [131.0, -1.5]],
  [[99.5, 1.4], [103.9, 1.3], [104.5, 10.5], [109.2, 13.0], [108.0, 21.5], [121.8, 31.2], [120.0, 40.0], [132.0, 43.0], [142.0, 55.0], [125.0, 68.0], [72.0, 70.0], [60.0, 55.0], [67.0, 25.0], [77.5, 8.1], [89.0, 22.0], [97.5, 16.0], [99.5, 1.4]],
  [[130.5, 31.5], [135.5, 34.4], [140.8, 35.8], [141.6, 41.2], [145.0, 43.5], [141.0, 45.2], [139.5, 38.0], [132.0, 34.0], [130.5, 31.5]],
  [[126.2, 34.5], [129.3, 35.2], [129.0, 39.0], [125.5, 39.2], [126.2, 34.5]],
  [[120.2, 18.2], [122.5, 16.5], [125.8, 7.0], [122.0, 6.8], [120.2, 14.5], [120.2, 18.2]],
  [[120.3, 22.1], [121.9, 25.2], [121.0, 25.1], [120.1, 23.0]],
  [[113.5, -22.0], [130.0, -12.0], [142.5, -10.8], [153.5, -27.5], [150.2, -37.6], [138.0, -35.8], [115.0, -34.2], [113.5, -22.0]],
  [[167.0, -46.0], [174.0, -41.0], [178.0, -37.5], [173.0, -34.8], [172.0, -40.5], [167.0, -46.0]],
  [[-9.2, 37.0], [-1.8, 43.4], [4.9, 52.5], [10.5, 57.5], [28.0, 69.0], [60.0, 68.0], [60.0, 40.0], [56.0, 24.0], [44.0, 13.0], [34.5, 31.0], [26.0, 39.0], [15.0, 38.0], [5.0, 43.3], [-5.5, 36.0], [-9.2, 37.0]],
  [[-5.8, 50.1], [1.7, 51.4], [-1.5, 55.8], [-5.0, 58.5], [-6.5, 54.0], [-5.8, 50.1]],
  [[-17.0, 14.8], [-6.0, 35.8], [11.0, 37.0], [32.5, 31.2], [43.0, 11.8], [51.0, 11.5], [40.5, -10.5], [32.0, -29.0], [18.5, -34.5], [12.0, -16.0], [9.5, 4.0], [-7.5, 4.5], [-17.0, 14.8]],
  [[-166.0, 64.0], [-135.0, 69.0], [-82.0, 64.0], [-55.0, 52.0], [-70.0, 42.0], [-81.0, 25.0], [-97.0, 26.0], [-87.0, 14.0], [-105.0, 20.0], [-124.5, 41.0], [-136.0, 58.0], [-166.0, 64.0]],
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

function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 4.5);
  ctx.bezierCurveTo(-5.5, 0, -7.5, -5, -3.8, -7);
  ctx.bezierCurveTo(-1.2, -8.3, 0, -5.8, 0, -4.4);
  ctx.bezierCurveTo(0, -5.8, 1.2, -8.3, 3.8, -7);
  ctx.bezierCurveTo(7.5, -5, 5.5, 0, 0, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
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

  ctx.fillStyle = "rgba(23, 22, 22, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();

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

  // Tiny cute white heart inside the pin!
  drawHeart(ctx, 0, -13.5, 0.56, "#FAF8F7");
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

  // Altitude shadow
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

  // Crisp editorial airplane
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

  // Cute rosy heart decal on fuselage
  drawHeart(ctx, 1, 0.5, 0.34, "#C86D73");
  ctx.restore();
}

/**
 * Adorable retro lovestruck roadtrip car with bouncy suspension, roof luggage,
 * trailing heart balloon, and puffing heart exhaust!
 */
function drawCuteLovestruckCar(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tx: number,
  progress: number,
  scale = 1,
): void {
  const facingLeft = tx < 0;
  const bounceY = Math.abs(Math.sin(progress * Math.PI * 18)) * -2.8;
  const tilt = Math.sin(progress * Math.PI * 18) * 0.05;

  ctx.save();
  ctx.translate(px, py - 4);
  if (facingLeft) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = "rgba(23, 22, 22, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trailing floating love balloon string + heart behind car!
  const balloonSway = Math.sin(progress * Math.PI * 10) * 4;
  ctx.strokeStyle = "#7A6E6C";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-18, 2 + bounceY);
  ctx.quadraticCurveTo(-28, -8, -32 + balloonSway, -17);
  ctx.stroke();
  drawHeart(ctx, -32 + balloonSway, -19, 1.05, "#C86D73");

  // Cute puff-heart exhaust behind bumper
  const puffPhase = (progress * 14) % 1;
  ctx.save();
  ctx.globalAlpha = 1 - puffPhase;
  drawHeart(ctx, -22 - puffPhase * 14, 7 - puffPhase * 8, 0.45 + puffPhase * 0.35, "#E08E93");
  ctx.restore();

  ctx.save();
  ctx.translate(0, bounceY);
  ctx.rotate(tilt);

  // Roof mini suitcase
  ctx.fillStyle = "#B89588";
  ctx.strokeStyle = "#171616";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-9, -18, 15, 7, 2.5);
  ctx.fill();
  ctx.stroke();

  // Cute rounded Beetle/Mini car body
  ctx.fillStyle = "#FAF8F7";
  ctx.strokeStyle = "#171616";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-20, 6);
  ctx.lineTo(-20, -1);
  ctx.quadraticCurveTo(-18, -11, -6, -12);
  ctx.lineTo(6, -12);
  ctx.quadraticCurveTo(15, -11, 17, -2);
  ctx.quadraticCurveTo(23, -1, 23, 5);
  ctx.lineTo(23, 8);
  ctx.lineTo(-20, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rosy bottom stripe
  ctx.fillStyle = "#C86D73";
  ctx.fillRect(-19, 1.5, 41, 4);

  // Windows with cute couple silhouettes inside
  ctx.fillStyle = "#E6DCD9";
  ctx.beginPath();
  ctx.roundRect(-11, -9.5, 22, 8.5, 4);
  ctx.fill();
  ctx.strokeStyle = "#171616";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Tiny happy couple heads in window
  ctx.fillStyle = "#171616";
  ctx.beginPath();
  ctx.arc(-3, -4.5, 2.6, 0, Math.PI * 2);
  ctx.arc(5, -4.5, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Warm headlight beam
  ctx.fillStyle = "rgba(255, 219, 153, 0.55)";
  ctx.beginPath();
  ctx.moveTo(23, 1);
  ctx.lineTo(36, -5);
  ctx.lineTo(36, 8);
  ctx.closePath();
  ctx.fill();

  // Cute wheels
  [-11, 12].forEach((wx) => {
    ctx.fillStyle = "#171616";
    ctx.beginPath();
    ctx.arc(wx, 8.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FAF8F7";
    ctx.beginPath();
    ctx.arc(wx, 8.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
  ctx.restore();
}

/**
 * Adorable retro Vespa scooter with helmet rider, fluttering blush scarf,
 * headlight glow, and rising love-heart exhaust puffs!
 */
function drawCuteLovestruckScooter(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  tx: number,
  progress: number,
  scale = 1,
): void {
  const facingLeft = tx < 0;
  const bounceY = Math.abs(Math.sin(progress * Math.PI * 22)) * -3.2;
  const lean = -0.05 + Math.sin(progress * Math.PI * 22) * 0.04;

  ctx.save();
  ctx.translate(px, py - 4);
  if (facingLeft) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = "rgba(23, 22, 22, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 17, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floating heart exhaust puffs
  const puff = (progress * 16) % 1;
  ctx.save();
  ctx.globalAlpha = 1 - puff;
  drawHeart(ctx, -20 - puff * 16, 6 - puff * 10, 0.5 + puff * 0.35, "#C86D73");
  ctx.restore();

  ctx.save();
  ctx.translate(0, bounceY);
  ctx.rotate(lean);

  // Fluttering blush scarf behind rider!
  const scarfWave = Math.sin(progress * Math.PI * 20) * 3.5;
  ctx.strokeStyle = "#C86D73";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.quadraticCurveTo(-15, -13 + scarfWave, -24, -8 - scarfWave);
  ctx.stroke();

  // Cute rider body + helmet
  ctx.fillStyle = "#171616";
  ctx.beginPath();
  ctx.roundRect(-8, -11, 11, 13, 5);
  ctx.fill();

  // Retro dome helmet
  ctx.fillStyle = "#FAF8F7";
  ctx.strokeStyle = "#171616";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-1, -16, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet rosy stripe
  ctx.fillStyle = "#C86D73";
  ctx.beginPath();
  ctx.arc(-1, -16, 5.4, Math.PI * 1.15, Math.PI * 1.85);
  ctx.fill();

  // Vespa scooter curved body
  ctx.fillStyle = "#FAF8F7";
  ctx.strokeStyle = "#171616";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.quadraticCurveTo(-17, -4, -6, -3);
  ctx.lineTo(5, 3);
  ctx.lineTo(10, -8);
  ctx.lineTo(14, -8);
  ctx.quadraticCurveTo(18, 0, 15, 7);
  ctx.lineTo(-14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Seat
  ctx.fillStyle = "#C86D73";
  ctx.beginPath();
  ctx.roundRect(-13, -5, 11, 4, 2);
  ctx.fill();

  // Warm headlight beam
  ctx.fillStyle = "rgba(255, 219, 153, 0.58)";
  ctx.beginPath();
  ctx.moveTo(15, -7);
  ctx.lineTo(31, -12);
  ctx.lineTo(31, 0);
  ctx.closePath();
  ctx.fill();

  // Scooter wheels
  [-11, 12].forEach((wx) => {
    ctx.fillStyle = "#171616";
    ctx.beginPath();
    ctx.arc(wx, 8.5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FAF8F7";
    ctx.beginPath();
    ctx.arc(wx, 8.5, 1.9, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
  ctx.restore();
}

/**
 * Renders a warm editorial Google-Maps-style distance map with cute lovestruck vehicle
 * animation (Plane, Cute Car, or Cute Vespa Scooter), floating heart trails, "otw kangen"
 * micro-bubble, arrival confetti hearts, and live Haversine km odometer.
 */
export function drawEditorialFlightMap(
  ctx: CanvasRenderingContext2D,
  opts: FlightMapDrawOptions,
): void {
  const { x, y, width, height, cityA, pointA, cityB, pointB, progress } = opts;
  const vehicle: TravelVehicle = opts.vehicle ?? "plane";
  const radius = opts.radius ?? 18;
  const showHud = opts.showHud ?? true;
  const clampedP = Math.max(0, Math.min(1, progress));
  const moveT = easeInOutCubic(clampedP);

  const totalKm = calculateHaversineKm(pointA, pointB);
  const displayKm = Math.round(totalKm * easeOutCubic(clampedP));

  ctx.save();
  drawRoundedRectPath(ctx, x, y, width, height, radius);
  ctx.clip();

  // 1. Warm Editorial Google Maps Sea Background
  ctx.fillStyle = "#F6EFEF";
  ctx.fillRect(x, y, width, height);

  let lngA = pointA.lng;
  let lngB = pointB.lng;
  if (Math.abs(lngB - lngA) > 180) {
    if (lngA < 0) lngA += 360;
    else lngB += 360;
  }

  const minLngRaw = Math.min(lngA, lngB);
  const maxLngRaw = Math.max(lngA, lngB);
  const minLatRaw = Math.min(pointA.lat, pointB.lat);
  const maxLatRaw = Math.max(pointA.lat, pointB.lat);

  const minSpan = vehicle === "plane" ? 12 : 3.2;
  const spanLng = Math.max(minSpan, (maxLngRaw - minLngRaw) * 1.9);
  const spanLat = Math.max(minSpan * 0.85, (maxLatRaw - minLatRaw) * 2.1);
  const centerLng = (minLngRaw + maxLngRaw) / 2;
  const centerY = (mercatorY(minLatRaw) + mercatorY(maxLatRaw)) / 2;

  const mapAreaH = showHud ? height * 0.77 : height;
  const mapCenterX = x + width / 2;
  const mapCenterY = y + mapAreaH / 2;

  const degSpanX = spanLng;
  const radSpanY = Math.max(
    0.2,
    Math.abs(
      mercatorY(Math.min(75, maxLatRaw + spanLat * 0.25)) -
        mercatorY(Math.max(-75, minLatRaw - spanLat * 0.25)),
    ),
  );

  const scaleX = (width * 0.86) / degSpanX;
  const scaleY = (mapAreaH * 0.78) / radSpanY;
  const scale = Math.min(scaleX, scaleY * (Math.PI / 180));

  const project = (lng: number, lat: number): { px: number; py: number } => {
    let adjLng = lng;
    if (adjLng - centerLng > 180) adjLng -= 360;
    if (adjLng - centerLng < -180) adjLng += 360;
    const px = mapCenterX + (adjLng - centerLng) * scale;
    const py = mapCenterY - ((mercatorY(lat) - centerY) * 180 * scale) / Math.PI;
    return { px, py };
  };

  // 2. Subtle Google Maps Grid
  ctx.strokeStyle = "rgba(122, 110, 108, 0.11)";
  ctx.lineWidth = 1;
  const stepDeg = degSpanX > 90 ? 20 : degSpanX > 35 ? 10 : 5;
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

  // 3. Editorial Warm Landmasses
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

  // 4. Subtle Google-Maps-style city road spokes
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

  // 5. Curved Route Path (higher arc for plane, gentle road curve for car/scooter)
  const dx = ptB.px - ptA.px;
  const dy = ptB.py - ptA.py;
  const chordDist = Math.hypot(dx, dy);
  const arcLift =
    vehicle === "plane"
      ? Math.max(42, Math.min(height * 0.28, chordDist * 0.33))
      : Math.max(24, Math.min(height * 0.16, chordDist * 0.18));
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

  // Planned route dashed guide
  ctx.save();
  ctx.setLineDash(vehicle === "plane" ? [5, 6] : [8, 5]);
  ctx.strokeStyle = "rgba(23, 22, 22, 0.2)";
  ctx.lineWidth = vehicle === "plane" ? 2 : 3.2;
  ctx.beginPath();
  ctx.moveTo(ptA.px, ptA.py);
  ctx.quadraticCurveTo(ctrlX, ctrlY, ptB.px, ptB.py);
  ctx.stroke();
  ctx.restore();

  // Active traveled rose line + cute tiny floating hearts along the trail!
  const steps = Math.max(2, Math.round(moveT * 48));
  ctx.save();
  ctx.strokeStyle = "#C86D73";
  ctx.lineWidth = vehicle === "plane" ? 2.6 : 3.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(moveT, i / 48);
    const q = evalQuad(t);
    if (i === 0) ctx.moveTo(q.px, q.py);
    else ctx.lineTo(q.px, q.py);
  }
  ctx.stroke();
  ctx.restore();

  // Trailing lovestruck micro-hearts behind the vehicle
  for (let hIdx = 1; hIdx <= 3; hIdx++) {
    const trailT = moveT - hIdx * 0.085;
    if (trailT > 0.03) {
      const hPos = evalQuad(trailT);
      ctx.save();
      ctx.globalAlpha = Math.max(0.18, 0.72 - hIdx * 0.18);
      drawHeart(ctx, hPos.px, hPos.py - 8 - hIdx * 2, 0.52 - hIdx * 0.06, "#C86D73");
      ctx.restore();
    }
  }

  // 6. Departure & Arrival Pulse + Lovestruck Confetti Hearts on Arrival!
  if (clampedP > 0.02) {
    const pulseA = (clampedP * 3) % 1;
    ctx.strokeStyle = `rgba(23, 22, 22, ${0.32 * (1 - pulseA)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ptA.px, ptA.py, 6 + pulseA * 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (clampedP > 0.8) {
    const burst = Math.min(1, (clampedP - 0.8) / 0.2);
    ctx.strokeStyle = `rgba(200, 109, 115, ${0.65 * (1 - burst)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ptB.px, ptB.py, 8 + burst * 32, 0, Math.PI * 2);
    ctx.stroke();

    // Cute heart burst when arriving at partner's city!
    for (let k = 0; k < 6; k++) {
      const angle = (k * Math.PI * 2) / 6 - Math.PI / 2;
      const dist = 12 + burst * 28;
      ctx.save();
      ctx.globalAlpha = 1 - burst * 0.7;
      drawHeart(
        ctx,
        ptB.px + Math.cos(angle) * dist,
        ptB.py - 12 + Math.sin(angle) * dist,
        0.58,
        k % 2 === 0 ? "#C86D73" : "#171616",
      );
      ctx.restore();
    }
  }

  drawGoogleMapPin(ctx, ptA.px, ptA.py, "#171616", 0.94);
  drawGoogleMapPin(ctx, ptB.px, ptB.py, "#C86D73", 0.94);

  const drawCityTag = (px: number, py: number, label: string) => {
    ctx.save();
    ctx.font = '600 11.5px "JetBrains Mono", ui-monospace, monospace';
    const textW = ctx.measureText(label).width;
    const tagW = textW + 16;
    const tagH = 22;
    const tx = Math.max(x + 10, Math.min(x + width - tagW - 10, px - tagW / 2));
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

  drawCityTag(ptA.px, ptA.py, cityA.toUpperCase());
  drawCityTag(ptB.px, ptB.py, cityB.toUpperCase());

  // 7. Animated Vehicle (Plane, Cute Car, or Cute Vespa Scooter) + Lovestruck Speech Bubble!
  const vPos = evalQuad(moveT);
  const heading = Math.atan2(vPos.ty, vPos.tx);
  const vScale = width < 420 ? 0.85 : 1.1;

  if (vehicle === "car") {
    drawCuteLovestruckCar(ctx, vPos.px, vPos.py, vPos.tx, clampedP, vScale);
  } else if (vehicle === "scooter") {
    drawCuteLovestruckScooter(ctx, vPos.px, vPos.py, vPos.tx, clampedP, vScale);
  } else {
    drawAirplane(ctx, vPos.px, vPos.py, heading, vScale);
  }

  // Adorable lovestruck micro speech bubble floating above vehicle!
  if (clampedP > 0.12 && clampedP < 0.96) {
    const bubbleText =
      clampedP < 0.45
        ? vehicle === "scooter"
          ? "otw motoran ♥"
          : vehicle === "car"
            ? "otw jemput ♥"
            : "otw kangen ♥"
        : clampedP < 0.78
          ? "tunggu aku ya!"
          : "almost there ♥";
    ctx.save();
    ctx.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif';
    const bw = ctx.measureText(bubbleText).width + 16;
    const bh = 20;
    const bx = Math.max(x + 12, Math.min(x + width - bw - 12, vPos.px - bw / 2));
    const by = Math.max(y + 44, vPos.py - 36);
    drawRoundedRectPath(ctx, bx, by, bw, bh, 10);
    ctx.fillStyle = "#171616";
    ctx.fill();
    ctx.fillStyle = "#FAF8F7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bubbleText, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  }

  // 8. Top-Left Map Badge + North Compass
  ctx.save();
  const modeBadge =
    vehicle === "scooter"
      ? "MAP ROUTE · MOTORAN ♥"
      : vehicle === "car"
        ? "MAP ROUTE · ROADTRIP ♥"
        : "MAP ROUTE · LIVE FLIGHT";
  drawRoundedRectPath(ctx, x + 14, y + 14, 168, 24, 12);
  ctx.fillStyle = "rgba(250, 248, 247, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(23, 22, 22, 0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#7A6E6C";
  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(modeBadge, x + 24, y + 26.5);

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
    const hudH = Math.max(76, height * 0.23);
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
    const sym = getVehicleSymbol(vehicle);

    ctx.fillStyle = "#7A6E6C";
    ctx.font = '600 11.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      `${codeA}  ${sym}  ${codeB}  ·  ${estimateTravelDuration(totalKm, vehicle).toUpperCase()}`,
      x + 18,
      hudY + 13,
    );

    ctx.fillStyle = "#171616";
    ctx.font = `900 ${width < 420 ? 30 : 38}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.fillText(formatDistanceKm(displayKm), x + 18, hudY + 32);

    ctx.fillStyle = "#7A6E6C";
    ctx.textAlign = "right";
    ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText("DISTANCE APART", x + width - 18, hudY + 14);
    ctx.fillStyle = "#C86D73";
    ctx.font = '700 12px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${Math.round(clampedP * 100)}% OTW ♥`, x + width - 18, hudY + 46);
  }

  drawRoundedRectPath(ctx, x + 0.5, y + 0.5, width - 1, height - 1, radius);
  ctx.strokeStyle = "rgba(23, 22, 22, 0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}
