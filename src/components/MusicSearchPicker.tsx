"use client";

import { useEffect, useRef, useState } from "react";
import type { RealMusicTrack } from "@/app/api/music/search/route";

interface MusicSearchPickerProps {
  selectedTrack: RealMusicTrack | null;
  onSelectTrack: (track: RealMusicTrack | null) => void;
  compact?: boolean;
}

export function MusicSearchPicker({
  selectedTrack,
  onSelectTrack,
  compact = false,
}: MusicSearchPickerProps) {
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState<RealMusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const debounceRef = useRef<number | null>(null);

  // Load 4 curated calm real tracks on mount
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/music/search")
      .then((r) => (r.ok ? r.json() : { tracks: [] }))
      .then((data: { tracks?: RealMusicTrack[] }) => {
        if (!active) return;
        const list = data.tracks ?? [];
        setTracks(list);
        if (!selectedTrack && list.length > 0) {
          onSelectTrack(list[0]);
        }
      })
      .catch(() => {
        if (active) setTracks([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const handleSearch = (text: string) => {
    setQuery(text);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);

    debounceRef.current = window.setTimeout(async () => {
      setLoading(true);
      try {
        const url = text.trim()
          ? `/api/music/search?q=${encodeURIComponent(text.trim())}`
          : "/api/music/search";
        const res = await fetch(url);
        if (res.ok) {
          const data = (await res.json()) as { tracks?: RealMusicTrack[] };
          setTracks(data.tracks ?? []);
        }
      } catch {
        // Keep current list on transient error
      } finally {
        setLoading(false);
      }
    }, 320);
  };

  const togglePlayPreview = (track: RealMusicTrack) => {
    if (playingId === track.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setPlayingId(null);
    }
    audioRef.current.pause();
    audioRef.current.src = track.previewPath;
    audioRef.current.volume = 0.72;
    void audioRef.current.play().then(() => {
      setPlayingId(track.id);
    }).catch(() => {
      setPlayingId(null);
    });
  };

  return (
    <div className={`music-picker-card ${compact ? "is-compact" : ""}`}>
      <div className="location-card-head">
        <span className="field-label">Lagu pengiring</span>
        {selectedTrack && (
          <span className="music-selected-badge">
            {selectedTrack.title} · {selectedTrack.artist}
          </span>
        )}
      </div>

      <div className="location-search-wrap">
        <input
          type="text"
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Cari lagu apa saja (LANY, Wave to Earth, NIKI, Hindia...)"
          className="calm-input"
          aria-label="Cari lagu pengiring"
          data-testid="input-music-search"
        />
        {loading && <span className="input-loading-dot" aria-hidden="true" />}
      </div>

      <div className="music-track-list" role="listbox" aria-label="Daftar lagu">
        {tracks.slice(0, compact ? 4 : 5).map((t) => {
          const isSelected = selectedTrack?.id === t.id;
          const isPlaying = playingId === t.id;
          return (
            <div
              key={t.id}
              className={`music-track-row ${isSelected ? "is-selected" : ""}`}
            >
              <button
                type="button"
                className="music-track-main"
                onClick={() => onSelectTrack(t)}
              >
                {t.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={t.coverUrl}
                    alt={t.title}
                    className="music-cover-thumb"
                    loading="lazy"
                  />
                ) : (
                  <span className="music-cover-thumb is-fallback" aria-hidden="true" />
                )}
                <span className="music-track-meta">
                  <span className="music-track-title">{t.title}</span>
                  <span className="music-track-artist">{t.artist}</span>
                </span>
              </button>

              <button
                type="button"
                className={`music-preview-btn ${isPlaying ? "is-playing" : ""}`}
                onClick={() => togglePlayPreview(t)}
                aria-label={isPlaying ? `Jeda ${t.title}` : `Putar pratinjau ${t.title}`}
              >
                {isPlaying ? "Jeda" : "Putar"}
              </button>
            </div>
          );
        })}

        {!loading && tracks.length === 0 && (
          <p className="field-hint">
            Lagu tidak ditemukan. Coba kata kunci lain atau gunakan audio bawaan.
          </p>
        )}
      </div>
    </div>
  );
}
