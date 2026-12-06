"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { RealMusicTrack } from "@/app/api/music/search/route";
import { CameraFilterBar } from "@/components/CameraFilterBar";
import { RealMapCanvas } from "@/components/RealMapCanvas";
import { BRAND } from "@/config/brand";
import { type CameraFilterId, DEFAULT_FILTER_ID, getCameraFilterById } from "@/config/filters";
import type { CityLiveContext } from "@/lib/flight-map-renderer";
import type { TravelVehicle } from "@/lib/geo";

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
    km: "118 km",
    vehicle: "car",
  },
];

const SAMPLE_POSES = [
  "/samples/pose-1-full.jpg",
  "/samples/pose-2-full.jpg",
  "/samples/pose-3-full.jpg",
  "/samples/pose-4-full.jpg",
];

export function LandingPage() {
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [demoFilter, setDemoFilter] = useState<CameraFilterId>(DEFAULT_FILTER_ID);
  const [heroTrack, setHeroTrack] = useState<RealMusicTrack | null>(null);
  const [isPlayingHeroTrack, setIsPlayingHeroTrack] = useState(false);
  const [routeContexts, setRouteContexts] = useState<{
    a: CityLiveContext | null;
    b: CityLiveContext | null;
  }>({ a: null, b: null });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const route = SHOWCASE_ROUTES[selectedRouteIdx];
  const filterPreset = getCameraFilterById(demoFilter);

  // Load 1 real curated track for the calm frosted Now-Playing hero widget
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
      {/* Floating Translucent Apple-Style Top Navigation */}
      <header className="glass-topbar">
        <div className="glass-topbar-inner">
          <Link href="/" className="brand-wordmark">
            <span className="brand-dot" aria-hidden="true" />
            <span>{BRAND.wordmark}</span>
          </Link>

          <nav className="topbar-links" aria-label="Navigasi utama">
            <a href="#contoh" className="topbar-link">
              Contoh
            </a>
            <a href="#cara-kerja" className="topbar-link">
              Cara Kerja
            </a>
            <Link href="/promo" className="topbar-link">
              Promo
            </Link>
          </nav>

          <Link href="/booth" className="pill-btn pill-btn-primary pill-btn-nav" data-testid="nav-start-booth">
            Mulai Sesi
          </Link>
        </div>
      </header>

      {/* HERO SECTION: Calm Editorial Typography × Layered iOS Webcore Collage */}
      <section className="landing-hero">
        <div className="hero-copy-col">
          <div className="ios-status-chip">
            <span className="status-live-dot" aria-hidden="true" />
            <span>Long distance photobooth</span>
          </div>

          <h1 className="hero-serif-title">
            Dua kota,
            <br />
            <em>satu bingkai yang tenang.</em>
          </h1>

          <p className="hero-lead">{BRAND.landingDescription}</p>

          <div className="hero-cta-group">
            <Link href="/booth" className="pill-btn pill-btn-primary" data-testid="hero-start-booth">
              Mulai Sesi Photobooth
            </Link>
            <a href="#contoh" className="pill-btn pill-btn-ghost">
              Lihat Contoh Peta
            </a>
          </div>

          <p className="hero-meta-note">{BRAND.privacyNotice}</p>
        </div>

        {/* Right Showcase: Balanced Side-by-Side iOS Webcore Collage (Zero Face Overlap) */}
        <div className="hero-collage-col" aria-label="Pratinjau photostrip dan kartu iOS">
          <div className="hero-collage-canvas">
            {/* Left Stack: Authentic Frosted iOS AirDrop + Now Playing Cards */}
            <div className="hero-ios-stack">
              <div className="ios-glass-card hero-airdrop-float">
                <div className="ios-airdrop-kicker">AirDrop</div>
                <p className="ios-airdrop-body">
                  <strong>Raka</strong> dari Jakarta mengirim 4 pose photobooth.
                </p>
                <div className="ios-airdrop-buttons">
                  <a href="#contoh" className="ios-sheet-btn is-muted">
                    Lihat dulu
                  </a>
                  <Link href="/booth" className="ios-sheet-btn is-primary">
                    Terima
                  </Link>
                </div>
              </div>

              <div className="ios-glass-card hero-music-float">
                {heroTrack?.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={heroTrack.coverUrl} alt={heroTrack.title} className="hero-music-art" />
                ) : (
                  <div className="hero-music-art is-placeholder" aria-hidden="true" />
                )}
                <div className="hero-music-info">
                  <span className="hero-music-label">Now Playing</span>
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

            {/* Right: Crisp 4-pose real editorial couple photostrip */}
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
                <span>{BRAND.wordmark}</span>
                <span>Jakarta — Tokyo · 5,784 km</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: LIVE REAL MAP TILES & INTERACTIVE FILM FILTER SHOWCASE */}
      <section id="contoh" className="landing-section">
        <div className="section-heading-row">
          <div>
            <span className="section-eyebrow">Peta Nyata &amp; Filter Film</span>
            <h2 className="section-serif-title">
              Bukan ilustrasi kaku — <em>peta sungguhan</em> antar kota kalian.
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

        <div className="showcase-grid">
          {/* Live Real CartoDB Voyager Map with Open-Meteo real weather & clock */}
          <div className="showcase-map-card">
            <RealMapCanvas
              cityA={route.cityA}
              pointA={route.pointA}
              cityB={route.cityB}
              pointB={route.pointB}
              vehicle={route.vehicle}
              avatarASrc="/samples/pose-1-left.jpg"
              avatarBSrc="/samples/pose-1-right.jpg"
              width={560}
              height={460}
              onContextsLoaded={(a, b) => setRouteContexts({ a, b })}
            />
            <div className="showcase-map-caption">
              <span>
                {route.cityA}
                {routeContexts.a ? ` · ${routeContexts.a.localTime}, ${routeContexts.a.tempC}°C` : ""}
              </span>
              <span className="caption-divider">—</span>
              <span>
                {route.cityB}
                {routeContexts.b ? ` · ${routeContexts.b.localTime}, ${routeContexts.b.tempC}°C` : ""}
              </span>
            </div>
          </div>

          {/* Interactive 6-Filter Live Film Preview on Real Generated Portraits */}
          <div className="showcase-filter-card">
            <div className="showcase-filter-stage">
              <div className="showcase-dual-frames">
                {SAMPLE_POSES.slice(0, 2).map((src, idx) => (
                  <div key={src} className="showcase-portrait-box">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Pratinjau filter ${filterPreset.name} pose ${idx + 1}`}
                      className="showcase-portrait-img"
                      style={{ filter: filterPreset.cssFilter }}
                    />
                  </div>
                ))}
              </div>
              <p className="showcase-filter-desc">
                Coba ketuk 6 karakter warna film di bawah. Filter yang kamu pilih akan langsung diterapkan saat mengambil foto maupun mengunggah dari galeri.
              </p>
            </div>

            <CameraFilterBar activeFilter={demoFilter} onSelect={setDemoFilter} />
          </div>
        </div>
      </section>

      {/* SECTION 3: 3-STEP QUIET FLOW */}
      <section id="cara-kerja" className="landing-section">
        <div className="section-heading-row is-compact">
          <div>
            <span className="section-eyebrow">Cara Kerja</span>
            <h2 className="section-serif-title">
              Tiga langkah sederhana, <em>tanpa instal aplikasi.</em>
            </h2>
          </div>
        </div>

        <div className="steps-editorial-grid">
          {BRAND.howItWorks.map((item) => (
            <article key={item.step} className="step-editorial-card">
              <span className="step-editorial-num">{item.step}</span>
              <h3 className="step-editorial-title">{item.title}</h3>
              <p className="step-editorial-desc">{item.detail}</p>
            </article>
          ))}
        </div>

        <div className="landing-final-cta">
          <h2 className="final-cta-serif">
            Siap membuat bingkai kalian hari ini?
          </h2>
          <p className="final-cta-sub">
            Tidak perlu login. Atur kota, pilih lagu favorit, dan kirim tautannya ke pasanganmu.
          </p>
          <Link href="/booth" className="pill-btn pill-btn-primary">
            Buka Studio Photobooth
          </Link>
        </div>
      </section>

      {/* Subtle Editorial Footer */}
      <footer className="calm-footer">
        <div className="calm-footer-inner">
          <span>{BRAND.appName}</span>
          <div className="calm-footer-links">
            <Link href="/booth">Studio</Link>
            <Link href="/promo">Film Promo</Link>
            <a href={BRAND.creditUrl} target="_blank" rel="noopener noreferrer">
              Instagram {BRAND.creditHandle}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
