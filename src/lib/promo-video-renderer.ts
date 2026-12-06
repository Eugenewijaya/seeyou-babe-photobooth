import { BRAND } from "@/config/brand";
import { drawEditorialFlightMap } from "@/lib/flight-map-renderer";

export const PROMO_DURATION_SEC = 30.0;
export type PromoAspect = "9:16" | "16:9";

interface RealPoseCache {
  left: Array<HTMLImageElement | null>;
  right: Array<HTMLImageElement | null>;
  started: boolean;
}

const realPoseCache: RealPoseCache = {
  left: [null, null, null],
  right: [null, null, null],
  started: false,
};

function ensureRealPosesLoaded(): void {
  if (realPoseCache.started || typeof window === "undefined") return;
  realPoseCache.started = true;
  for (let i = 0; i < 3; i++) {
    const imgL = new Image();
    imgL.crossOrigin = "anonymous";
    imgL.src = `/promo-poses/boy-pose-${i + 1}.jpg`;
    imgL.onload = () => {
      realPoseCache.left[i] = imgL;
    };

    const imgR = new Image();
    imgR.crossOrigin = "anonymous";
    imgR.src = `/promo-poses/girl-pose-${i + 1}.jpg`;
    imgR.onload = () => {
      realPoseCache.right[i] = imgR;
    };
  }
}

function drawCoverPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  alignX: "left" | "center" | "right" = "center",
): void {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  if (!sw || !sh) return;
  const srcRatio = sw / sh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let cw = sw;
  let ch = sh;
  if (srcRatio > dstRatio) {
    cw = sh * dstRatio;
    sx = alignX === "left" ? 0 : alignX === "right" ? sw - cw : (sw - cw) / 2;
  } else {
    ch = sw / dstRatio;
    sy = (sh - ch) / 2;
  }
  ctx.drawImage(img, sx, sy, cw, ch, dx, dy, dw, dh);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutQuint(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) ** 5;
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rotRad = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotRad);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.42;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  bg: string,
  text: string,
  textColor: string,
  borderColor?: string,
  fontSize = 16,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.fillStyle = textColor;
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

/**
 * Draws an animated 2x3 real-photo split-strip (cowok left, cewek right) directly on the promo canvas.
 */
function drawDemoStrip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  stripW: number,
  leftCount: number,
  rightCount: number,
  activeRow: number | null,
  activeSide: "left" | "right",
  countdown: number | null,
  flashAlpha: number,
): void {
  ensureRealPosesLoaded();
  const pad = stripW * 0.045;
  const rowGap = stripW * 0.028;
  const halfW = (stripW - pad * 2) / 2;
  const rowH = halfW * 1.06;
  const footerH = stripW * 0.14;
  const stripH = pad + rowH * 3 + rowGap * 2 + footerH;
  const x = cx - stripW / 2;
  const y = cy - stripH / 2;

  ctx.save();
  ctx.shadowColor = "rgba(45, 28, 26, 0.22)";
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#FAF8F7";
  ctx.fillRect(x, y, stripW, stripH);
  ctx.restore();

  for (let r = 0; r < 3; r++) {
    const ry = y + pad + r * (rowH + rowGap);
    ctx.fillStyle = "#1B222A";
    ctx.fillRect(x + pad, ry, halfW * 2, rowH);

    // Left cell (Cowok)
    if (r < leftCount || (activeRow === r && activeSide === "left")) {
      const imgL = realPoseCache.left[r];
      if (imgL) {
        drawCoverPhoto(ctx, imgL, x + pad, ry, halfW, rowH, r === 0 ? "right" : "center");
      }
    }

    // Right cell (Cewek)
    if (r < rightCount || (activeRow === r && activeSide === "right")) {
      const imgR = realPoseCache.right[r];
      if (imgR) {
        drawCoverPhoto(ctx, imgR, x + pad + halfW, ry, halfW, rowH, r === 0 ? "left" : "center");
      }
    } else if (r === 0 && leftCount <= 3 && rightCount === 0) {
      ctx.fillStyle = "#A69B99";
      ctx.font = `500 ${Math.round(stripW * 0.038)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("their half", x + pad + halfW * 2 - 8, ry + rowH - 6);
    }

    // Countdown & shutter flash on active row
    if (activeRow === r && countdown !== null) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 ${Math.round(stripW * 0.22)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(countdown), x + pad + halfW, ry + rowH / 2);
    }
    if (activeRow === r && flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
      ctx.fillRect(x + pad, ry, halfW * 2, rowH);
    }
  }

  ctx.fillStyle = "#7A6E6C";
  ctx.font = `500 ${Math.round(stripW * 0.032)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(`${BRAND.shortMark} ★`, x + pad, y + stripH - footerH * 0.45);
  ctx.textAlign = "right";
  ctx.fillText("JKT ✈ TYO · 5,784 KM", x + stripW - pad, y + stripH - footerH * 0.45);
}

/**
 * 30.0-Second Official Web-Based Brand & Marketing Promo Video Renderer
 */
export function drawPromoVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
): void {
  const isVertical = h > w;
  const t = Math.max(0, Math.min(PROMO_DURATION_SEC, timeSec));

  // Base Warm Rosy-Cream Editorial Canvas
  ctx.fillStyle = "#F3E8E6";
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural editorial margin frame
  ctx.strokeStyle = "rgba(23, 22, 22, 0.07)";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Top micro brand bar + progress line (clean brand only)
  ctx.fillStyle = "#7A6E6C";
  ctx.font = `500 ${isVertical ? 15 : 14}px "JetBrains Mono", monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(BRAND.wordmark, 44, 52);
  ctx.textAlign = "right";
  ctx.fillText("LDR EDITION ♥", w - 44, 52);

  // Subtle top progress bar
  ctx.fillStyle = "rgba(23, 22, 22, 0.12)";
  ctx.fillRect(44, 72, w - 88, 2);
  ctx.fillStyle = "#171616";
  ctx.fillRect(44, 72, (w - 88) * (t / PROMO_DURATION_SEC), 2);

  // ================= SCENE 1 (0.0s - 4.2s): EMOTIONAL HOOK =================
  if (t < 4.2) {
    const fadeOut = t > 3.6 ? 1 - easeOutQuint((t - 3.6) / 0.6) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;

    const e1 = easeOutQuint(t / 0.75);
    const e2 = easeOutQuint((t - 1.35) / 0.85);
    const starScale = easeOutQuint(t / 0.9);

    ctx.fillStyle = "#171616";
    drawStar(ctx, w / 2, h * 0.31, (isVertical ? 26 : 24) * starScale, t * 0.35);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${isVertical ? 88 : 96}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.fillStyle = "#171616";
    ctx.globalAlpha = fadeOut * e1;
    ctx.fillText("MILES APART?", w / 2, h * 0.44 + (1 - e1) * 32);

    ctx.globalAlpha = fadeOut * e2;
    ctx.fillStyle = "#C86D73";
    ctx.font = `900 ${isVertical ? 76 : 86}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.fillText("STILL IN THE", w / 2, h * 0.56 + (1 - e2) * 28);
    ctx.fillStyle = "#171616";
    ctx.fillText("SAME FRAME.", w / 2, h * 0.65 + (1 - e2) * 28);

    ctx.globalAlpha = fadeOut * easeOutQuint((t - 2.1) / 0.7);
    drawPill(
      ctx,
      w / 2,
      h * 0.78,
      isVertical ? 340 : 360,
      46,
      "#FAF8F7",
      "A NEW VIRTUAL DATE FOR LDR COUPLES",
      "#473F3E",
      "rgba(23,22,22,0.18)",
      13,
    );

    ctx.restore();
  }

  // ================= SCENE 2 (4.2s - 9.0s): PROBLEM -> SOLUTION =================
  else if (t < 9.0) {
    const local = t - 4.2;
    const fadeOut = local > 4.2 ? 1 - easeOutQuint((local - 4.2) / 0.6) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;

    const eSplit = easeOutQuint(local / 0.8);
    const cardW = isVertical ? w - 108 : 360;
    const cardH = isVertical ? 112 : 136;

    // Two timezone cards drifting closer
    const card1X = isVertical ? w / 2 : w * 0.29 + eSplit * 22;
    const card1Y = isVertical ? h * 0.25 : h * 0.34;
    const card2X = isVertical ? w / 2 : w * 0.71 - eSplit * 22;
    const card2Y = isVertical ? h * 0.38 : h * 0.34;

    [
      { cx: card1X, cy: card1Y, city: "JAKARTA", time: "22:14 WIB", tag: "YOUR HALF" },
      { cx: card2X, cy: card2Y, city: "TOKYO", time: "00:14 JST", tag: "THEIR HALF" },
    ].forEach((c) => {
      ctx.save();
      ctx.fillStyle = "#FAF8F7";
      ctx.beginPath();
      ctx.roundRect(c.cx - cardW / 2, c.cy - cardH / 2, cardW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = "rgba(23,22,22,0.14)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#7A6E6C";
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText(c.tag, c.cx - cardW / 2 + 24, c.cy - 24);
      ctx.textAlign = "right";
      ctx.fillText(c.time, c.cx + cardW / 2 - 24, c.cy - 24);

      ctx.fillStyle = "#171616";
      ctx.font = '900 44px "Barlow Condensed", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(c.city, c.cx - cardW / 2 + 24, c.cy + 22);
      ctx.restore();
    });

    // Core Solution Headline
    const eSol = easeOutQuint((local - 1.1) / 0.8);
    ctx.globalAlpha = fadeOut * eSol;
    ctx.textAlign = "center";
    ctx.fillStyle = "#171616";
    ctx.font = `900 ${isVertical ? 58 : 78}px "Barlow Condensed", sans-serif`;
    ctx.fillText("3 POSES · 1 SONG · 2 CITIES", w / 2, isVertical ? h * 0.58 : h * 0.64, w - 96);

    ctx.fillStyle = "#473F3E";
    ctx.font = `500 ${isVertical ? 22 : 22}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      "No app install. No signup. Just one 24-hour link.",
      w / 2,
      isVertical ? h * 0.655 : h * 0.74,
      w - 96,
    );

    ctx.globalAlpha = fadeOut * easeOutQuint((local - 2.0) / 0.7);
    drawPill(
      ctx,
      w / 2,
      isVertical ? h * 0.76 : h * 0.85,
      260,
      54,
      "#171616",
      "START YOUR BOOTH ♥",
      "#FAF8F7",
      undefined,
      15,
    );

    ctx.restore();
  }

  // ================= SCENE 3 (9.0s - 15.5s): LIVE 3-POSE REAL SPLIT-STRIP DEMO =================
  else if (t < 15.5) {
    const local = t - 9.0;
    const fadeOut = local > 5.9 ? 1 - easeOutQuint((local - 5.9) / 0.6) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;

    const isPartnerB = local >= 3.25;
    const subT = isPartnerB ? local - 3.25 : local;
    const activeRow = Math.min(2, Math.floor(subT / 0.96));
    const rowFrac = (subT % 0.96) / 0.96;
    const countdown = rowFrac < 0.28 ? 3 : rowFrac < 0.52 ? 2 : rowFrac < 0.74 ? 1 : null;
    const flash = rowFrac >= 0.74 && rowFrac < 0.9 ? (1 - (rowFrac - 0.74) / 0.16) * 0.92 : 0;

    const leftCount = isPartnerB ? 3 : activeRow;
    const rightCount = isPartnerB ? activeRow : 0;

    const stripW = isVertical ? 348 : 284;
    const stripCx = isVertical ? w / 2 : w * 0.5;
    const stripCy = isVertical ? h * 0.57 : h * 0.55;

    // Header / Left narration
    ctx.textAlign = isVertical ? "center" : "left";
    const textX = isVertical ? w / 2 : 74;
    const textY = isVertical ? h * 0.16 : h * 0.36;

    ctx.fillStyle = "#C86D73";
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(isPartnerB ? "STEP 02 · PARTNER B (KANAN)" : "STEP 01 · PARTNER A (KIRI)", textX, textY - 36);

    ctx.fillStyle = "#171616";
    ctx.font = `900 ${isVertical ? 54 : 56}px "Barlow Condensed", sans-serif`;
    ctx.fillText(isPartnerB ? "MATCH EACH POSE" : "TAKE YOUR 3 POSES", textX, textY + 10);
    ctx.fillText(isPartnerB ? "ACROSS THE SEAM" : "TO THE SAME BEAT", textX, textY + 66);

    drawDemoStrip(
      ctx,
      stripCx,
      stripCy,
      stripW,
      leftCount,
      rightCount,
      activeRow,
      isPartnerB ? "right" : "left",
      countdown,
      flash,
    );

    // Floating share-link moment between Partner A & Partner B
    if (local > 2.6 && local < 3.6) {
      const linkP = easeInOutCubic((local - 2.6) / 1.0);
      drawPill(
        ctx,
        w * (0.25 + linkP * 0.5),
        h * 0.52,
        360,
        48,
        "#171616",
        "seeyou-babe/?b=4kvl787two  →",
        "#FAF8F7",
        undefined,
        14,
      );
    }

    // Right synced lyric (Desktop)
    const lyrics = [
      "MILES APART YET I GAVE U MY HEART",
      "DIFFERENT TIME ZONES, SAME BEAT",
      "TWO CITIES TONIGHT, ONE FRAME",
    ];
    if (!isVertical) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#171616";
      ctx.font = '800 34px "Barlow Condensed", sans-serif';
      const words = lyrics[activeRow].split(" ");
      ctx.fillText(words.slice(0, 3).join(" "), w * 0.69, h * 0.46);
      ctx.fillText(words.slice(3).join(" "), w * 0.69, h * 0.52);
      ctx.fillStyle = "rgba(23,22,22,0.16)";
      ctx.fillRect(w * 0.69, h * 0.57, 220, 3);
      ctx.fillStyle = "#171616";
      ctx.fillRect(w * 0.69, h * 0.57, 220 * rowFrac, 3);
    }

    ctx.restore();
  }

  // ================= SCENE 4 (15.5s - 21.8s): GOOGLE MAPS FLIGHT + KM + PRINTER =================
  else if (t < 21.8) {
    const local = t - 15.5;
    const fadeOut = local > 5.7 ? 1 - easeOutQuint((local - 5.7) / 0.6) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;

    if (local < 3.7) {
      const mapEnter = easeOutQuint(local / 0.65);
      const flightP = clamp01((local - 0.3) / 3.0);

      ctx.textAlign = "center";
      ctx.fillStyle = "#C86D73";
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText("LIVE DISTANCE MAP · MOVING IG STORY", w / 2, isVertical ? 142 : 126);

      ctx.fillStyle = "#171616";
      ctx.font = `900 ${isVertical ? 54 : 58}px "Barlow Condensed", sans-serif`;
      ctx.fillText("SEE HOW FAR LOVE TRAVELS", w / 2, isVertical ? 196 : 176);

      const mapW = isVertical ? w - 88 : 820;
      const mapH = isVertical ? 680 : 440;
      const promoVehicle = local < 1.3 ? "plane" : local < 2.5 ? "car" : "scooter";
      drawEditorialFlightMap(ctx, {
        x: (w - mapW) / 2,
        y: (isVertical ? 260 : 226) + (1 - mapEnter) * 32,
        width: mapW,
        height: mapH,
        cityA: "Jakarta",
        pointA: { lat: -6.21, lng: 106.85 },
        cityB: promoVehicle === "plane" ? "Tokyo" : promoVehicle === "car" ? "Surabaya" : "Bandung",
        pointB:
          promoVehicle === "plane"
            ? { lat: 35.68, lng: 139.69 }
            : promoVehicle === "car"
              ? { lat: -7.25, lng: 112.75 }
              : { lat: -6.91, lng: 107.61 },
        progress: flightP,
        vehicle: promoVehicle,
        radius: 22,
        showHud: true,
      });
    } else {
      const pLocal = local - 3.7;
      const disp = easeOutQuint(pLocal / 1.55);

      ctx.textAlign = "center";
      ctx.fillStyle = "#7A6E6C";
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText("DEVELOPING YOUR COUPLE STRIP...", w / 2, isVertical ? 132 : 112);

      const bodyW = isVertical ? 440 : 420;
      const bodyH = 88;
      const bx = (w - bodyW) / 2;
      const by = isVertical ? 175 : 142;

      const grad = ctx.createLinearGradient(0, by, 0, by + bodyH);
      grad.addColorStop(0, "#EAE8E6");
      grad.addColorStop(0.45, "#C8C5C2");
      grad.addColorStop(0.8, "#9C9996");
      grad.addColorStop(1, "#BAB7B4");

      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(bx, by, bodyW, bodyH, 16);
      ctx.fill();
      ctx.strokeStyle = "rgba(23,22,22,0.22)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#353231";
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText("SEEYOU BABE · BOOTH 01", bx + 22, by + 28);
      ctx.textAlign = "right";
      ctx.fillStyle = "#2F855A";
      ctx.fillText("● PRINTING", bx + bodyW - 22, by + 28);

      ctx.fillStyle = "#121111";
      ctx.beginPath();
      ctx.roundRect(bx + 22, by + 54, bodyW - 44, 15, 8);
      ctx.fill();
      ctx.restore();

      const stripW = isVertical ? 328 : 262;
      const clipTop = by + 64;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, clipTop, w, h - clipTop);
      ctx.clip();

      const stripCy = clipTop - 160 + disp * (isVertical ? 500 : 400);
      drawDemoStrip(ctx, w / 2, stripCy, stripW, 3, 3, null, "right", null, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  // ================= SCENE 5 (21.8s - 26.0s): SHAREABILITY & PRIVACY PROOF =================
  else if (t < 26.0) {
    const local = t - 21.8;
    const fadeOut = local > 3.6 ? 1 - easeOutQuint((local - 3.6) / 0.6) : 1;
    const enter = easeOutQuint(local / 0.7);
    ctx.save();
    ctx.globalAlpha = fadeOut * enter;

    const stripW = isVertical ? 298 : 262;
    const stripCx = isVertical ? w / 2 : w * 0.34;
    const stripCy = isVertical ? h * 0.43 : h * 0.54;
    drawDemoStrip(ctx, stripCx, stripCy, stripW, 3, 3, null, "right", null, 0);

    const infoX = isVertical ? w / 2 : w * 0.68;
    const infoBaseY = isVertical ? h * 0.74 : h * 0.36;

    ctx.textAlign = "center";
    ctx.fillStyle = "#171616";
    ctx.font = `900 ${isVertical ? 48 : 54}px "Barlow Condensed", sans-serif`;
    ctx.fillText("MADE FOR IG STORY & KEEPSAKES", infoX, infoBaseY);

    const pills = [
      "✈🚗🛵  CUTE FLIGHT, CAR & SCOOTER MAPS + LYRIC MOTION",
      "🎬  IG STORY 9:16 · LANDSCAPE 4:3 · FEED 3:4 VIDEO",
      "⏱  24H LINK · 7-DAY AUTO-DELETE · ON-DEVICE EXPORT",
    ];
    pills.forEach((label, idx) => {
      const pE = easeOutQuint((local - 0.35 - idx * 0.25) / 0.55);
      ctx.save();
      ctx.globalAlpha = fadeOut * pE;
      drawPill(
        ctx,
        infoX,
        infoBaseY + 62 + idx * 54,
        isVertical ? w - 120 : 450,
        42,
        "#FAF8F7",
        label,
        "#171616",
        "rgba(23,22,22,0.16)",
        13,
      );
      ctx.restore();
    });

    ctx.restore();
  }

  // ================= SCENE 6 (26.0s - 30.0s): BRAND LOCKUP & CTA =================
  else {
    const local = t - 26.0;
    const enter = easeOutQuint(local / 0.85);
    ctx.save();
    ctx.globalAlpha = enter;

    ctx.fillStyle = "#171616";
    drawStar(ctx, w / 2, h * 0.3, isVertical ? 32 : 28, local * 0.4);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${isVertical ? 76 : 88}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.fillStyle = "#171616";
    ctx.fillText("SEEYOU BABE", w / 2, h * 0.43 + (1 - enter) * 24);
    ctx.fillStyle = "#C86D73";
    ctx.fillText("PHOTOBOOTH", w / 2, h * 0.52 + (1 - enter) * 24);

    ctx.fillStyle = "#473F3E";
    ctx.font = `500 ${isVertical ? 22 : 21}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("3 POSES · 1 SONG · 2 CITIES · 1 FLIGHT MAP", w / 2, h * 0.62);

    const ctaPulse = 1 + Math.sin(local * 4.5) * 0.025;
    ctx.save();
    ctx.translate(w / 2, h * 0.74);
    ctx.scale(ctaPulse, ctaPulse);
    drawPill(ctx, 0, 0, 290, 58, "#171616", "TRY IT WITH YOUR PERSON ♥", "#FAF8F7", undefined, 15);
    ctx.restore();

    ctx.fillStyle = "#7A6E6C";
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText("SEEYOU-BABE-PHOTOBOOTH.VERCEL.APP", w / 2, h * 0.86);

    ctx.restore();
  }
}
