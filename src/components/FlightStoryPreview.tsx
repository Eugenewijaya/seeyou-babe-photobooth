"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StripPaperTheme } from "@/config/brand";
import { TRACKS, type TrackManifest, getTrackById } from "@/config/tracks";
import { PlaneIcon, PlayIcon } from "@/components/Icons";
import {
  type GeoPoint,
  type TravelVehicle,
  calculateHaversineKm,
  recommendVehicleForDistance,
} from "@/lib/geo";
import {
  type LoadedStoryAssets,
  STORY_VIDEO_DURATION_SEC,
  type StoryVideoFormat,
  VIDEO_FORMAT_SPECS,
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

const VEHICLE_OPTIONS: readonly { id: TravelVehicle; label: string }[] = [
  { id: "plane", label: "✈ Pesawat" },
  { id: "car", label: "🚗 Mobil Bucin" },
  { id: "scooter", label: "🛵 Motor Bucin" },
];

export function FlightStoryPreview({
  leftUrls,
  rightUrls,
  stripTheme,
  track: initialTrack,
  cityA,
  pointA,
  cityB,
  pointB,
  createdAt,
  boothId,
}: FlightStoryPreviewProps) {
  const initialDistanceKm = useMemo(() => {
    if (pointA && pointB) return calculateHaversineKm(pointA, pointB);
    return 5784;
  }, [pointA, pointB]);

  const [format, setFormat] = useState<StoryVideoFormat>("9:16");
  const [vehicle, setVehicle] = useState<TravelVehicle>(() =>
    recommendVehicleForDistance(initialDistanceKm),
  );
  const [selectedTrackId, setSelectedTrackId] = useState<string>(initialTrack.id);
  const [customAudioFile, setCustomAudioFile] = useState<File | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<LoadedStoryAssets | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const activeTrack = useMemo(() => getTrackById(selectedTrackId), [selectedTrackId]);
  const spec = VIDEO_FORMAT_SPECS[format];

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
      track: activeTrack,
      format,
      vehicle,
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
        // Ignore on unmount
      });

    return () => {
      active = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [
    leftUrls,
    rightUrls,
    stripTheme,
    activeTrack,
    format,
    vehicle,
    cityA,
    pointA,
    cityB,
    pointB,
    createdAt,
    startLoop,
  ]);

  const handleExportVideo = async () => {
    setExporting(true);
    setExportPct(0);
    setExportMsg(`Generating 10s ${spec.shortLabel} video on your device...`);
    try {
      const { filename } = await exportAnimatedStoryVideo(
        {
          leftUrls,
          rightUrls,
          stripTheme,
          track: activeTrack,
          format,
          vehicle,
          customAudioFile,
          cityA,
          pointA,
          cityB,
          pointB,
          createdAt,
        },
        `seeyou-babe-${boothId ?? "ldr"}`,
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
    <div
      className={`flight-preview-card ${format === "4:3" ? "is-wide" : ""}`}
      data-testid="flight-story-preview"
    >
      {/* Format Ratio Switcher (9:16 IG Story / 4:3 Landscape / 3:4 Feed) */}
      <div className="video-chip-bar" role="group" aria-label="Video aspect ratio">
        {(["9:16", "4:3", "3:4"] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            className={`mini-toggle-chip ${format === fmt ? "is-active" : ""}`}
            onClick={() => setFormat(fmt)}
            disabled={exporting}
            data-testid={`format-btn-${fmt.replace(":", "x")}`}
          >
            {VIDEO_FORMAT_SPECS[fmt].shortLabel}
          </button>
        ))}
      </div>

      {/* Cute Lovestruck Vehicle Switcher (Plane / Cute Car / Cute Scooter) */}
      <div className="video-chip-bar" role="group" aria-label="Travel vehicle animation">
        {VEHICLE_OPTIONS.map((v) => (
          <button
            key={v.id}
            type="button"
            className={`mini-toggle-chip ${vehicle === v.id ? "is-active" : ""}`}
            onClick={() => setVehicle(v.id)}
            disabled={exporting}
            data-testid={`vehicle-btn-${v.id}`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* Song Vibe + Kinetic Lyric Motion Style Picker + Optional Own Audio File */}
      <div className="video-song-picker">
        <label htmlFor="story-song-select" className="field-label" style={{ marginBottom: "0.2rem" }}>
          Lagu &amp; Kinetic Lyric Motion ({activeTrack.motionLabel})
        </label>
        <select
          id="story-song-select"
          className="editorial-select"
          value={selectedTrackId}
          onChange={(e) => setSelectedTrackId(e.target.value)}
          disabled={exporting}
          data-testid="story-song-select"
        >
          {TRACKS.filter((t) => !t.silent).map((t) => (
            <option key={t.id} value={t.id}>
              ♪ {t.title} — {t.vibeTag} ({t.motionLabel})
            </option>
          ))}
        </select>

        <div className="custom-audio-row">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/mpeg,audio/mp4,audio/wav,audio/x-m4a,audio/*"
            style={{ display: "none" }}
            onChange={(e) => setCustomAudioFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="text-link-btn"
            style={{ fontSize: "0.72rem" }}
            onClick={() => fileInputRef.current?.click()}
            disabled={exporting}
          >
            {customAudioFile
              ? `♪ Lagu lokal: ${customAudioFile.name} (ganti)`
              : "+ Pakai file lagu dari HP/laptopmu sendiri (MP3/M4A — lokal, tidak diupload)"}
          </button>
          {customAudioFile && (
            <button
              type="button"
              className="text-link-btn"
              style={{ fontSize: "0.7rem", color: "#C86D73" }}
              onClick={() => setCustomAudioFile(null)}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Live Animated Canvas Stage */}
      <div
        className={`flight-canvas-wrap ${format === "4:3" ? "ratio-4x3" : format === "3:4" ? "ratio-3x4" : "ratio-9x16"}`}
      >
        <canvas
          ref={canvasRef}
          width={spec.width}
          height={spec.height}
          className="flight-preview-canvas"
          aria-label="Animated couple story video preview with cute vehicle map, kinetic lyrics, and 2x4 collage"
        />
        {!ready && (
          <div className="flight-loading-overlay editorial-mono">LOADING VIDEO STUDIO...</div>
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
            {exporting
              ? `GENERATING ${spec.shortLabel} ${exportPct}%...`
              : `EXPORT VIDEO (${spec.shortLabel})`}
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
          <span>REPLAY ANIMATION</span>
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
