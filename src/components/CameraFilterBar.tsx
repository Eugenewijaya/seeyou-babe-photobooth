"use client";

import { CAMERA_FILTERS, type CameraFilterId } from "@/config/filters";

interface CameraFilterBarProps {
  activeFilter: CameraFilterId;
  onSelect: (filterId: CameraFilterId) => void;
  disabled?: boolean;
}

export function CameraFilterBar({ activeFilter, onSelect, disabled }: CameraFilterBarProps) {
  const current = CAMERA_FILTERS.find((f) => f.id === activeFilter) ?? CAMERA_FILTERS[0];

  return (
    <div className="filter-bar-card" aria-label="Pilihan filter film">
      <div className="filter-bar-head">
        <span className="filter-bar-title">Filter Film</span>
        <span className="filter-bar-active-name">{current.name}</span>
      </div>

      <div className="filter-chip-scroller" role="radiogroup" aria-label="Pilih filter kamera">
        {CAMERA_FILTERS.map((preset) => {
          const selected = preset.id === activeFilter;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              className={`filter-chip-btn ${selected ? "is-selected" : ""}`}
              onClick={() => onSelect(preset.id)}
              data-testid={`filter-chip-${preset.id}`}
            >
              <span
                className="filter-chip-swatch"
                style={{ background: preset.swatch }}
                aria-hidden="true"
              />
              <span className="filter-chip-label">{preset.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
