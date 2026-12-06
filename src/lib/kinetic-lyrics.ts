import type { LyricMotionStyle } from "@/config/tracks";

export interface KineticLyricDrawOptions {
  x: number;
  y: number;
  width: number;
  line: string;
  /** 0..1 progress inside this lyric cue */
  localProgress: number;
  style: LyricMotionStyle;
  accentHex: string;
  fontSize?: number;
  timeSec: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutBack(t: number): number {
  const c = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (c - 1) ** 3 + c1 * (c - 1) ** 2;
}

function easeOutQuint(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) ** 5;
}

function drawMiniHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-5, 0, -7, -4.5, -3.6, -6.4);
  ctx.bezierCurveTo(-1.2, -7.8, 0, -5.4, 0, -4.2);
  ctx.bezierCurveTo(0, -5.4, 1.2, -7.8, 3.6, -6.4);
  ctx.bezierCurveTo(7, -4.5, 5, 0, 0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r, 0);
  ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r, 0);
  ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Renders 4 bespoke kinetic lyric motion-graphics styles (1 per song vibe)
 * cleanly centered within the given box.
 */
export function drawKineticLyricMotionGraph(
  ctx: CanvasRenderingContext2D,
  opts: KineticLyricDrawOptions,
): void {
  const { x, y, width, line, localProgress, style, accentHex, timeSec } = opts;
  const fontSize = opts.fontSize ?? 34;
  const p = clamp01(localProgress);
  const fadeOut = p > 0.86 ? 1 - (p - 0.86) / 0.14 : 1;
  const cx = x + width / 2;

  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.textBaseline = "middle";

  // 1. STARRY SHIMMER (Dreamy Synth-Pop — masked word rise + twinkling stars + brush underline)
  if (style === "starry-shimmer") {
    const words = line.split(" ");
    ctx.font = `900 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const spaceW = ctx.measureText(" ").width;
    const widths = words.map((w) => ctx.measureText(w).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);
    let cursorX = cx - Math.min(width - 16, totalW) / 2;

    words.forEach((word, idx) => {
      const wp = easeOutQuint((p - idx * 0.06) / 0.28);
      ctx.save();
      ctx.globalAlpha = fadeOut * wp;
      ctx.fillStyle = idx === words.length - 1 ? accentHex : "#171616";
      ctx.textAlign = "left";
      ctx.fillText(word, cursorX, y + (1 - wp) * 18);
      ctx.restore();
      cursorX += widths[idx] + spaceW;
    });

    // Rosy underline sweep
    const sweep = easeOutQuint((p - 0.16) / 0.45);
    const lineW = Math.min(width * 0.68, totalW) * sweep;
    ctx.fillStyle = accentHex;
    ctx.fillRect(cx - lineW / 2, y + fontSize * 0.62, lineW, 3);

    // Twinkling editorial sparkles flanking the lyric
    const twinkle = 0.6 + Math.sin(timeSec * 8) * 0.4;
    drawSparkle(ctx, cx - Math.min(width * 0.44, totalW / 2 + 22), y - 8, 7 * twinkle, accentHex);
    drawSparkle(ctx, cx + Math.min(width * 0.44, totalW / 2 + 20), y + 4, 5.5 * (1.2 - twinkle * 0.4), "#171616");
  }

  // 2. LETTERPRESS + AUDIO WAVE (Acoustic LDR Ballad — typewriter reveal + dancing acoustic bars)
  else if (style === "letterpress-wave") {
    const charCount = Math.max(1, Math.floor(line.length * clamp01(p / 0.52)));
    const visibleText = line.slice(0, charCount);
    ctx.font = `800 ${Math.round(fontSize * 0.92)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#171616";
    ctx.fillText(visibleText, cx, y - 4);

    // Blinking editorial cursor while typing
    if (charCount < line.length && Math.floor(timeSec * 7) % 2 === 0) {
      const tw = ctx.measureText(visibleText).width;
      ctx.fillStyle = accentHex;
      ctx.fillRect(cx + tw / 2 + 4, y - fontSize * 0.44, 3, fontSize * 0.78);
    }

    // Minimalist live acoustic equalizer bars below lyric
    const barCount = 15;
    const barGap = 8;
    const startX = cx - ((barCount - 1) * barGap) / 2;
    for (let i = 0; i < barCount; i++) {
      const wave = Math.abs(Math.sin(timeSec * 6.5 + i * 0.55));
      const bh = 4 + wave * 14 * clamp01(p * 3);
      ctx.fillStyle = i % 3 === 0 ? accentHex : "rgba(23,22,22,0.45)";
      ctx.beginPath();
      ctx.roundRect(startX + i * barGap - 1.5, y + fontSize * 0.65 - bh / 2, 3, bh, 1.5);
      ctx.fill();
    }
  }

  // 3. POLAROID FLOAT (Soft Indie Ballad — staggered buoyant float + floating lovestruck hearts)
  else if (style === "polaroid-float") {
    const words = line.split(" ");
    ctx.font = `800 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const spaceW = ctx.measureText(" ").width;
    const widths = words.map((w) => ctx.measureText(w).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);
    let cursorX = cx - Math.min(width - 16, totalW) / 2;

    words.forEach((word, idx) => {
      const wp = easeOutQuint((p - idx * 0.05) / 0.32);
      const floatY = Math.sin(timeSec * 3.4 + idx * 0.9) * 3.5;
      ctx.save();
      ctx.globalAlpha = fadeOut * wp;
      ctx.fillStyle = "#171616";
      ctx.textAlign = "left";
      ctx.fillText(word, cursorX, y + floatY + (1 - wp) * 14);
      ctx.restore();
      cursorX += widths[idx] + spaceW;
    });

    // Gentle curved love-arc + floating mini hearts
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const arcW = Math.min(width * 0.55, totalW * 0.72) * easeOutQuint(p / 0.5);
    ctx.moveTo(cx - arcW / 2, y + fontSize * 0.58);
    ctx.quadraticCurveTo(cx, y + fontSize * 0.85, cx + arcW / 2, y + fontSize * 0.58);
    ctx.stroke();

    drawMiniHeart(ctx, cx - arcW / 2 - 10, y + fontSize * 0.45 - Math.sin(timeSec * 4) * 4, 1.0, accentHex);
    drawMiniHeart(ctx, cx + arcW / 2 + 10, y + fontSize * 0.45 - Math.cos(timeSec * 4) * 4, 0.85, accentHex);
  }

  // 4. KINETIC POP (Lovestruck Upbeat Pop — spring-pop pill badge + bouncing love hearts)
  else {
    const popScale = easeOutBack(p / 0.34);
    ctx.save();
    ctx.translate(cx, y);
    ctx.scale(popScale, popScale);

    ctx.font = `900 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const textW = Math.min(width - 40, ctx.measureText(line).width);
    const pillW = textW + 40;
    const pillH = fontSize + 22;

    // Soft editorial pill highlight behind kinetic lyric
    ctx.fillStyle = "#FAF8F7";
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#171616";
    ctx.textAlign = "center";
    ctx.fillText(line, 0, 2);

    // Lovestruck bouncing mini hearts on both sides of the pill
    const bounce = Math.abs(Math.sin(timeSec * 7.5)) * 6;
    drawMiniHeart(ctx, -pillW / 2 - 14, -bounce, 1.15, accentHex);
    drawMiniHeart(ctx, pillW / 2 + 14, -(6 - bounce), 1.0, accentHex);
    ctx.restore();
  }

  ctx.restore();
}
