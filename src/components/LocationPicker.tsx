"use client";

import { useState } from "react";
import { MapPinIcon } from "@/components/Icons";
import {
  CITY_PRESETS,
  type GeoPoint,
  findCityByName,
  findNearestCity,
  roundCoordinateForPrivacy,
} from "@/lib/geo";

export interface SelectedLocation {
  city: string;
  point?: GeoPoint;
  source: "gps" | "manual";
}

interface LocationPickerProps {
  idPrefix: string;
  label: string;
  placeholder: string;
  value: SelectedLocation;
  onChange: (next: SelectedLocation) => void;
}

export function LocationPicker({
  idPrefix,
  label,
  placeholder,
  value,
  onChange,
}: LocationPickerProps) {
  const [locating, setLocating] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);

  const handleCityTextChange = (raw: string) => {
    setGpsFeedback(null);
    const matched = findCityByName(raw);
    onChange({
      city: raw,
      point: matched ? { lat: matched.lat, lng: matched.lng } : undefined,
      source: "manual",
    });
  };

  const handleRequestGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsFeedback("GPS tidak didukung browser ini — pilih kotamu secara manual di bawah.");
      return;
    }

    setLocating(true);
    setGpsFeedback("Meminta izin lokasi (hanya level kota)...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const safeLat = roundCoordinateForPrivacy(pos.coords.latitude);
        const safeLng = roundCoordinateForPrivacy(pos.coords.longitude);
        const nearest = findNearestCity(safeLat, safeLng);
        onChange({
          city: nearest.city.name,
          point: { lat: safeLat, lng: safeLng },
          source: "gps",
        });
        setGpsFeedback(
          `Lokasi terdeteksi: ${nearest.city.name} (${safeLat.toFixed(2)}, ${safeLng.toFixed(2)} — dibulatkan level kota)`,
        );
        setLocating(false);
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Izin lokasi ditolak — silakan ketik atau pilih kotamu secara manual."
            : "Lokasi belum terjangkau — pilih kotamu dari daftar kota.";
        setGpsFeedback(msg);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 300_000 },
    );
  };

  const datalistId = `${idPrefix}-cities-datalist`;

  return (
    <div className="location-card">
      <div className="location-card-header">
        <label htmlFor={`${idPrefix}-city-input`} className="field-label" style={{ marginBottom: 0 }}>
          {label}
        </label>
        <button
          type="button"
          className="gps-chip-btn"
          onClick={handleRequestGps}
          disabled={locating}
          data-testid={`${idPrefix}-gps-btn`}
        >
          <MapPinIcon size={12} />
          <span>{locating ? "Mendeteksi..." : "Izinkan Lokasi"}</span>
        </button>
      </div>

      <input
        id={`${idPrefix}-city-input`}
        list={datalistId}
        type="text"
        maxLength={28}
        placeholder={placeholder}
        className="editorial-input"
        value={value.city}
        onChange={(e) => handleCityTextChange(e.target.value)}
        data-testid={`${idPrefix}-city-input`}
      />

      <datalist id={datalistId}>
        {CITY_PRESETS.map((c) => (
          <option key={`${c.name}-${c.code}`} value={c.name}>
            {c.name}, {c.country} ({c.code})
          </option>
        ))}
      </datalist>

      <div className="location-meta-row">
        {value.point ? (
          <span className="editorial-mono location-ok">
            ✓ {value.city} ({value.point.lat.toFixed(2)}, {value.point.lng.toFixed(2)})
          </span>
        ) : (
          <span className="location-hint">
            Pilih dari daftar atau klik <strong>Izinkan Lokasi</strong> agar jarak km &amp; pesawat akurat.
          </span>
        )}
      </div>

      {gpsFeedback && <p className="location-feedback">{gpsFeedback}</p>}
    </div>
  );
}
