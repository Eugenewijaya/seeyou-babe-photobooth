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
    name: "Kodak Warm Film",
    shortLabel: "Kodak Film",
    badge: "🎞️",
    swatch: "linear-gradient(135deg, #f6c27a 0%, #d9845b 100%)",
    cssFilter: "contrast(1.08) saturate(1.18) sepia(0.18) brightness(1.03)",
  },
  {
    id: "life4cut-bw",
    name: "Classic Life4Cut B&W",
    shortLabel: "Classic B&W",
    badge: "🖤",
    swatch: "linear-gradient(135deg, #27272a 0%, #d4d4d8 100%)",
    cssFilter: "grayscale(1) contrast(1.16) brightness(1.04)",
  },
  {
    id: "peach-glow",
    name: "Soft Peach Glow",
    shortLabel: "Peach Glow",
    badge: "🍑",
    swatch: "linear-gradient(135deg, #ffb4a2 0%, #ffd6a5 100%)",
    cssFilter: "brightness(1.07) contrast(1.03) saturate(1.14) sepia(0.12)",
  },
  {
    id: "rosy-dream",
    name: "Rosy Blush Booth",
    shortLabel: "Rosy Pink",
    badge: "🌸",
    swatch: "linear-gradient(135deg, #ff8fab 0%, #ffc2d1 100%)",
    cssFilter: "brightness(1.05) contrast(1.05) saturate(1.12) hue-rotate(-8deg)",
  },
  {
    id: "y2k-cool",
    name: "Y2K Tokyo Cool",
    shortLabel: "Y2K Cool",
    badge: "💿",
    swatch: "linear-gradient(135deg, #74c0fc 0%, #c0ebff 100%)",
    cssFilter: "contrast(1.12) saturate(0.92) brightness(1.04) hue-rotate(8deg)",
  },
  {
    id: "natural-hd",
    name: "Natural Clean Color",
    shortLabel: "Natural",
    badge: "✨",
    swatch: "linear-gradient(135deg, #69db7c 0%, #ffe066 100%)",
    cssFilter: "contrast(1.04) saturate(1.06) brightness(1.02)",
  },
] as const;

export function getCameraFilterById(id: string): CameraFilterPreset {
  return CAMERA_FILTERS.find((f) => f.id === id) ?? CAMERA_FILTERS[0];
}
