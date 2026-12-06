"use client";

import { CAMERA_FILTERS, type CameraFilterId } from "@/config/filters";

interface CameraFilterBarProps {
  value: CameraFilterId;
  onChange: (filterId: CameraFilterId) => void;
  disabled?: boolean;
}

export function CameraFilterBar({ value, onChange, disabled = false }: CameraFilterBarProps) {
  return (
    <div className="filter-bar-wrap" aria-label="Pilih filter kamera" data-testid="camera-filter-bar">
      <div className="filter-bar-head">
        <span className="filter-bar-label">🎨 FILTER KAMERA</span>
        <span className="filter-bar-active">
          {CAMERA_FILTERS.find((f) => f.id === value)?.name ?? "Kodak Film"}
        </span>
      </div>
      <div className="filter-chip-scroll" role="radiogroup" aria-label="Filter kamera">
        {CAMERA_FILTERS.map((preset) => {
          const active = preset.id === value;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`filter-chip ${active ? "is-active" : ""}`}
              onClick={() => onChange(preset.id)}
              disabled={disabled}
              data-testid={`filter-chip-${preset.id}`}
            >
              <span
                className="filter-swatch"
                style={{ background: preset.swatch }}
                aria-hidden="true"
              >
                {preset.badge}
              </span>
              <span>{preset.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
