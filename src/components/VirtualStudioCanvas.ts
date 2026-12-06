/**
 * Clean animated monochrome studio fallback canvas used ONLY when no hardware webcam is
 * attached or camera permission is denied, enabling full end-to-end testing & demos.
 */
export function drawVirtualStudioFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  side: "left" | "right",
  poseRow: number,
  timeMs: number,
): void {
  const swayX = Math.sin(timeMs / 900) * 4;
  const swayY = Math.cos(timeMs / 1100) * 3;

  // Soft studio backdrop gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  if (side === "left") {
    grad.addColorStop(0, "#E4E1DE");
    grad.addColorStop(1, "#C4BFBA");
  } else {
    grad.addColorStop(0, "#ECE9E6");
    grad.addColorStop(1, "#CBC6C1");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical window-light highlight
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(side === "left" ? width * 0.08 : width * 0.66, 0, width * 0.24, height);

  ctx.save();
  ctx.translate(swayX, swayY);

  // Remember: live preview video/canvas is horizontally mirrored on display if mirrored,
  // but we draw Virtual Studio directly in final orientation (mirror: false on capture).
  const isLeft = side === "left";
  const cx = isLeft ? width * 0.5 : width * 0.5;
  const headY = height * 0.42;
  const headRx = width * 0.16;
  const headRy = height * 0.2;

  // Shoulders / sweater
  ctx.fillStyle = isLeft ? "#262424" : "#383535";
  ctx.beginPath();
  ctx.moveTo(width * 0.1, height + 10);
  ctx.quadraticCurveTo(cx, height * 0.54, width * 0.9, height + 10);
  ctx.closePath();
  ctx.fill();

  // Back hair for Partner B silhouette
  if (!isLeft) {
    ctx.fillStyle = "#1E1C1C";
    ctx.beginPath();
    ctx.ellipse(cx, headY + height * 0.08, headRx * 1.42, headRy * 1.68, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Face
  ctx.fillStyle = isLeft ? "#C3BDB7" : "#D3CEC9";
  ctx.beginPath();
  ctx.ellipse(cx, headY, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair fringe
  ctx.fillStyle = "#1B1919";
  ctx.beginPath();
  ctx.ellipse(cx, headY - headRy * 0.45, headRx * 1.06, headRy * 0.62, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Facial expression varies by poseRow (0..3)
  const eyeOffsetX = poseRow === 1 ? (isLeft ? width * 0.045 : -width * 0.045) : 0;
  const eyeY = headY + height * 0.01;
  ctx.fillStyle = "#171616";
  ctx.strokeStyle = "#171616";
  ctx.lineWidth = Math.max(2, width * 0.008);
  ctx.lineCap = "round";

  if (poseRow === 3) {
    // Happy laughing eyes
    [-1, 1].forEach((dir) => {
      const ex = cx + dir * headRx * 0.36 + eyeOffsetX;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 2, headRx * 0.16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
    // Wide smile
    ctx.beginPath();
    ctx.arc(cx + eyeOffsetX * 0.6, headY + headRy * 0.36, headRx * 0.34, 0.1, Math.PI - 0.1);
    ctx.fill();
  } else {
    [-1, 1].forEach((dir) => {
      const ex = cx + dir * headRx * 0.36 + eyeOffsetX;
      ctx.beginPath();
      ctx.arc(ex, eyeY, Math.max(2.5, width * 0.014), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(cx + eyeOffsetX * 0.6, headY + headRy * 0.35, headRx * 0.24, 0.18, Math.PI - 0.18);
    ctx.stroke();
  }

  // Pose-specific hands reaching toward center seam (x=width for left, x=0 for right)
  ctx.fillStyle = isLeft ? "#CFC9C3" : "#D9D4CE";
  ctx.strokeStyle = "#4A4544";
  ctx.lineWidth = Math.max(1.5, width * 0.006);

  if (poseRow === 0) {
    // Hand-heart reaching right to the 0px center seam!
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(width * 0.72, height * 0.74);
      ctx.bezierCurveTo(width * 0.78, height * 0.54, width * 0.91, height * 0.48, width + 2, height * 0.58);
      ctx.lineTo(width + 2, height * 0.96);
      ctx.lineTo(width * 0.7, height * 0.8);
    } else {
      ctx.moveTo(width * 0.28, height * 0.74);
      ctx.bezierCurveTo(width * 0.22, height * 0.54, width * 0.09, height * 0.48, -2, height * 0.58);
      ctx.lineTo(-2, height * 0.96);
      ctx.lineTo(width * 0.3, height * 0.8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (poseRow === 2) {
    // Both hands resting gently under cheeks/chin
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.ellipse(
        cx + dir * headRx * 0.92,
        headY + headRy * 1.05,
        headRx * 0.34,
        headRy * 0.44,
        dir * -0.35,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    });
  } else if (poseRow === 3) {
    // Playful finger pointing across the seam toward partner
    ctx.beginPath();
    if (isLeft) {
      ctx.roundRect(width * 0.64, height * 0.58, width * 0.32, height * 0.09, 12);
    } else {
      ctx.roundRect(width * 0.04, height * 0.58, width * 0.32, height * 0.09, 12);
    }
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
