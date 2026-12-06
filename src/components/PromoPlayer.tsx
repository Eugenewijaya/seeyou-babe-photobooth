"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { TRACKS } from "@/config/tracks";
import { PlayIcon, SoundOffIcon, SoundOnIcon, StarMark } from "@/components/Icons";
import { boothAudio } from "@/lib/audio-engine";
import {
  PROMO_DURATION_SEC,
  type PromoAspect,
  drawPromoVideoFrame,
} from "@/lib/promo-video-renderer";
import { pickSupportedVideoMime } from "@/lib/story-video-exporter";

const SCENE_MARKERS = [
  { label: "01 Hook", sec: 0 },
  { label: "02 Story", sec: 4.3 },
  { label: "03 Split-Strip", sec: 9.2 },
  { label: "04 Flight Map", sec: 15.7 },
  { label: "05 Printer", sec: 19.3 },
  { label: "06 Brand CTA", sec: 26.2 },
] as const;

export function PromoPlayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const playOffsetRef = useRef<number>(0);
  const startedAtRef = useRef<number>(0);

  const [aspect, setAspect] = useState<PromoAspect>("9:16");
  const [playing, setPlaying] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [currentSec, setCurrentSec] = useState<number>(0);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportPct, setExportPct] = useState<number>(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const dims = aspect === "9:16" ? { w: 720, h: 1280 } : { w: 1280, h: 720 };

  const renderAt = useCallback((sec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawPromoVideoFrame(ctx, canvas.width, canvas.height, sec);
  }, []);

  useEffect(() => {
    if (!playing) {
      renderAt(playOffsetRef.current);
      return;
    }

    startedAtRef.current = performance.now() - playOffsetRef.current * 1000;
    const loop = (now: number) => {
      const elapsed = (now - startedAtRef.current) / 1000;
      const looped = elapsed >= PROMO_DURATION_SEC ? elapsed % PROMO_DURATION_SEC : elapsed;
      playOffsetRef.current = looped;
      setCurrentSec(looped);
      renderAt(looped);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, aspect, renderAt]);

  const jumpTo = (sec: number) => {
    boothAudio.unlock();
    playOffsetRef.current = sec;
    startedAtRef.current = performance.now() - sec * 1000;
    setCurrentSec(sec);
    renderAt(sec);
  };

  const handleTogglePlay = () => {
    boothAudio.unlock();
    if (!playing) {
      boothAudio.playBarAccompaniment(TRACKS[0], 0);
    }
    setPlaying((p) => !p);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    boothAudio.setMuted(next);
  };

  const handleExportPromo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      setExportMsg("Browser belum mendukung MediaRecorder — coba Chrome atau Safari terbaru.");
      return;
    }

    setPlaying(false);
    setExporting(true);
    setExportPct(0);
    setExportMsg("Merekam video promosi 30 detik (60fps canvas + musik)...");

    try {
      const videoStream = canvas.captureStream(30);
      const soundtrack = await boothAudio.startExportSoundtrack(TRACKS[0], PROMO_DURATION_SEC);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (soundtrack) tracks.push(...soundtrack.stream.getAudioTracks());

      const { mimeType, extension } = pickSupportedVideoMime();
      const recorder = new MediaRecorder(
        new MediaStream(tracks),
        mimeType ? { mimeType, videoBitsPerSecond: 5_000_000 } : { videoBitsPerSecond: 5_000_000 },
      );

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || `video/${extension}` }));
        recorder.onerror = () => reject(new Error("Gagal merekam video promo"));
      });

      recorder.start(250);
      const startMs = performance.now();
      const totalMs = PROMO_DURATION_SEC * 1000;

      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const elapsed = now - startMs;
          const sec = Math.min(PROMO_DURATION_SEC, elapsed / 1000);
          renderAt(sec);
          setCurrentSec(sec);
          setExportPct(Math.min(99, Math.round((elapsed / totalMs) * 100)));
          if (elapsed < totalMs) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      soundtrack?.stop();
      videoStream.getTracks().forEach((t) => t.stop());

      const blob = await done;
      setExportPct(100);
      const filename = `seeyou-babe-photobooth-promo-30s-${aspect.replace(":", "x")}.${extension}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 6000);

      setExportMsg(`Video promosi 30 detik tersimpan (${filename}) ✓`);
    } catch (err) {
      setExportMsg(err instanceof Error ? err.message : "Export promo gagal");
    } finally {
      setExporting(false);
    }
  };

  return (
    <main className="promo-page">
      <header className="promo-header">
        <div className="promo-brand-left">
          <StarMark size={20} />
          <div>
            <div className="editorial-wordmark" style={{ color: "var(--ink-charcoal)" }}>
              {BRAND.wordmark} — 30s Official Web Promo
            </div>
            <div className="editorial-mono" style={{ fontSize: "0.7rem", color: "var(--ink-taupe)" }}>
              Brand &amp; Marketing Film · Credits Instagram {BRAND.creditHandle}
            </div>
          </div>
        </div>

        <div className="promo-header-actions">
          <div className="aspect-toggle">
            <button
              type="button"
              className={`aspect-btn ${aspect === "9:16" ? "is-active" : ""}`}
              onClick={() => setAspect("9:16")}
              disabled={exporting}
            >
              9:16 Reels
            </button>
            <button
              type="button"
              className={`aspect-btn ${aspect === "16:9" ? "is-active" : ""}`}
              onClick={() => setAspect("16:9")}
              disabled={exporting}
            >
              16:9 Web
            </button>
          </div>

          <button type="button" className="icon-chip-btn" onClick={handleToggleMute}>
            {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            <span>{muted ? "MUTE" : "SOUND"}</span>
          </button>

          <Link href="/" className="pill-btn pill-btn-subtle" style={{ textDecoration: "none" }}>
            ← Photobooth
          </Link>
        </div>
      </header>

      <section className="promo-stage-shell">
        <canvas
          ref={canvasRef}
          width={dims.w}
          height={dims.h}
          className={`promo-canvas ${aspect === "9:16" ? "is-vertical" : "is-landscape"}`}
          data-testid="promo-video-canvas"
          aria-label="seeyou babe photobooth 30-second promotional video"
        />

        <div className="promo-controls-card">
          <div className="promo-timeline-row">
            <button
              type="button"
              className="pill-btn pill-btn-primary"
              onClick={handleTogglePlay}
              disabled={exporting}
              style={{ minHeight: "38px", padding: "0.45rem 1.2rem" }}
            >
              <PlayIcon size={11} />
              <span>{playing ? "PAUSE" : "PLAY"}</span>
            </button>

            <input
              type="range"
              min={0}
              max={PROMO_DURATION_SEC}
              step={0.1}
              value={currentSec}
              onChange={(e) => jumpTo(Number(e.target.value))}
              disabled={exporting}
              className="promo-scrubber"
              aria-label="Promo video timeline"
            />

            <span className="editorial-mono" style={{ fontSize: "0.75rem", minWidth: "82px", textAlign: "right" }}>
              00:{String(Math.floor(currentSec)).padStart(2, "0")} / 00:30
            </span>
          </div>

          <div className="promo-scene-chips">
            {SCENE_MARKERS.map((m) => (
              <button
                key={m.label}
                type="button"
                className="scene-chip"
                onClick={() => jumpTo(m.sec)}
                disabled={exporting}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="promo-export-row">
            <button
              type="button"
              className="pill-btn pill-btn-primary"
              onClick={() => void handleExportPromo()}
              disabled={exporting}
              data-testid="btn-download-promo"
            >
              {exporting ? `RECORDING 30S PROMO (${exportPct}%)...` : "DOWNLOAD 30S PROMO VIDEO"}
            </button>
            {exportMsg && (
              <span className="editorial-mono" style={{ fontSize: "0.74rem", color: "var(--ink-body)" }}>
                {exportMsg}
              </span>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
