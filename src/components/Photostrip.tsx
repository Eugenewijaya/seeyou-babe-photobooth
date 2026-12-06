"use client";

import { useEffect, useRef } from "react";
import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
import { type CameraFilterId, getCameraFilterById } from "@/config/filters";
import { SeamHeartGuideSvg } from "@/components/Icons";
import { drawVirtualStudioFrame } from "@/components/VirtualStudioCanvas";
import { formatDistanceKm } from "@/lib/geo";

export interface ActiveCellTarget {
  row: 0 | 1 | 2 | 3;
  side: "left" | "right";
}

interface PhotostripProps {
  leftFrames: readonly (string | null)[];
  rightFrames: readonly (string | null)[];
  stripTheme: StripPaperTheme;
  filterId?: CameraFilterId;
  activeCell: ActiveCellTarget | null;
  cameraStream: MediaStream | null;
  cameraReady?: boolean;
  cameraMirrored?: boolean;
  useVirtualStudio: boolean;
  liveVideoRef: React.RefObject<HTMLVideoElement | null>;
  virtualCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  countdownDigit: 3 | 2 | 1 | null;
  flashingRow: number | null;
  stepBadgeRow: number | null;
  showTheirHalfLabel?: boolean;
  showHeartGuide?: boolean;
  enlarged?: boolean;
  showFooter?: boolean;
  cityA?: string;
  cityB?: string;
  distanceKm?: number;
  onRetakeSingleLeft?: (row: 0 | 1 | 2 | 3) => void;
}

export function Photostrip({
  leftFrames,
  rightFrames,
  stripTheme,
  filterId = "kodak-warm",
  activeCell,
  cameraStream,
  cameraReady = false,
  cameraMirrored = true,
  useVirtualStudio,
  liveVideoRef,
  virtualCanvasRef,
  countdownDigit,
  flashingRow,
  stepBadgeRow,
  showTheirHalfLabel = false,
  showHeartGuide = false,
  enlarged = false,
  showFooter = false,
  cityA,
  cityB,
  distanceKm,
  onRetakeSingleLeft,
}: PhotostripProps) {
  const theme = STRIP_THEMES[stripTheme] ?? STRIP_THEMES["rosy-paper"];
  const filterPreset = getCameraFilterById(filterId);
  const rafRef = useRef<number | null>(null);
  const livePreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  /**
   * Persistent master <video> -> smooth 60fps canvas mirror inside the active cell.
   * Because the master <video> in PhotoboothApp NEVER unmounts between rows (0->1->2->3)
   * or phase switches (PARTNER_B_INTRO -> CAPTURE_B), iOS Safari & Android Chrome never
   * suffer srcObject re-attach blackouts!
   */
  useEffect(() => {
    if (!activeCell) return;

    if (useVirtualStudio) {
      const canvas = virtualCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const side = activeCell.side;
      const row = activeCell.row;

      const tick = (now: number) => {
        drawVirtualStudioFrame(ctx, canvas.width, canvas.height, side, row, now);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      return () => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      };
    }

    const previewCanvas = livePreviewCanvasRef.current;
    if (!previewCanvas) return;
    const ctx = previewCanvas.getContext("2d");
    if (!ctx) return;

    const tickLive = () => {
      const video = liveVideoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const cw = previewCanvas.width;
        const ch = previewCanvas.height;
        const srcRatio = vw / vh;
        const dstRatio = cw / ch;

        let sx = 0;
        let sy = 0;
        let sw = vw;
        let sh = vh;
        if (srcRatio > dstRatio) {
          sw = vh * dstRatio;
          sx = (vw - sw) / 2;
        } else {
          sh = vw / dstRatio;
          sy = (vh - sh) / 2;
        }

        ctx.save();
        if (cameraMirrored) {
          ctx.translate(cw, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, cw, ch);
        ctx.restore();
      }
      rafRef.current = requestAnimationFrame(tickLive);
    };

    rafRef.current = requestAnimationFrame(tickLive);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [
    useVirtualStudio,
    activeCell,
    cameraStream,
    cameraMirrored,
    liveVideoRef,
    virtualCanvasRef,
  ]);

  const kmSuffix = typeof distanceKm === "number" ? ` · ${formatDistanceKm(distanceKm)}` : "";
  const footerRight =
    cityA && cityB
      ? `${cityA.toUpperCase()} ✈ ${cityB.toUpperCase()}${kmSuffix}`
      : cityA || cityB
        ? (cityA ?? cityB ?? "").toUpperCase()
        : `IG ${BRAND.creditHandle}`;

  const renderLiveFeed = () => {
    if (useVirtualStudio) {
      return (
        <canvas
          ref={virtualCanvasRef}
          width={320}
          height={298}
          className="photostrip-media"
          style={{ filter: filterPreset.cssFilter }}
          aria-label={`Studio preview (${filterPreset.name})`}
        />
      );
    }

    return (
      <div className="photostrip-live-wrap">
        <canvas
          ref={livePreviewCanvasRef}
          width={360}
          height={334}
          className="photostrip-media"
          style={{ filter: filterPreset.cssFilter }}
          aria-label={`Live camera preview (${filterPreset.name})`}
        />
        {!cameraReady && (
          <div className="camera-warming-overlay" aria-live="polite">
            <span className="camera-warming-spinner" />
            <span>Menyalakan kamera...</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`photostrip-frame ${enlarged ? "is-enlarged" : ""}`}
      style={{ backgroundColor: theme.paperBg }}
      data-testid="photostrip"
    >
      {([0, 1, 2, 3] as const).map((row) => {
        const isLeftLive = activeCell?.row === row && activeCell.side === "left";
        const isRightLive = activeCell?.row === row && activeCell.side === "right";
        const leftSrc = leftFrames[row];
        const rightSrc = rightFrames[row];
        const showCountdown = activeCell?.row === row && countdownDigit !== null;
        const showFlash = flashingRow === row;

        const poseHints = ["Half-heart", "Tatap sisi seberang", "Senyum santai", "Lambaian kecil"];
        const isPartnerBReady = activeCell?.side === "right" && row === activeCell.row;

        return (
          <div
            key={row}
            className="photostrip-row"
            style={{ backgroundColor: theme.slotBg }}
            data-testid={`strip-row-${row}`}
          >
            {/* LEFT HALF (Partner A) */}
            <div className="photostrip-cell">
              {isLeftLive ? (
                renderLiveFeed()
              ) : leftSrc ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={leftSrc}
                    alt={`Partner A pose ${row + 1}`}
                    className="photostrip-media"
                  />
                  {onRetakeSingleLeft && (
                    <button
                      type="button"
                      className="cell-retake-overlay"
                      onClick={() => onRetakeSingleLeft(row)}
                      aria-label={`Ulang pose ${row + 1}`}
                    >
                      Ulang #{row + 1}
                    </button>
                  )}
                </>
              ) : (
                <div className="photostrip-placeholder" style={{ backgroundColor: theme.slotBg }}>
                  <span className="placeholder-pose-num">0{row + 1}</span>
                  <span className="placeholder-pose-hint">{poseHints[row]}</span>
                </div>
              )}
            </div>

            {/* RIGHT HALF (Partner B) */}
            <div className={`photostrip-cell ${isPartnerBReady ? "is-seam-guided" : ""}`}>
              {isRightLive ? (
                renderLiveFeed()
              ) : rightSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={rightSrc}
                  alt={`Partner B pose ${row + 1}`}
                  className="photostrip-media"
                />
              ) : (
                <div className="photostrip-placeholder is-partner-b" style={{ backgroundColor: theme.slotBg }}>
                  {stepBadgeRow === row && <span className="step-badge">{row + 1}/4</span>}
                  {showTheirHalfLabel && row === 0 ? (
                    <span className="their-half-label">Sisi pasanganmu</span>
                  ) : (
                    <span className="placeholder-pose-hint is-muted">Menunggu pasangan</span>
                  )}
                </div>
              )}
            </div>

            {showHeartGuide && row === 0 && <SeamHeartGuideSvg />}

            {showCountdown && (
              <div className="countdown-overlay">
                <span key={`${row}-${countdownDigit}`} className="countdown-digit">
                  {countdownDigit}
                </span>
              </div>
            )}

            {showFlash && <div className="shutter-flash" />}
          </div>
        );
      })}

      {showFooter && (
        <div className="photostrip-footer" style={{ color: theme.footerColor }}>
          <span>{BRAND.wordmark}</span>
          <span>{footerRight.replace(" ✈ ", " — ")}</span>
        </div>
      )}
    </div>
  );
}
