"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealMusicTrack } from "@/app/api/music/search/route";
import type { StripPaperTheme, StripStampId } from "@/config/brand";
import type { TrackManifest } from "@/config/tracks";
import { MusicSearchPicker } from "@/components/MusicSearchPicker";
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
  stampId?: StripStampId;
  coupleNames?: string;
  loveNote?: string;
  track: TrackManifest;
  initialRealTrack?: RealMusicTrack | null;
  cityA?: string;
  pointA?: GeoPoint;
  cityB?: string;
  pointB?: GeoPoint;
  createdAt?: string;
  boothId?: string;
}

const VEHICLE_OPTIONS: readonly { id: TravelVehicle; label: string }[] = [
  { id: "plane", label: "Pesawat" },
  { id: "car", label: "Mobil" },
  { id: "scooter", label: "Motor" },
];

export function FlightStoryPreview({
  leftUrls,
  rightUrls,
  stripTheme,
  stampId = "postmark",
  coupleNames,
  loveNote,
  track,
  initialRealTrack = null,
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
  const [realTrack, setRealTrack] = useState<RealMusicTrack | null>(initialRealTrack);
  const [customAudioFile, setCustomAudioFile] = useState<File | null>(null);
  const [showMusicDrawer, setShowMusicDrawer] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const assetsRef = useRef<LoadedStoryAssets | null>(null);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    if (initialRealTrack && !realTrack) {
      setRealTrack(initialRealTrack);
    }
  }, [initialRealTrack, realTrack]);

  const spec = VIDEO_FORMAT_SPECS[format];

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      const assets = assetsRef.current;
      if (!canvas || !assets) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const elapsedSec = ((now - startRef.current) / 1000) % (STORY_VIDEO_DURATION_SEC + 0.8);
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
      stampId,
      coupleNames,
      loveNote,
      track,
      format,
      vehicle,
      realTrackTitle: realTrack?.title ?? null,
      realTrackArtist: realTrack?.artist ?? null,
      realTrackPreviewUrl: realTrack?.previewPath ?? null,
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
    stampId,
    coupleNames,
    loveNote,
    track,
    realTrack,
    format,
    vehicle,
    cityA,
    pointA,
    cityB,
    pointB,
    createdAt,
    startLoop,
  ]);

  const handleExportVideo = async (preferShare = false) => {
    if (exporting) return;
    setExporting(true);
    setExportPct(0);
    setExportStatus("Menyiapkan peta nyata & audio studio...");
    try {
      const prefix = `seeyou-babe-${boothId ?? "recap"}`;
      const result = await exportAnimatedStoryVideo(
        {
          leftUrls,
          rightUrls,
          stripTheme,
          stampId,
          coupleNames,
          loveNote,
          track,
          format,
          vehicle,
          customAudioFile,
          realTrackTitle: realTrack?.title ?? null,
          realTrackArtist: realTrack?.artist ?? null,
          realTrackPreviewUrl: realTrack?.previewPath ?? null,
          cityA,
          pointA,
          cityB,
          pointB,
          createdAt,
        },
        prefix,
        (pct) => {
          setExportPct(pct);
          setExportStatus(`Merender video (${pct}%)...`);
        },
        preferShare,
      );
      setExportStatus(
        result.delivery === "shared" ? "Berhasil dibagikan." : `Tersimpan: ${result.filename}`,
      );
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : "Gagal mengekspor video.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="story-preview-shell">
      <div className="story-control-bar" aria-label="Pengaturan video perjalanan">
        <div className="story-segmented" role="group" aria-label="Rasio video">
          {(["9:16", "3:4"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={`seg-btn ${format === fmt ? "is-active" : ""}`}
              onClick={() => setFormat(fmt)}
              data-testid={`btn-ratio-${fmt.replace(":", "x")}`}
            >
              {VIDEO_FORMAT_SPECS[fmt].shortLabel}
            </button>
          ))}
        </div>

        <div className="story-segmented" role="group" aria-label="Moda perjalanan">
          {VEHICLE_OPTIONS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`seg-btn ${vehicle === v.id ? "is-active" : ""}`}
              onClick={() => setVehicle(v.id)}
              data-testid={`btn-vehicle-${v.id}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`story-preview-frame ${format === "3:4" ? "is-feed-34" : ""}`}>
        <canvas
          ref={canvasRef}
          width={spec.width}
          height={spec.height}
          className="story-preview-canvas"
          aria-label="Pratinjau video peta perjalanan nyata"
          data-testid="story-video-canvas"
        />
        {!ready && (
          <div className="story-preview-loading">
            <span>Memuat peta perjalanan nyata...</span>
          </div>
        )}
      </div>

      <div className="story-audio-row">
        <span className="story-audio-meta">
          Lagu:{" "}
          <strong>
            {customAudioFile
              ? customAudioFile.name
              : realTrack
                ? `${realTrack.title} — ${realTrack.artist}`
                : track.title}
          </strong>
        </span>
        <div className="story-audio-actions">
          <button
            type="button"
            className="text-link-btn"
            onClick={() => setShowMusicDrawer((v) => !v)}
          >
            {showMusicDrawer ? "Tutup lagu" : "Ganti lagu"}
          </button>
          <button type="button" className="text-link-btn" onClick={startLoop}>
            Putar ulang
          </button>
        </div>
      </div>

      {showMusicDrawer && (
        <div className="story-music-drawer animate-screen-enter">
          <MusicSearchPicker
            selectedTrack={realTrack}
            onSelectTrack={(t) => {
              setRealTrack(t);
              setCustomAudioFile(null);
            }}
            compact
          />
          <label className="audio-upload-link">
            <span>Atau pilih file audio MP3/M4A dari perangkatmu</span>
            <input
              type="file"
              accept="audio/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                if (file) setCustomAudioFile(file);
              }}
            />
          </label>
        </div>
      )}

      <div className="story-preview-actions">
        <button
          type="button"
          className="journal-cta-btn"
          onClick={() => void handleExportVideo(false)}
          disabled={exporting || !ready}
          data-testid="btn-export-story-video"
        >
          <span>
            {exporting ? `Merender (${exportPct}%)...` : `Unduh Video (${spec.shortLabel})`}
          </span>
          <span className="cta-arrow" aria-hidden="true">
            →
          </span>
        </button>

        <button
          type="button"
          className="pill-btn pill-btn-secondary pill-btn-mobile-full"
          onClick={() => void handleExportVideo(true)}
          disabled={exporting || !ready}
        >
          Bagikan ke IG Story / WhatsApp
        </button>
      </div>

      {exportStatus && (
        <p className="field-hint" style={{ textAlign: "center" }}>
          {exportStatus}
        </p>
      )}
    </div>
  );
}
