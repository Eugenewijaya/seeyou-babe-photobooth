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
  /** Show bottom Google/Apple Maps Directions sheet overlay inside the map card */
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

/** Authentic Google Maps teardrop pin with crisp white rim & heart center */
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

  // Crisp drop shadow
  ctx.fillStyle = "rgba(30, 36, 48, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 8.5, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-12, -11, -14.5, -26, 0, -26);
  ctx.bezierCurveTo(14.5, -26, 12, -11, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Inner crisp white circle + micro heart
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(0, -15, 5.4, 0, Math.PI * 2);
  ctx.fill();
  drawHeart(ctx, 0, -13.8, 0.42, color);
  ctx.restore();
}

/** Playful Google-Maps-style highway shield badge (e.g. "88", "AH1", "C3") */
function drawHighwayShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  code: string,
  isExpress = false,
): void {
  ctx.save();
  ctx.font = '700 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
  const tw = Math.max(18, ctx.measureText(code).width + 10);
  const th = 15;
  drawRoundedRectPath(ctx, cx - tw / 2, cy - th / 2, tw, th, 4);
  ctx.fillStyle = isExpress ? "#FFFDF5" : "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = isExpress ? "#D49B2A" : "#8E96A4";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = "#2F3744";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(code, cx, cy + 0.5);
  ctx.restore();
}

/** Playful cute airplane with bouncy altitude shadow & rosy heart wing decal */
function drawAirplane(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  angleRad: number,
  progress: number,
  scale = 1,
): void {
  const bob = Math.sin(progress * Math.PI * 10) * 1.8;
  const bank = Math.sin(progress * Math.PI * 10) * 0.05;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(angleRad + bank);
  ctx.scale(scale, scale);

  // Altitude ground shadow
  ctx.save();
  ctx.translate(5, 13);
  ctx.fillStyle = "rgba(26, 115, 232, 0.22)";
  ctx.beginPath();
  ctx.moveTo(19, 0);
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

  // Crisp bright white jet with dark ink outline (pops over Google Maps blue & green!)
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#1E2430";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.quadraticCurveTo(13, -4, 3.5, -3.8);
  ctx.lineTo(-7, -19);
  ctx.lineTo(-11.5, -19);
  ctx.lineTo(-6, -3.4);
  ctx.lineTo(-14.5, -3.2);
  ctx.lineTo(-18.5, -8.5);
  ctx.lineTo(-21, -8.5);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-21, 8.5);
  ctx.lineTo(-18.5, 8.5);
  ctx.lineTo(-14.5, 3.2);
  ctx.lineTo(-6, 3.4);
  ctx.lineTo(-11.5, 19);
  ctx.lineTo(-7, 19);
  ctx.lineTo(3.5, 3.8);
  ctx.quadraticCurveTo(13, 4, 20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute coral heart decal on fuselage
  drawHeart(ctx, 2, 0.5, 0.42, "#FF4D6D");
  ctx.restore();
}

/**
 * Adorable retro lovestruck coral-red car with elastic squash-and-stretch bounce,
 * sunny yellow suitcase, trailing heart balloon, and puffing pink hearts!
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
  const bouncePhase = Math.abs(Math.sin(progress * Math.PI * 16));
  const bounceY = bouncePhase * -3.6;
  const squashX = 1 + (1 - bouncePhase) * 0.04;
  const stretchY = 1 + bouncePhase * 0.05;
  const tilt = Math.sin(progress * Math.PI * 16) * 0.06;

  ctx.save();
  ctx.translate(px, py - 4);
  if (facingLeft) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = "rgba(30, 36, 48, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 13, 21 - bouncePhase * 2, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trailing floating heart balloon
  const balloonSway = Math.sin(progress * Math.PI * 10) * 4.5;
  ctx.strokeStyle = "#1E2430";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-19, 2 + bounceY);
  ctx.quadraticCurveTo(-29, -9, -34 + balloonSway, -19);
  ctx.stroke();
  drawHeart(ctx, -34 + balloonSway, -21, 1.2, "#FF4D6D");

  // Cute puff-heart exhaust behind bumper
  const puffPhase = (progress * 14) % 1;
  ctx.save();
  ctx.globalAlpha = 1 - puffPhase;
  drawHeart(ctx, -24 - puffPhase * 15, 7 - puffPhase * 9, 0.5 + puffPhase * 0.35, "#FF758F");
  ctx.restore();

  ctx.save();
  ctx.translate(0, bounceY);
  ctx.rotate(tilt);
  ctx.scale(squashX, stretchY);

  // Sunny butter-yellow roof suitcase
  ctx.fillStyle = "#FFD86B";
  ctx.strokeStyle = "#1E2430";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-10, -19, 16, 7.5, 3);
  ctx.fill();
  ctx.stroke();

  // Vibrant coral-red cute Beetle/Mini car body
  ctx.fillStyle = "#FF5C77";
  ctx.beginPath();
  ctx.moveTo(-21, 8);
  ctx.lineTo(-21, 1);
  ctx.quadraticCurveTo(-19, -5, -13, -6);
  ctx.quadraticCurveTo(-10, -13, 0, -13);
  ctx.quadraticCurveTo(9, -13, 12, -5);
  ctx.quadraticCurveTo(21, -4, 22, 2);
  ctx.lineTo(22, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream glass cabin window + cute blushing driver eyes
  ctx.fillStyle = "#FFF8EE";
  ctx.beginPath();
  ctx.roundRect(-10, -10.5, 19, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#1E2430";
  ctx.beginPath();
  ctx.arc(-3, -6.6, 2.3, 0, Math.PI * 2);
  ctx.arc(4.5, -6.6, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Warm glowing headlight
  ctx.fillStyle = "#FFE58F";
  ctx.beginPath();
  ctx.arc(21.5, 3, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute wheels
  [-12, 12].forEach((wx) => {
    ctx.fillStyle = "#1E2430";
    ctx.beginPath();
    ctx.arc(wx, 9, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(wx, 9, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
  ctx.restore();
}

/**
 * Adorable mint retro Vespa scooter with yellow helmet rider, fluttering coral scarf,
 * elastic hop, and floating pink love puffs!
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
  const bouncePhase = Math.abs(Math.sin(progress * Math.PI * 20));
  const bounceY = bouncePhase * -3.5;
  const tilt = Math.sin(progress * Math.PI * 20) * 0.06;

  ctx.save();
  ctx.translate(px, py - 4);
  if (facingLeft) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(30, 36, 48, 0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 13, 18, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering hearts behind scooter
  const puffPhase = (progress * 16) % 1;
  ctx.save();
  ctx.globalAlpha = 1 - puffPhase;
  drawHeart(ctx, -22 - puffPhase * 15, 2 - puffPhase * 10, 0.48 + puffPhase * 0.32, "#FF4D6D");
  ctx.restore();

  ctx.save();
  ctx.translate(0, bounceY);
  ctx.rotate(tilt);

  // Fluttering coral scarf in the wind
  const scarfWave = Math.sin(progress * Math.PI * 16) * 3.5;
  ctx.strokeStyle = "#FF4D6D";
  ctx.lineWidth = 3.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.quadraticCurveTo(-15, -13 + scarfWave, -24, -8 - scarfWave * 0.6);
  ctx.stroke();

  // Rider jacket + sunny yellow helmet
  ctx.fillStyle = "#1E2430";
  ctx.beginPath();
  ctx.roundRect(-8, -11, 11, 13, 5);
  ctx.fill();

  ctx.fillStyle = "#FFD86B";
  ctx.strokeStyle = "#1E2430";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-1, -16, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vibrant mint Vespa body
  ctx.fillStyle = "#2CC990";
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.quadraticCurveTo(-16, -2, -5, -1);
  ctx.lineTo(6, 5);
  ctx.lineTo(10, -8);
  ctx.lineTo(14.5, -8);
  ctx.quadraticCurveTo(20, 0, 16, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coral saddle
  ctx.fillStyle = "#FF5C77";
  ctx.beginPath();
  ctx.roundRect(-13, -3.5, 12, 4.5, 2.2);
  ctx.fill();
  ctx.stroke();

  // Wheels
  [-10, 12].forEach((wx) => {
    ctx.fillStyle = "#1E2430";
    ctx.beginPath();
    ctx.arc(wx, 10, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(wx, 10, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
  ctx.restore();
}

/**
 * Renders an authentic, playful, non-stiff Google Maps / Apple Maps animated distance card
 * featuring pastel green parks, white & golden-yellow road networks, highway shields,
 * Google Maps blue navigation route, red teardrop pins, bouncy cute vehicle + speech bubble,
 * and a crisp white Google/Apple Maps Bottom Sheet with Directions pill!
 */
export function drawEditorialFlightMap(
  ctx: CanvasRenderingContext2D,
  opts: FlightMapDrawOptions,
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
    progress,
    vehicle = "plane",
    radius = 22,
    showHud = true,
  } = opts;

  const clampedP = Math.max(0, Math.min(1, progress));
  const moveT = easeInOutCubic(clampedP);
  const totalKm = calculateHaversineKm(pointA, pointB);
  const displayKm = Math.round(totalKm * easeOutCubic(Math.min(1, clampedP * 1.1)));

  let lngA = pointA.lng;
  let lngB = pointB.lng;
  if (Math.abs(lngB - lngA) > 180) {
    if (lngA < lngB) lngA += 360;
    else lngB += 360;
  }

  const centerLng = (lngA + lngB) / 2;
  const yA = mercatorY(pointA.lat);
  const yB = mercatorY(pointB.lat);
  const centerMY = (yA + yB) / 2;

  const spanLng = Math.max(18, Math.abs(lngB - lngA) * 2.15);
  const spanMY = Math.max(0.32, Math.abs(yB - yA) * 2.35);

  const hudH = showHud ? Math.max(92, Math.min(126, height * 0.25)) : 0;
  const mapAreaH = height - hudH;

  const scaleX = width / ((spanLng * Math.PI) / 180);
  const scaleY = mapAreaH / spanMY;
  const mapScale = Math.min(scaleX, scaleY);

  const project = (lng: number, lat: number) => {
    const px = x + width / 2 + (((lng - centerLng) * Math.PI) / 180) * mapScale;
    const py = y + mapAreaH * 0.54 - (mercatorY(lat) - centerMY) * mapScale;
    return { px, py };
  };

  ctx.save();
  drawRoundedRectPath(ctx, x, y, width, height, radius);
  ctx.clip();

  // 1. Authentic Google Maps Sky-Blue Ocean Canvas (#AADAFF)
  const seaGrad = ctx.createLinearGradient(x, y, x, y + mapAreaH);
  seaGrad.addColorStop(0, "#A3D6FF");
  seaGrad.addColorStop(1, "#BCE2FF");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(x, y, width, height);

  // Subtle decorative ocean wave contour rings
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1;
  const stepDeg = spanLng > 80 ? 20 : spanLng > 30 ? 10 : 5;
  for (let gLng = -180; gLng <= 360; gLng += stepDeg) {
    const p = project(gLng, 0);
    if (p.px >= x - 10 && p.px <= x + width + 10) {
      ctx.beginPath();
      ctx.moveTo(p.px, y);
      ctx.lineTo(p.px, y + mapAreaH);
      ctx.stroke();
    }
  }

  // 2. Authentic Google Maps Landmasses (#F2EFE9) + Lush Green National Park Zones (#CBE8B6)
  ctx.fillStyle = "#F2EFE9";
  ctx.strokeStyle = "#89C1E8";
  ctx.lineWidth = 1.6;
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

  // 3. Local Google/Apple Maps Urban Detail Patches around City A & City B
  // Lush pastel park polygons + crisp white secondary streets + yellow expressways + highway shields!
  const drawCityMapMicroDetails = (pt: { px: number; py: number }, seed: number, shieldA: string, shieldB: string) => {
    ctx.save();
    // Soft green park blobs near each city (like Bukhansan / urban parks in Reference 5!)
    ctx.fillStyle = "rgba(184, 224, 156, 0.72)";
    ctx.beginPath();
    ctx.ellipse(pt.px - 28 * seed, pt.py - 22, 34, 20, 0.35 * seed, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(202, 234, 176, 0.65)";
    ctx.beginPath();
    ctx.ellipse(pt.px + 34 * seed, pt.py + 14, 28, 16, -0.3 * seed, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white urban street web
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 2.1;
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7 + seed * 0.25;
      const len = 36 + (i % 3) * 18;
      ctx.beginPath();
      ctx.moveTo(pt.px, pt.py);
      ctx.quadraticCurveTo(
        pt.px + Math.cos(a + 0.18) * (len * 0.55),
        pt.py + Math.sin(a + 0.18) * (len * 0.55),
        pt.px + Math.cos(a) * len,
        pt.py + Math.sin(a) * len,
      );
      ctx.stroke();
    }

    // Golden-yellow Google Maps ring highway / expressway
    ctx.strokeStyle = "#E4B84A";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 28, seed * 0.2, seed * 0.2 + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = "#FDE293";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Cute highway shield badges (just like Reference 5!)
    drawHighwayShield(ctx, pt.px - 36 * seed, pt.py - 8, shieldA, true);
    drawHighwayShield(ctx, pt.px + 32 * seed, pt.py - 24, shieldB, false);
    ctx.restore();
  };

  drawCityMapMicroDetails(ptA, 1, "AH1", "88");
  drawCityMapMicroDetails(ptB, -1, "C3", "30");

  // 4. Curved Route Path (Google Maps Signature Blue Navigation Polyline!)
  const dx = ptB.px - ptA.px;
  const dy = ptB.py - ptA.py;
  const chordDist = Math.hypot(dx, dy);
  const arcLift =
    vehicle === "plane"
      ? Math.max(44, Math.min(mapAreaH * 0.29, chordDist * 0.34))
      : Math.max(26, Math.min(mapAreaH * 0.18, chordDist * 0.2));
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

  // Remaining route: light Google-blue dashed guide with white halo
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = vehicle === "plane" ? 5.5 : 7.5;
  ctx.setLineDash([7, 7]);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ptA.px, ptA.py);
  ctx.quadraticCurveTo(ctrlX, ctrlY, ptB.px, ptB.py);
  ctx.stroke();

  ctx.strokeStyle = "rgba(66, 133, 244, 0.45)";
  ctx.lineWidth = vehicle === "plane" ? 3.2 : 4.6;
  ctx.stroke();
  ctx.restore();

  // Active Google Maps Blue Navigation Route (#1A73E8) with crisp white casing!
  const steps = Math.max(2, Math.round(moveT * 52));
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(moveT, i / 52);
    const q = evalQuad(t);
    if (i === 0) ctx.moveTo(q.px, q.py);
    else ctx.lineTo(q.px, q.py);
  }
  // White navigation casing
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = vehicle === "plane" ? 8.5 : 10;
  ctx.stroke();
  // Google Maps vivid navigation blue core
  ctx.strokeStyle = "#1A73E8";
  ctx.lineWidth = vehicle === "plane" ? 4.8 : 6;
  ctx.stroke();
  ctx.restore();

  // Playful floating coral micro-hearts popping along the blue trail
  for (let hIdx = 1; hIdx <= 3; hIdx++) {
    const trailT = moveT - hIdx * 0.085;
    if (trailT > 0.03) {
      const hPos = evalQuad(trailT);
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, 0.88 - hIdx * 0.2);
      drawHeart(ctx, hPos.px, hPos.py - 10 - hIdx * 2, 0.58 - hIdx * 0.07, "#FF4D6D");
      ctx.restore();
    }
  }

  // 5. Departure Blue GPS Dot Pulse + Arrival Heart Confetti Celebration!
  if (clampedP > 0.02) {
    const pulseA = (clampedP * 3) % 1;
    ctx.fillStyle = `rgba(26, 115, 232, ${0.24 * (1 - pulseA)})`;
    ctx.beginPath();
    ctx.arc(ptA.px, ptA.py, 8 + pulseA * 22, 0, Math.PI * 2);
    ctx.fill();
  }
  if (clampedP > 0.8) {
    const burst = Math.min(1, (clampedP - 0.8) / 0.2);
    ctx.strokeStyle = `rgba(255, 77, 109, ${0.75 * (1 - burst)})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(ptB.px, ptB.py, 8 + burst * 34, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 6; k++) {
      const angle = (k * Math.PI * 2) / 6 - Math.PI / 2;
      const dist = 14 + burst * 30;
      ctx.save();
      ctx.globalAlpha = 1 - burst * 0.65;
      drawHeart(
        ctx,
        ptB.px + Math.cos(angle) * dist,
        ptB.py - 14 + Math.sin(angle) * dist,
        0.65,
        k % 2 === 0 ? "#FF4D6D" : "#FFD86B",
      );
      ctx.restore();
    }
  }

  // Origin: Google Maps Blue/Dark Pin, Destination: Classic Google Maps Red Teardrop Pin!
  drawGoogleMapPin(ctx, ptA.px, ptA.py, "#1A73E8", 0.96);
  drawGoogleMapPin(ctx, ptB.px, ptB.py, "#EA4335", 1.04);

  // Crisp Google Maps City Labels with White Text Halo + Airport Code
  const drawGoogleCityLabel = (px: number, py: number, label: string, code: string) => {
    ctx.save();
    const text = label.trim();
    ctx.font = '800 13.5px "Plus Jakarta Sans", system-ui, sans-serif';
    const textW = ctx.measureText(text).width;
    const lx = Math.max(x + textW / 2 + 12, Math.min(x + width - textW / 2 - 12, px));
    const ly = Math.min(y + mapAreaH - 22, py + 17);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.strokeText(text, lx, ly);
    ctx.fillStyle = "#1E2430";
    ctx.fillText(text, lx, ly);

    // Subtle airport micro tag
    ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
    ctx.lineWidth = 3.2;
    ctx.strokeText(`✈ ${code}`, lx, ly + 13);
    ctx.fillStyle = "#1A73E8";
    ctx.fillText(`✈ ${code}`, lx, ly + 13);
    ctx.restore();
  };

  drawGoogleCityLabel(ptA.px, ptA.py, cityA, getCityAirportCode(cityA));
  drawGoogleCityLabel(ptB.px, ptB.py, cityB, getCityAirportCode(cityB));

  // 6. Bouncy Cute Animated Vehicle + Playful Speech Bubble!
  const vPos = evalQuad(moveT);
  const heading = Math.atan2(vPos.ty, vPos.tx);
  const vScale = width < 420 ? 0.92 : 1.15;

  if (vehicle === "car") {
    drawCuteLovestruckCar(ctx, vPos.px, vPos.py, vPos.tx, clampedP, vScale);
  } else if (vehicle === "scooter") {
    drawCuteLovestruckScooter(ctx, vPos.px, vPos.py, vPos.tx, clampedP, vScale);
  } else {
    drawAirplane(ctx, vPos.px, vPos.py, heading, clampedP, vScale);
  }

  // Cute glossy white iOS-style speech bubble floating gently above vehicle
  if (clampedP > 0.1 && clampedP < 0.96) {
    const bubbleText =
      clampedP < 0.45
        ? vehicle === "scooter"
          ? "otw motoran ♥"
          : vehicle === "car"
            ? "otw jemput ayang ♥"
            : "otw kangen ♥"
        : clampedP < 0.78
          ? "tunggu aku ya! ♥"
          : "bentar lagi nyampe ♥";
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    const bw = ctx.measureText(bubbleText).width + 18;
    const bh = 23;
    const bx = Math.max(x + 12, Math.min(x + width - bw - 12, vPos.px - bw / 2));
    const by = Math.max(y + 52, vPos.py - 40);

    ctx.shadowColor = "rgba(30, 36, 48, 0.16)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    drawRoundedRectPath(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#1E2430";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = "#1E2430";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bubbleText, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.restore();
  }

  // 7. Authentic Floating Google/Apple Maps Search Bar Pill (Top) + Zoom Controls!
  ctx.save();
  const barW = Math.min(width - 78, 286);
  const barH = 30;
  const barX = x + 14;
  const barY = y + 14;
  ctx.shadowColor = "rgba(30, 36, 48, 0.14)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  drawRoundedRectPath(ctx, barX, barY, barW, barH, 15);
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(30, 36, 48, 0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const sym = getVehicleSymbol(vehicle);
  ctx.fillStyle = "#1A73E8";
  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("🔍", barX + 10, barY + barH / 2 + 0.5);

  ctx.fillStyle = "#1E2430";
  ctx.font = '700 11.5px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${cityA} ${sym} ${cityB}`, barX + 30, barY + barH / 2 + 0.5, barW - 42);

  // Right-side Maps compass button
  ctx.shadowColor = "rgba(30, 36, 48, 0.14)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.beginPath();
  ctx.arc(x + width - 28, barY + 15, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  ctx.fillStyle = "#EA4335";
  ctx.textAlign = "center";
  ctx.font = '800 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText("N", x + width - 28, barY + 15.5);
  ctx.restore();

  // 8. Authentic Google / Apple Maps White Bottom Sheet Card (Matches Reference 5!)
  if (showHud) {
    const hudY = y + height - hudH;
    ctx.save();
    ctx.shadowColor = "rgba(30, 36, 48, 0.16)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = -4;
    ctx.fillStyle = "#FFFFFF";
    drawRoundedRectPath(ctx, x, hudY - 6, width, hudH + 10, 18);
    ctx.fill();
    ctx.shadowColor = "transparent";

    // Subtle sheet grabber pill at top center
    drawRoundedRectPath(ctx, x + width / 2 - 18, hudY + 3, 36, 4, 2);
    ctx.fillStyle = "#D4DAE3";
    ctx.fill();

    const padX = 18;
    const titleY = hudY + 24;

    // Left: City Pair Title + Live KM
    ctx.fillStyle = "#1E2430";
    ctx.font = `800 ${width < 420 ? 17 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${cityA} ↔ ${cityB}`, x + padX, titleY, width * 0.56);

    // Right: Authentic Google Blue "Directions" Pill Button (#1A73E8)
    const btnW = width < 420 ? 106 : 126;
    const btnH = 28;
    const btnX = x + width - padX - btnW;
    const btnY = titleY - btnH / 2;
    drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 10);
    ctx.fillStyle = "#1A73E8";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${width < 420 ? 11 : 12}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(`↱ OTW ${Math.round(clampedP * 100)}%`, btnX + btnW / 2, btnY + btnH / 2 + 0.5);

    // Subtle divider line
    const metricsY = hudY + Math.max(46, hudH * 0.5);
    ctx.strokeStyle = "#ECEFF4";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + padX, metricsY - 6);
    ctx.lineTo(x + width - padX, metricsY - 6);
    ctx.stroke();

    // 3-Column Metrics Row (DISTANCE · EST. TIME · MODE) just like Reference 5!
    const colW = (width - padX * 2) / 3;
    const metrics = [
      { label: "DISTANCE", val: formatDistanceKm(displayKm), color: "#1E2430" },
      { label: "EST. TIME", val: estimateTravelDuration(totalKm, vehicle), color: "#1E2430" },
      {
        label: "MODE",
        val: vehicle === "car" ? "🚗 Mobil" : vehicle === "scooter" ? "🛵 Vespa" : "✈ Pesawat",
        color: "#1A73E8",
      },
    ];
    metrics.forEach((m, i) => {
      const mx = x + padX + i * colW;
      ctx.textAlign = "left";
      ctx.fillStyle = "#7B8594";
      ctx.font = '700 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(m.label, mx, metricsY + 5);

      ctx.fillStyle = m.color;
      ctx.font = `800 ${width < 420 ? 13 : 15}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(m.val, mx, metricsY + 22, colW - 6);
    });

    ctx.restore();
  }

  // Crisp Milo-Doodle outer border
  drawRoundedRectPath(ctx, x + 1, y + 1, width - 2, height - 2, radius);
  ctx.strokeStyle = "#1E2430";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.restore();
}
