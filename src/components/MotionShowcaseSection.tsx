"use client";

import { SoundOffIcon, SoundOnIcon } from "@/components/Icons";
import {
  MOTION_FORMATS,
  MOTION_TEMPLATES,
  type MotionAspectFormat,
  getMotionFormatSpec,
} from "@/config/motion-templates";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export function MotionShowcaseSection() {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(MOTION_TEMPLATES[0].id);
  const [selectedFormat, setSelectedFormat] = useState<MotionAspectFormat>("4:3");
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeTemplate =
    MOTION_TEMPLATES.find((item) => item.id === selectedTemplateId) ?? MOTION_TEMPLATES[0];
  const activeFormatSpec = getMotionFormatSpec(selectedFormat);
  const activeVideoSrc = activeTemplate.videos[selectedFormat];
  const isVertical = selectedFormat === "9:16" || selectedFormat === "3:4";

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
  }, [isMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeVideoSrc) return;
    setIsPaused(false);
    video.load();
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Fallback: keep muted autoplay reliable if browser blocks unmuted playback
        video.muted = true;
        setIsMuted(true);
        void video.play().catch(() => undefined);
      });
    }
  }, [activeVideoSrc]);

  const handleToggleSound = () => {
    const video = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (video) {
      video.muted = nextMuted;
      if (video.paused) {
        void video.play().catch(() => undefined);
        setIsPaused(false);
      }
    }
  };

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => undefined);
      setIsPaused(false);
    } else {
      video.pause();
      setIsPaused(true);
    }
  };

  return (
    <section
      id="motion-result"
      className="landing-section motion-showcase-section"
      aria-label="Hasil Motion Graphic Autoplay"
    >
      <div className="section-heading-row">
        <div>
          <span className="section-eyebrow">Motion Graphic Auto-Generate · HyperFrames Engine</span>
          <h2 className="journal-section-title">
            Hasil video foto kalian,{" "}
            <em className="accent-terracotta">sinkron lirik &amp; beat.</em>
          </h2>
        </div>

        <div className="route-selector-pills" role="tablist" aria-label="Pilih format output video">
          {MOTION_FORMATS.map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              role="tab"
              aria-selected={selectedFormat === fmt.id}
              className={`subtle-chip ${selectedFormat === fmt.id ? "is-active" : ""}`}
              onClick={() => setSelectedFormat(fmt.id)}
              data-testid={`motion-format-${fmt.slug}`}
            >
              <span>{fmt.label}</span>
              <span className="motion-chip-sub">{fmt.platform}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="motion-showcase-grid">
        {/* Left: Autoplay Cinema Preview Stage */}
        <div className="motion-stage-card">
          <div className="motion-stage-topbar">
            <div className="motion-live-badge">
              <span className="motion-live-dot" aria-hidden="true" />
              <span>AUTOPLAY PREVIEW · {activeFormatSpec.label}</span>
            </div>
            <span className="motion-stage-meta">
              {activeTemplate.durationLabel} · {activeTemplate.bpm} BPM
            </span>
          </div>

          <div className="motion-viewport-shell">
            <div
              className={`motion-video-frame ${isVertical ? "is-vertical" : "is-landscape"}`}
              style={{ aspectRatio: activeFormatSpec.cssAspect }}
            >
              <video
                ref={videoRef}
                key={activeVideoSrc}
                src={activeVideoSrc}
                autoPlay
                loop
                muted={isMuted}
                playsInline
                preload="auto"
                className="motion-autoplay-video"
                data-testid="landing-motion-autoplay-video"
                onClick={handleTogglePlay}
              >
                <track kind="captions" label="Synced Lyrics" />
              </video>

              <div className="motion-overlay-controls">
                <button
                  type="button"
                  className="motion-glass-control"
                  onClick={handleTogglePlay}
                  aria-label={isPaused ? "Putar video motion" : "Jeda video motion"}
                >
                  {isPaused ? "▶ Putar" : "❚❚ Jeda"}
                </button>

                <button
                  type="button"
                  className={`motion-glass-control ${!isMuted ? "is-sound-on" : ""}`}
                  onClick={handleToggleSound}
                  data-testid="motion-sound-toggle"
                  aria-label={isMuted ? "Nyalakan musik" : "Matikan musik"}
                >
                  {isMuted ? <SoundOffIcon size={14} /> : <SoundOnIcon size={14} />}
                  <span>{isMuted ? "Nyalakan Musik" : "Musik Aktif"}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="motion-acts-strip" aria-label="Alur adegan motion graphic">
            {activeTemplate.actsSummary.map((act, idx) => (
              <span key={act} className="motion-act-pill">
                <small>0{idx + 1}</small>
                {act}
              </span>
            ))}
          </div>
        </div>

        {/* Right: Template Catalog Switcher + Blueprint Info Card */}
        <div className="motion-aside-stack">
          <div className="motion-catalog-card">
            <div className="motion-catalog-head">
              <span className="filter-bar-title">Pilih Template Lagu</span>
              <span className="filter-bar-active-name">
                {MOTION_TEMPLATES.length} Template Aktif
              </span>
            </div>

            <div className="motion-template-list">
              {MOTION_TEMPLATES.map((tpl) => {
                const isSelected = tpl.id === activeTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`motion-template-item ${isSelected ? "is-selected" : ""}`}
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    data-testid={`motion-template-${tpl.id}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={tpl.coverArt} alt={tpl.title} className="motion-template-cover" />
                    <div className="motion-template-copy">
                      <span className="motion-template-title">{tpl.title}</span>
                      <span className="motion-template-artist">{tpl.artist}</span>
                      <span className="motion-template-tag">{tpl.editionTag}</span>
                    </div>
                    <span className="motion-template-indicator" aria-hidden="true">
                      {isSelected ? "●" : "○"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="recap-folder-card">
            <div className="recap-folder-tab">Motion Spec · All Formats</div>
            <div className="recap-folder-body">
              <div className="motion-palette-row" aria-label="Palet warna referensi">
                {activeTemplate.paletteSwatches.map((hex) => (
                  <span
                    key={hex}
                    className="motion-palette-dot"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
                <span className="motion-style-label">{activeTemplate.referenceStyle}</span>
              </div>

              <blockquote className="motion-lyric-quote">
                &ldquo;{activeTemplate.lyricHighlight}&rdquo;
              </blockquote>

              <p className="recap-folder-note">
                Otomatis mengimpor 4 pose photobooth pasangan ke dalam iMessage 2×2, Spotify Synced
                Lyrics, dan Apple Photos Parallax — siap ekspor{" "}
                <strong>9:16, 4:3, 3:4, 1:1, dan 16:9</strong>.
              </p>

              <div className="motion-cta-stack">
                <Link href="/booth" className="journal-cta-btn is-full">
                  <span>Buat Dengan Foto Kalian</span>
                  <span className="cta-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>

                <a
                  href={activeVideoSrc}
                  download={`${activeTemplate.id}-${activeFormatSpec.slug}.mp4`}
                  className="journal-ghost-btn is-full"
                >
                  Unduh Contoh MP4 ({activeFormatSpec.label})
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
