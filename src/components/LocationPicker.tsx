"use client";

import { useEffect, useRef, useState } from "react";
import type { GeocodeResult } from "@/app/api/geocode/route";
import type { CityLiveContext } from "@/lib/flight-map-renderer";
import {
  type GeoPoint,
  findCityByName,
  findNearestCity,
  roundCoordinateForPrivacy,
} from "@/lib/geo";

export interface SelectedLocation {
  city: string;
  point: GeoPoint | null;
  source: "gps" | "manual";
}

interface LocationPickerProps {
  label: string;
  value: SelectedLocation;
  onChange: (loc: SelectedLocation) => void;
  compact?: boolean;
}

const QUICK_CITIES = [
  { name: "Jakarta", lat: -6.21, lng: 106.85 },
  { name: "Bandung", lat: -6.91, lng: 107.62 },
  { name: "Surabaya", lat: -7.26, lng: 112.75 },
  { name: "Tokyo", lat: 35.68, lng: 139.69 },
  { name: "Seoul", lat: 37.57, lng: 126.98 },
  { name: "Singapore", lat: 1.35, lng: 103.82 },
];

export function LocationPicker({ label, value, onChange, compact }: LocationPickerProps) {
  const [query, setQuery] = useState(value.city);
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "locating" | "error">("idle");
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [liveContext, setLiveContext] = useState<CityLiveContext | null>(null);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    setQuery(value.city);
  }, [value.city]);

  // Fetch calm live local clock & temperature via Open-Meteo API
  useEffect(() => {
    if (!value.point) {
      setLiveContext(null);
      return;
    }
    let active = true;
    fetch(`/api/city-context?lat=${value.point.lat}&lng=${value.point.lng}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CityLiveContext | null) => {
        if (active && data && typeof data.tempC === "number") {
          setLiveContext(data);
        }
      })
      .catch(() => {
        if (active) setLiveContext(null);
      });
    return () => {
      active = false;
    };
  }, [value.point]);

  const handleInputChange = (text: string) => {
    setQuery(text);
    setGpsMessage(null);
    const localMatch = findCityByName(text);
    onChange({
      city: text,
      point: localMatch ? { lat: localMatch.lat, lng: localMatch.lng } : value.point,
      source: "manual",
    });

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (text.trim().length < 2) {
      setResults([]);
      setDropdownOpen(false);
      return;
    }

    setSearching(true);
    debounceRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(text.trim())}`);
        if (res.ok) {
          const data = (await res.json()) as { results?: GeocodeResult[] };
          setResults(data.results ?? []);
          setDropdownOpen((data.results ?? []).length > 0);
        }
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 260);
  };

  const handleSelectResult = (item: GeocodeResult) => {
    setQuery(item.name);
    setDropdownOpen(false);
    setResults([]);
    setGpsMessage(null);
    onChange({
      city: item.name,
      point: { lat: item.lat, lng: item.lng },
      source: "manual",
    });
  };

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("error");
      setGpsMessage("Browser ini belum mendukung GPS. Silakan ketik nama kotamu.");
      return;
    }

    setGpsStatus("locating");
    setGpsMessage("Mendeteksi kota dari lokasi perangkat...");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = roundCoordinateForPrivacy(pos.coords.latitude);
        const lng = roundCoordinateForPrivacy(pos.coords.longitude);
        let resolvedName = findNearestCity(lat, lng).city.name;

        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
          if (res.ok) {
            const data = (await res.json()) as { result?: GeocodeResult };
            if (data.result?.name && data.result.name !== "Lokasi Saat Ini") {
              resolvedName = data.result.name;
            }
          }
        } catch {
          // Use nearest city fallback cleanly
        }

        setGpsStatus("idle");
        setGpsMessage(null);
        setQuery(resolvedName);
        setDropdownOpen(false);
        onChange({
          city: resolvedName,
          point: { lat, lng },
          source: "gps",
        });
      },
      () => {
        setGpsStatus("error");
        setGpsMessage("Izin lokasi tidak aktif. Ketik nama kotamu secara manual di bawah.");
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300_000 },
    );
  };

  return (
    <div className={`location-card ${compact ? "is-compact" : ""}`}>
      <div className="location-card-head">
        <span className="field-label">{label}</span>
        <button
          type="button"
          className="inline-action-btn"
          onClick={handleUseGps}
          disabled={gpsStatus === "locating"}
          data-testid="btn-gps-locate"
        >
          {gpsStatus === "locating" ? "Mendeteksi..." : "Gunakan GPS"}
        </button>
      </div>

      <div className="location-search-wrap">
        <input
          type="text"
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setDropdownOpen(true);
          }}
          onBlur={() => {
            window.setTimeout(() => setDropdownOpen(false), 180);
          }}
          placeholder="Cari kota mana pun (mis. Bandung, Tokyo, Melbourne)"
          className="calm-input"
          aria-label={label}
          data-testid="input-city-name"
          autoComplete="off"
        />
        {searching && <span className="input-loading-dot" aria-hidden="true" />}

        {dropdownOpen && results.length > 0 && (
          <ul className="geocode-dropdown" role="listbox" aria-label="Hasil pencarian kota">
            {results.map((item) => (
              <li key={`${item.name}-${item.lat}-${item.lng}`}>
                <button
                  type="button"
                  className="geocode-option"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectResult(item);
                  }}
                >
                  <span className="geocode-option-name">{item.name}</span>
                  <span className="geocode-option-sub">{item.display}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="quick-city-row" aria-label="Kota populer">
        {QUICK_CITIES.map((c) => {
          const active = value.city.trim().toLowerCase() === c.name.toLowerCase();
          return (
            <button
              key={c.name}
              type="button"
              className={`subtle-chip ${active ? "is-active" : ""}`}
              onClick={() =>
                handleSelectResult({
                  name: c.name,
                  country: "",
                  display: c.name,
                  lat: c.lat,
                  lng: c.lng,
                })
              }
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {value.point && value.city.trim() && (
        <div className="city-live-meta" data-testid="city-live-meta">
          <span>
            {value.city} ({value.point.lat.toFixed(2)}, {value.point.lng.toFixed(2)})
          </span>
          {liveContext && (
            <span className="city-live-weather">
              {liveContext.localTime} · {liveContext.condition} {liveContext.tempC}°C
            </span>
          )}
        </div>
      )}

      {gpsMessage && (
        <p className={`field-hint ${gpsStatus === "error" ? "is-error" : ""}`}>{gpsMessage}</p>
      )}
    </div>
  );
}
