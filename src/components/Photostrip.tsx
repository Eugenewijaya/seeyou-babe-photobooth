"use client";

import { useEffect, useRef } from "react";
import { BRAND, STRIP_THEMES, type StripPaperTheme } from "@/config/brand";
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
  activeCell: ActiveCellTarget | null;
  cameraStream: MediaStream | null;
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
  activeCell,
  cameraStream,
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
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const videoEl = liveVideoRef.current;
    if (!videoEl || !cameraStream || useVirtualStudio) return;
    if (videoEl.srcObject !== cameraStream) {
      videoEl.srcObject = cameraStream;
    }
    void videoEl.play().catch(() => undefined);
  }, [cameraStream, useVirtualStudio, activeCell?.row, activeCell?.side, liveVideoRef]);

  useEffect(() => {
    if (!useVirtualStudio || !activeCell) return;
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
  }, [useVirtualStudio, activeCell, virtualCanvasRef]);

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
          aria-label="Virtual photobooth camera preview"
        />
      );
    }

    return (
      <video
        ref={liveVideoRef}
        autoPlay
        playsInline
        muted
        className="photostrip-media photostrip-live-video"
        aria-label="Live monochrome webcam preview"
      />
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
                      aria-label={`Retake pose ${row + 1}`}
                    >
                      Retake #{row + 1}
                    </button>
                  )}
                </>
              ) : (
                <div className="photostrip-placeholder" style={{ backgroundColor: theme.slotBg }} />
              )}
            </div>

            {/* RIGHT HALF (Partner B) */}
            <div className="photostrip-cell">
              {isRightLive ? (
                renderLiveFeed()
              ) : rightSrc ? (
                <img
                  src={rightSrc}
                  alt={`Partner B pose ${row + 1}`}
                  className="photostrip-media"
                />
              ) : (
                <div className="photostrip-placeholder" style={{ backgroundColor: theme.slotBg }}>
                  {stepBadgeRow === row && <span className="step-badge">{row + 1}/4</span>}
                  {showTheirHalfLabel && row === 0 && (
                    <span className="their-half-label">their half</span>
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
        <div className="photostrip-footer-stack" style={{ color: theme.footerColor }}>
          <div className="photostrip-footer">
            <span>{BRAND.shortMark} ★</span>
            <span>{footerRight}</span>
          </div>
          <div className="photostrip-footer" style={{ opacity: 0.72, fontSize: "0.58rem" }}>
            <span>{BRAND.wordmark}</span>
            <span>IG {BRAND.creditHandle}</span>
          </div>
        </div>
      )}
    </div>
  );
}
