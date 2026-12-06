"use client";

import { useEffect, useRef } from "react";
import {
  BRAND,
  STRIP_STAMPS,
  STRIP_THEMES,
  type StripPaperTheme,
  type StripStampId,
} from "@/config/brand";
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
  stampId?: StripStampId;
  coupleNames?: string;
  loveNote?: string;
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
  onRetakeSingleRight?: (row: 0 | 1 | 2 | 3) => void;
  onCameraLiveReady?: () => void;
  onRequestCameraTap?: () => void;
}

const POSE_HINTS = ["Half-heart", "Tatap sisi seberang", "Senyum santai", "Lambaian kecil"] as const;

export function Photostrip({
  leftFrames,
  rightFrames,
  stripTheme,
  stampId = "postmark",
  coupleNames,
  loveNote,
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
  onRetakeSingleRight,
  onCameraLiveReady,
  onRequestCameraTap,
}: PhotostripProps) {
  const theme = STRIP_THEMES[stripTheme] ?? STRIP_THEMES["rosy-paper"];
  const filterPreset = getCameraFilterById(filterId);
  const stampMeta = STRIP_STAMPS.find((s) => s.id === stampId);
  const rafRef = useRef<number | null>(null);

  /**
   * BULLETPROOF LIVE CAMERA ENGINE (iOS Safari + Android Chrome + Desktop):
   * Mounts a REAL visible hardware-accelerated <video> directly inside the active cell
   * (never hidden 2x2px!) so mobile power-saving decoders NEVER suspend or output black frames.
   * Re-attaches srcObject & calls play() cleanly whenever cameraStream or activeCell changes.
   */
  useEffect(() => {
    if (!activeCell || useVirtualStudio) return;
    const video = liveVideoRef.current;
    if (!video || !cameraStream) return;

    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");

    if (video.srcObject !== cameraStream) {
      video.srcObject = cameraStream;
    }

    const markReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        onCameraLiveReady?.();
      }
    };

    const tryPlay = () => {
      void video
        .play()
        .then(markReady)
        .catch(() => undefined);
    };

    video.addEventListener("loadedmetadata", tryPlay);
    video.addEventListener("canplay", markReady);
    video.addEventListener("playing", markReady);

    tryPlay();
    if (video.readyState >= 2 && video.videoWidth > 0) {
      markReady();
    }

    return () => {
      video.removeEventListener("loadedmetadata", tryPlay);
      video.removeEventListener("canplay", markReady);
      video.removeEventListener("playing", markReady);
    };
  }, [activeCell, cameraStream, useVirtualStudio, liveVideoRef, onCameraLiveReady]);

  // Editorial Sample Studio canvas loop (real generated couple portraits)
  useEffect(() => {
    if (!activeCell || !useVirtualStudio) return;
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
      ? `${cityA} — ${cityB}${kmSuffix}`
      : cityA || cityB
        ? cityA ?? cityB ?? ""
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
          aria-label={`Mode contoh (${filterPreset.name})`}
        />
      );
    }

    return (
      <div className="photostrip-live-wrap">
        <video
          ref={liveVideoRef}
          autoPlay
          playsInline
          muted
          onPlaying={() => {
            const v = liveVideoRef.current;
            if (v && v.videoWidth > 0) onCameraLiveReady?.();
          }}
          className="photostrip-media"
          style={{
            filter: filterPreset.cssFilter,
            transform: cameraMirrored ? "scaleX(-1)" : "none",
          }}
          aria-label={`Kamera langsung (${filterPreset.name})`}
        />
        {!cameraReady && (
          <button
            type="button"
            className="camera-warming-overlay"
            onClick={() => onRequestCameraTap?.()}
            aria-label="Aktifkan kamera"
          >
            <span className="camera-warming-spinner" />
            <span>{cameraStream ? "Menyiapkan kamera..." : "Ketuk untuk nyalakan kamera"}</span>
          </button>
        )}
      </div>
    );
  };

  const hasCustomFooterContent = Boolean(showFooter || coupleNames?.trim() || loveNote?.trim());

  return (
    <div
      className={`photostrip-frame is-theme-${stripTheme} ${enlarged ? "is-enlarged" : ""}`}
      style={{ backgroundColor: theme.paperBg }}
      data-testid="photostrip"
    >
      {stripTheme === "boarding-pass" && (
        <div className="strip-ticket-top" aria-hidden="true">
          <span>BOARDING PASS</span>
          <span>{cityA ? `${cityA.slice(0, 3).toUpperCase()} ✈ ${(cityB || "YOU").slice(0, 3).toUpperCase()}` : "LDR ✈ LOVE"}</span>
        </div>
      )}

      {stripTheme === "film-35mm" && (
        <div className="strip-film-header" aria-hidden="true">
          <span>KODAK 400</span>
          <span>SEEYOU BABE</span>
        </div>
      )}

      {([0, 1, 2, 3] as const).map((row) => {
        const isLeftLive = activeCell?.row === row && activeCell.side === "left";
        const isRightLive = activeCell?.row === row && activeCell.side === "right";
        const leftSrc = leftFrames[row];
        const rightSrc = rightFrames[row];
        const showCountdown = activeCell?.row === row && countdownDigit !== null;
        const showFlash = flashingRow === row;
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
                  <span className="placeholder-pose-hint">{POSE_HINTS[row]}</span>
                </div>
              )}
            </div>

            {/* RIGHT HALF (Partner B) */}
            <div className={`photostrip-cell ${isPartnerBReady ? "is-seam-guided" : ""}`}>
              {isRightLive ? (
                renderLiveFeed()
              ) : rightSrc ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rightSrc}
                    alt={`Partner B pose ${row + 1}`}
                    className="photostrip-media"
                  />
                  {onRetakeSingleRight && (
                    <button
                      type="button"
                      className="cell-retake-overlay"
                      onClick={() => onRetakeSingleRight(row)}
                      aria-label={`Ulang pose kanan ${row + 1}`}
                    >
                      Ulang #{row + 1}
                    </button>
                  )}
                </>
              ) : (
                <div
                  className="photostrip-placeholder is-partner-b"
                  style={{ backgroundColor: theme.slotBg }}
                >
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

      {hasCustomFooterContent && (
        <div className="photostrip-footer-wrap" style={{ color: theme.footerColor }}>
          {(coupleNames?.trim() || loveNote?.trim()) && (
            <div className="photostrip-handwritten-meta">
              {coupleNames?.trim() && <span className="strip-couple-names">{coupleNames.trim()}</span>}
              {loveNote?.trim() && <span className="strip-love-note">{loveNote.trim()}</span>}
            </div>
          )}
          <div className="photostrip-footer">
            <span>{BRAND.wordmark}</span>
            <span>{footerRight}</span>
          </div>
          {stampMeta && stampMeta.id !== "none" && showFooter && (
            <span className={`strip-stamp-badge is-stamp-${stampMeta.id}`} aria-hidden="true">
              {stampMeta.text}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
