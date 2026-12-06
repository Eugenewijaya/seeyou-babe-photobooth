"use client";

import type { RealMusicTrack } from "@/app/api/music/search/route";
import { CameraFilterBar } from "@/components/CameraFilterBar";
import { MotionShowcaseSection } from "@/components/MotionShowcaseSection";
import { RealMapCanvas } from "@/components/RealMapCanvas";
import {
  BRAND,
  STRIP_STAMPS,
  STRIP_THEMES,
  type StripPaperTheme,
  type StripStampId,
  VISIBLE_STRIP_THEMES,
} from "@/config/brand";
import { type CameraFilterId, DEFAULT_FILTER_ID, getCameraFilterById } from "@/config/filters";
import type { CityLiveContext } from "@/lib/flight-map-renderer";
import type { TravelVehicle } from "@/lib/geo";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface CuratedRoute {
  id: string;
  cityA: string;
  pointA: { lat: number; lng: number };
  cityB: string;
  pointB: { lat: number; lng: number };
  km: string;
  vehicle: TravelVehicle;
}

const SHOWCASE_ROUTES: readonly CuratedRoute[] = [
  {
    id: "jkt-tyo",
    cityA: "Jakarta",
    pointA: { lat: -6.21, lng: 106.85 },
    cityB: "Tokyo",
    pointB: { lat: 35.68, lng: 139.69 },
    km: "5,784 km",
    vehicle: "plane",
  },
  {
    id: "bdg-mel",
    cityA: "Bandung",
    pointA: { lat: -6.91, lng: 107.62 },
    cityB: "Melbourne",
    pointB: { lat: -37.81, lng: 144.96 },
    km: "5,109 km",
    vehicle: "plane",
  },
  {
    id: "jkt-bdg",
    cityA: "Jakarta",
    pointA: { lat: -6.21, lng: 106.85 },
    cityB: "Bandung",
    pointB: { lat: -6.91, lng: 107.62 },
    km: "115 km",
    vehicle: "car",
  },
];

const SAMPLE_POSES = [
  "/samples/pose-1-full.jpg",
  "/samples/pose-2-full.jpg",
  "/samples/pose-3-full.jpg",
  "/samples/pose-4-full.jpg",
];

function formatWarmTodayDate(): string {
  try {
    return new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  } catch {
    return "Hari ini";
  }
}

export function LandingPage() {
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [demoFilter, setDemoFilter] = useState<CameraFilterId>(DEFAULT_FILTER_ID);
  const [demoTheme, setDemoTheme] = useState<StripPaperTheme>("boarding-pass");
  const [demoStamp, setDemoStamp] = useState<StripStampId>("postmark");
  const [heroTrack, setHeroTrack] = useState<RealMusicTrack | null>(null);
  const [isPlayingHeroTrack, setIsPlayingHeroTrack] = useState(false);
  const [routeContexts, setRouteContexts] = useState<{
    a: CityLiveContext | null;
    b: CityLiveContext | null;
  }>({ a: null, b: null });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const route = SHOWCASE_ROUTES[selectedRouteIdx];
  const filterPreset = getCameraFilterById(demoFilter);
  const themeSpec = STRIP_THEMES[demoTheme] ?? STRIP_THEMES["rosy-paper"];
  const stampMeta = STRIP_STAMPS.find((s) => s.id === demoStamp);

  useEffect(() => {
    let active = true;
    fetch("/api/music/search")
      .then((r) => (r.ok ? r.json() : { tracks: [] }))
      .then((data: { tracks?: RealMusicTrack[] }) => {
        if (active && data.tracks && data.tracks.length > 0) {
          setHeroTrack(data.tracks[0]);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
      audioRef.current?.pause();
    };
  }, []);

  const toggleHeroTrack = () => {
    if (!heroTrack) return;
    if (isPlayingHeroTrack) {
      audioRef.current?.pause();
      setIsPlayingHeroTrack(false);
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setIsPlayingHeroTrack(false);
    }
    audioRef.current.src = heroTrack.previewPath;
    audioRef.current.volume = 0.65;
    void audioRef.current
      .play()
      .then(() => setIsPlayingHeroTrack(true))
      .catch(() => setIsPlayingHeroTrack(false));
  };

  return (
    <div className="landing-page">
      {/* Warm Literary Editorial Topbar */}
      <header className="journal-topbar">
        <div className="journal-topbar-inner">
          <Link href="/" className="brand-wordmark">
            <span className="brand-pine-dot" aria-hidden="true" />
            <span>{BRAND.wordmark}</span>
          </Link>

          <nav className="topbar-links" aria-label="Navigasi utama">
            <a href="#motion-result" className="topbar-link">
              Motion
            </a>
            <a href="#peta" className="topbar-link">
              Peta
            </a>
            <a href="#kustom" className="topbar-link">
              Bingkai
            </a>
            <a href="#cara-kerja" className="topbar-link">
              Cara Kerja
            </a>
          </nav>

          <Link href="/booth" className="journal-nav-cta" data-testid="nav-start-booth">
            <span>Mulai Sesi</span>
            <span className="cta-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </header>

      {/* HERO SECTION: Inspired directly by References 1 & 2 (Warm Paper × Forest Pine Clock × Postal Envelope Photo Stack) */}
      <section className="journal-hero">
        <div className="hero-copy-col">
          <p className="hero-handwritten-kicker">
            Different cities, brighter days
            <svg
              className="hand-sparks"
              width="22"
              height="16"
              viewBox="0 0 22 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 13L9 3M12 14L19 7"
                stroke="#E85D26"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </p>

          <h1 className="journal-hero-title">
            Ubah jarak jadi
            <span className="journal-hero-script">
              cerita bersama.
              <svg
                className="terracotta-underline"
                viewBox="0 0 280 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 10.5C72 3.5 198 2.5 277 9"
                  stroke="#E85D26"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="hero-lead">{BRAND.landingDescription}</p>

          <div className="hero-cta-group">
            <Link href="/booth" className="journal-cta-btn" data-testid="hero-start-booth">
              <span>Mulai Sesi Photobooth</span>
              <span className="cta-arrow" aria-hidden="true">
                →
              </span>
            </Link>
            <a href="#motion-result" className="journal-ghost-btn">
              Lihat hasil motion
            </a>
          </div>

          <p className="hero-meta-note">{BRAND.privacyNotice}</p>
        </div>

        {/* Right Hero Showcase: Deep Forest Pine Live Clock + Notification Cards (Ref 1) beside Postal Envelope Couple Strip (Ref 2) */}
        <div className="hero-journal-showcase" aria-label="Pratinjau jurnal dan kartu dua kota">
          {/* Left Column: Deep Forest Pine Clock & Activity Card (Ref 1 Screen 2!) */}
          <div className="hero-left-cards">
            <div className="pine-clock-card">
              <div className="pine-clock-top">
                <span className="pine-handwritten">Two Cities · One Story</span>
                <span className="pine-live-pill">Live</span>
              </div>
              <p className="pine-date-label">{formatWarmTodayDate()}</p>
              <div className="pine-clock-time">{routeContexts.a?.localTime ?? "19:41"}</div>
              <p className="pine-clock-sub">
                Jakarta {routeContexts.a ? `${routeContexts.a.tempC}°` : "28°"} · Tokyo{" "}
                {routeContexts.b
                  ? `${routeContexts.b.localTime} (${routeContexts.b.tempC}°)`
                  : "21:41 (14°)"}
              </p>

              {/* Warm Cream Notification Stack (Ref 1 Screen 2) */}
              <div className="pine-notif-stack">
                <div className="pine-notif-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/samples/pose-1-left.jpg" alt="Raka" className="pine-notif-avatar" />
                  <div className="pine-notif-copy">
                    <div className="pine-notif-head">
                      <strong>Raka</strong>
                      <span>now</span>
                    </div>
                    <p>Mengirim 4 pose dari Jakarta</p>
                  </div>
                </div>

                <div className="pine-notif-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/samples/pose-1-right.jpg" alt="Nadia" className="pine-notif-avatar" />
                  <div className="pine-notif-copy">
                    <div className="pine-notif-head">
                      <strong>Nadia</strong>
                      <span>2m</span>
                    </div>
                    <p>Melengkapi pose dari Tokyo</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Warm Now-Playing Studio Track Card (Real Deezer API) */}
            <div className="journal-music-card">
              {heroTrack?.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={heroTrack.coverUrl} alt={heroTrack.title} className="hero-music-art" />
              ) : (
                <div className="hero-music-art is-placeholder" aria-hidden="true" />
              )}
              <div className="hero-music-info">
                <span className="hero-music-label">Soundtrack</span>
                <span className="hero-music-title">
                  {heroTrack ? heroTrack.title : "Hey There Delilah"}
                </span>
                <span className="hero-music-artist">
                  {heroTrack ? heroTrack.artist : "Plain White T's"}
                </span>
              </div>
              <button
                type="button"
                className="hero-music-play"
                onClick={toggleHeroTrack}
                disabled={!heroTrack}
                aria-label={isPlayingHeroTrack ? "Jeda lagu" : "Putar lagu"}
              >
                {isPlayingHeroTrack ? "❚❚" : "▶"}
              </button>
            </div>
          </div>

          {/* Right Column: Tactile Postal Envelope + 4-Pose Editorial Strip (Ref 2 Screen 1) */}
          <div className="envelope-strip-wrap">
            <div className="envelope-sticky-tag" aria-hidden="true">
              Jakarta ♡ Tokyo
            </div>
            <div className="envelope-postage-stamp" aria-hidden="true">
              <span>JKT ✈ TYO</span>
              <small>5,784 KM</small>
            </div>

            <div className="hero-sample-strip">
              {SAMPLE_POSES.map((src, i) => (
                <div key={src} className="hero-sample-frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`Contoh pose photobooth pasangan ${i + 1}`}
                    className="hero-sample-img"
                  />
                </div>
              ))}
              <div className="hero-sample-footer">
                <span className="strip-footer-script">Raka &amp; Nadia</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1.5: AUTOPLAY MOTION GRAPHIC RESULT SHOWCASE */}
      <MotionShowcaseSection />

      {/* SECTION 2: "See your journey on a map" (Ref 2 Screen 2 — Real Esri World Topo Map) */}
      <section id="peta" className="landing-section">
        <div className="section-heading-row">
          <div>
            <span className="section-eyebrow">Peta Perjalanan Nyata</span>
            <h2 className="journal-section-title">
              Lihat jarak kalian <em className="accent-sage">di atas peta.</em>
            </h2>
          </div>
          <div className="route-selector-pills" role="tablist" aria-label="Pilih contoh rute kota">
            {SHOWCASE_ROUTES.map((r, idx) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={selectedRouteIdx === idx}
                className={`subtle-chip ${selectedRouteIdx === idx ? "is-active" : ""}`}
                onClick={() => setSelectedRouteIdx(idx)}
              >
                {r.cityA} — {r.cityB}
              </button>
            ))}
          </div>
        </div>

        <div className="journal-map-showcase">
          <div className="journal-map-frame">
            <RealMapCanvas
              cityA={route.cityA}
              pointA={route.pointA}
              cityB={route.cityB}
              pointB={route.pointB}
              vehicle={route.vehicle}
              avatarASrc="/samples/pose-1-left.jpg"
              avatarBSrc="/samples/pose-1-right.jpg"
              width={640}
              height={460}
              onContextsLoaded={(a, b) => setRouteContexts({ a, b })}
            />
            <div className="showcase-map-caption">
              <span>
                {route.cityA}
                {routeContexts.a
                  ? ` · ${routeContexts.a.localTime}, ${routeContexts.a.tempC}°C`
                  : ""}
              </span>
              <span className="caption-divider">—</span>
              <span>
                {route.cityB}
                {routeContexts.b
                  ? ` · ${routeContexts.b.localTime}, ${routeContexts.b.tempC}°C`
                  : ""}
              </span>
            </div>
          </div>

          <div className="journal-recap-aside">
            <div className="recap-folder-card">
              <div className="recap-folder-tab">Journey Recap</div>
              <div className="recap-folder-body">
                <div className="recap-stamp-circle" aria-hidden="true">
                  <span>{route.cityA.slice(0, 3).toUpperCase()}</span>
                  <strong>✈</strong>
                  <span>{route.cityB.slice(0, 3).toUpperCase()}</span>
                </div>
                <h3 className="recap-folder-title">
                  {route.cityA} ke {route.cityB}
                </h3>
                <p className="recap-folder-note">
                  Peta geografis sungguhan, cuaca aktual kedua kota, dan animasi perjalanan yang
                  siap diekspor ke IG Story 9:16 atau Feed 3:4.
                </p>

                <div className="recap-stats-row">
                  <div>
                    <strong>{route.km}</strong>
                    <span>Jarak</span>
                  </div>
                  <div>
                    <strong>4 Pose</strong>
                    <span>2×4 Strip</span>
                  </div>
                  <div>
                    <strong>24 Jam</strong>
                    <span>Link Aktif</span>
                  </div>
                </div>

                <Link href="/booth" className="journal-cta-btn is-full">
                  <span>Buat Rute Kalian</span>
                  <span className="cta-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: "Make it yours" (Ref 2 Screen 3 — Interactive 6 Film Filters + 6 Thematic Frames + Stamps) */}
      <section id="kustom" className="landing-section">
        <div className="section-heading-row is-compact">
          <div>
            <span className="section-eyebrow">Personalisasi Strip</span>
            <h2 className="journal-section-title">
              Jadikan benar-benar <em className="accent-wisteria">milik kalian.</em>
            </h2>
          </div>
        </div>

        <div className="showcase-grid">
          <div className="journal-preview-card">
            <div
              className={`mini-themed-strip is-theme-${demoTheme}`}
              style={{ backgroundColor: themeSpec.paperBg, color: themeSpec.footerColor }}
            >
              {demoTheme === "boarding-pass" && (
                <div className="strip-ticket-top">
                  <span>BOARDING PASS</span>
                  <span>JKT ✈ TYO</span>
                </div>
              )}
              {demoTheme === "film-35mm" && (
                <div className="strip-film-header">
                  <span>KODAK 400</span>
                  <span>SEEYOU BABE</span>
                </div>
              )}
              <div className="showcase-dual-frames">
                {SAMPLE_POSES.slice(0, 2).map((src, idx) => (
                  <div key={src} className="showcase-portrait-box">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Pratinjau ${filterPreset.name} ${idx + 1}`}
                      className="showcase-portrait-img"
                      style={{ filter: filterPreset.cssFilter }}
                    />
                  </div>
                ))}
              </div>
              <div className="mini-strip-footer">
                <div>
                  <span className="strip-couple-names">Raka &amp; Nadia</span>
                  <span className="strip-love-note">Sampai jumpa bulan depan</span>
                </div>
                {stampMeta && stampMeta.id !== "none" && (
                  <span className={`strip-stamp-badge is-stamp-${stampMeta.id}`}>
                    {stampMeta.text}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="journal-customizer-stack">
            <CameraFilterBar activeFilter={demoFilter} onSelect={setDemoFilter} />

            <div className="filter-bar-card">
              <div className="filter-bar-head">
                <span className="filter-bar-title">Bingkai Jurnal</span>
                <span className="filter-bar-active-name">{themeSpec.label}</span>
              </div>
              <div
                className="filter-chip-scroller"
                role="radiogroup"
                aria-label="Pilih bingkai strip"
              >
                {VISIBLE_STRIP_THEMES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    role="radio"
                    aria-checked={demoTheme === st.id}
                    className={`filter-chip-btn ${demoTheme === st.id ? "is-selected" : ""}`}
                    onClick={() => setDemoTheme(st.id)}
                  >
                    <span
                      className="filter-chip-swatch"
                      style={{ background: st.swatch }}
                      aria-hidden="true"
                    />
                    <span className="filter-chip-label">{st.shortLabel}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-bar-card">
              <div className="filter-bar-head">
                <span className="filter-bar-title">Stempel Kertas</span>
                <span className="filter-bar-active-name">{stampMeta?.label}</span>
              </div>
              <div className="quick-city-row">
                {STRIP_STAMPS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`subtle-chip ${demoStamp === s.id ? "is-active" : ""}`}
                    onClick={() => setDemoStamp(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: "Keep every moment in a journey" (Ref 2 Screens 4-6 — 3-Step Diary Card) */}
      <section id="cara-kerja" className="landing-section">
        <div className="section-heading-row is-compact">
          <div>
            <span className="section-eyebrow">Cara Kerja</span>
            <h2 className="journal-section-title">
              Simpan setiap momen dalam <em className="accent-terracotta">satu perjalanan.</em>
            </h2>
          </div>
        </div>

        <div className="steps-editorial-grid">
          {BRAND.howItWorks.map((item) => (
            <article key={item.step} className="diary-step-card">
              <span className="diary-step-badge">{item.step}</span>
              <h3 className="step-editorial-title">{item.title}</h3>
              <p className="step-editorial-desc">{item.detail}</p>
            </article>
          ))}
        </div>

        <div className="landing-final-cta is-pine-cta">
          <p className="pine-cta-script">Different cities, same moment.</p>
          <h2 className="final-cta-serif">Siap membuat cerita kalian hari ini?</h2>
          <p className="final-cta-sub">
            Tidak perlu login atau instal aplikasi. Buka studio, atur kota dan lagu, lalu kirim
            tautannya ke pasanganmu.
          </p>
          <Link href="/booth" className="journal-cta-btn is-light">
            <span>Buka Studio Photobooth</span>
            <span className="cta-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </section>

      <footer className="calm-footer">
        <div className="calm-footer-inner">
          <span>{BRAND.appName}</span>
          <div className="calm-footer-links">
            <Link href="/booth">Studio</Link>
            <a href={BRAND.creditUrl} target="_blank" rel="noopener noreferrer">
              Instagram {BRAND.creditHandle}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
