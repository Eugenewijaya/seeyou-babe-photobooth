export type CameraFilterId =
  | "life4cut-bw"
  | "kodak-warm"
  | "peach-glow"
  | "rosy-dream"
  | "y2k-cool"
  | "natural-hd";

export interface CameraFilterPreset {
  id: CameraFilterId;
  name: string;
  shortLabel: string;
  badge: string;
  swatch: string;
  /** CSS filter string used for live hardware/canvas preview parity */
  cssFilter: string;
}

export const DEFAULT_FILTER_ID: CameraFilterId = "kodak-warm";

export const CAMERA_FILTERS: readonly CameraFilterPreset[] = [
  {
    id: "kodak-warm",
    name: "Kodak Portra Warm",
    shortLabel: "Kodak Warm",
    badge: "01",
    swatch: "linear-gradient(135deg, #e8c391 0%, #c88a5e 100%)",
    cssFilter: "contrast(1.06) saturate(1.12) sepia(0.16) brightness(1.02)",
  },
  {
    id: "life4cut-bw",
    name: "Classic Monochrome",
    shortLabel: "Monochrome",
    badge: "02",
    swatch: "linear-gradient(135deg, #27272a 0%, #d4d4d8 100%)",
    cssFilter: "grayscale(1) contrast(1.14) brightness(1.03)",
  },
  {
    id: "peach-glow",
    name: "Soft Peach Film",
    shortLabel: "Peach Soft",
    badge: "03",
    swatch: "linear-gradient(135deg, #f3c1b2 0%, #f5d8b8 100%)",
    cssFilter: "brightness(1.05) contrast(1.02) saturate(1.1) sepia(0.1)",
  },
  {
    id: "rosy-dream",
    name: "Rose Tint",
    shortLabel: "Rose Tint",
    badge: "04",
    swatch: "linear-gradient(135deg, #e6a8b8 0%, #f4cfd9 100%)",
    cssFilter: "brightness(1.04) contrast(1.04) saturate(1.08) hue-rotate(-7deg)",
  },
  {
    id: "y2k-cool",
    name: "Cool Daylight",
    shortLabel: "Cool Tone",
    badge: "05",
    swatch: "linear-gradient(135deg, #93b8d7 0%, #d6e6f2 100%)",
    cssFilter: "contrast(1.09) saturate(0.92) brightness(1.03) hue-rotate(7deg)",
  },
  {
    id: "natural-hd",
    name: "Natural",
    shortLabel: "Natural",
    badge: "06",
    swatch: "linear-gradient(135deg, #b8c9b4 0%, #e7dfd1 100%)",
    cssFilter: "contrast(1.03) saturate(1.04) brightness(1.01)",
  },
] as const;

export function getCameraFilterById(id: string): CameraFilterPreset {
  return CAMERA_FILTERS.find((f) => f.id === id) ?? CAMERA_FILTERS[0];
}
