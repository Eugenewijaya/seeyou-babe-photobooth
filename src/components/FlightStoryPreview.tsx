"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StripPaperTheme } from "@/config/brand";
import type { TrackManifest } from "@/config/tracks";
import { PlaneIcon, PlayIcon } from "@/components/Icons";
import type { GeoPoint } from "@/lib/geo";
import {
  type LoadedStoryAssets,
  STORY_VIDEO_DURATION_SEC,
  drawAnimatedStoryFrame,
  exportAnimatedStoryVideo,
  preloadStoryAssets,
} from "@/lib/story-video-exporter";

interface FlightStoryPreviewProps {
  leftUrls: readonly string[];
  rightUrls: readonly string[];
  stripTheme: StripPaperTheme;
  track: TrackManifest;
  cityA?: string;
  pointA?: GeoPoint;
  cityB?: string;
  pointB?: GeoPoint;
  createdAt?: string;
  boothId?: string;
}

export function FlightStoryPreview({
  leftUrls,
  rightUrls,
  stripTheme,
  track,
  cityA,
  pointA,
  cityB,
  pointB,
  createdAt,
  boothId,
}: FlightStoryPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<LoadedStoryAssets | null>(null);
  const rafRef = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const startLoop = useCallback(() => {
    const canvas = canvasRef.current;
    const assets = assetsRef.current;
    if (!canvas || !assets) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const startMs = performance.now();

    const tick = (now: number) => {
      const elapsedSec = ((now - startMs) / 1000) % (STORY_VIDEO_DURATION_SEC + 0.6);
      drawAnimatedStoryFrame(
        ctx,
        canvas.width,
        canvas.height,
        Math.min(STORY_VIDEO_DURATION_SEC, elapsedSec),
        assets,
      );
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    let active = true;
    setReady(false);
    preloadStoryAssets({
      leftUrls,
      rightUrls,
      stripTheme,
      track,
      cityA,
      pointA,
      cityB,
      pointB,
      createdAt,
    })
      .then((loaded) => {
        if (!active) return;
        assetsRef.current = loaded;
        setReady(true);
        startLoop();
      })
      .catch(() => {
        // Fallback silently if images fail during unmount
      });

    return () => {
      active = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [leftUrls, rightUrls, stripTheme, track, cityA, pointA, cityB, pointB, createdAt, startLoop]);

  const handleExportVideo = async () => {
    setExporting(true);
    setExportPct(0);
    setExportMsg("Generating 10s animated IG Story video on your device...");
    try {
      const { filename } = await exportAnimatedStoryVideo(
        {
          leftUrls,
          rightUrls,
          stripTheme,
          track,
          cityA,
          pointA,
          cityB,
          pointB,
          createdAt,
        },
        `seeyou-babe-story-${boothId ?? "ldr"}`,
        (pct) => setExportPct(pct),
      );
      setExportMsg(`Video saved (${filename}) ✓`);
    } catch (err) {
      setExportMsg(err instanceof Error ? err.message : "Could not generate video");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flight-preview-card" data-testid="flight-story-preview">
      <div className="flight-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={720}
          height={1280}
          className="flight-preview-canvas"
          aria-label="Animated IG Story preview with Google Maps flight, airplane, km distance, and 2x4 collage"
        />
        {!ready && (
          <div className="flight-loading-overlay editorial-mono">LOADING FLIGHT PREVIEW...</div>
        )}
      </div>

      <div className="flight-preview-controls">
        <button
          type="button"
          className="pill-btn pill-btn-primary"
          style={{ width: "100%" }}
          onClick={() => void handleExportVideo()}
          disabled={!ready || exporting}
          data-testid="btn-export-story-video"
        >
          <PlaneIcon size={14} />
          <span>
            {exporting ? `GENERATING VIDEO ${exportPct}%...` : "EXPORT IG STORY VIDEO"}
          </span>
        </button>

        <button
          type="button"
          className="pill-btn pill-btn-subtle"
          style={{ width: "100%" }}
          onClick={startLoop}
          disabled={!ready}
        >
          <PlayIcon size={11} />
          <span>REPLAY FLIGHT ANIMATION</span>
        </button>

        {exportMsg && (
          <p className="editorial-mono" style={{ fontSize: "0.72rem", color: "var(--ink-body)", margin: 0 }}>
            {exportMsg}
          </p>
        )}
      </div>
    </div>
  );
}
