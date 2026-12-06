import motionTemplatesData from "@/config/motion-templates.json";

export type MotionAspectFormat = "9:16" | "4:3" | "3:4" | "1:1" | "16:9";

export interface MotionFormatSpec {
  id: MotionAspectFormat;
  label: string;
  platform: string;
  cssAspect: string;
  slug: string;
}

export interface MotionTemplateItem {
  id: string;
  archetype: string;
  title: string;
  artist: string;
  editionTag: string;
  durationLabel: string;
  durationSec: number;
  bpm: number;
  coverArt: string;
  lyricHighlight: string;
  referenceStyle: string;
  accentHex: string;
  paletteSwatches: readonly string[];
  actsSummary: readonly string[];
  defaultFormat: MotionAspectFormat;
  videos: Record<MotionAspectFormat, string>;
}

export const MOTION_FORMATS: readonly MotionFormatSpec[] = [
  {
    id: "4:3",
    label: "4:3",
    platform: "Ref Cinema",
    cssAspect: "4 / 3",
    slug: "4x3",
  },
  {
    id: "9:16",
    label: "9:16",
    platform: "Reels / TikTok",
    cssAspect: "9 / 16",
    slug: "9x16",
  },
  {
    id: "3:4",
    label: "3:4",
    platform: "IG Feed",
    cssAspect: "3 / 4",
    slug: "3x4",
  },
  {
    id: "1:1",
    label: "1:1",
    platform: "Square",
    cssAspect: "1 / 1",
    slug: "1x1",
  },
  {
    id: "16:9",
    label: "16:9",
    platform: "YouTube / Web",
    cssAspect: "16 / 9",
    slug: "16x9",
  },
] as const;

export const MOTION_TEMPLATES: readonly MotionTemplateItem[] =
  motionTemplatesData as readonly MotionTemplateItem[];

export function getMotionFormatSpec(format: MotionAspectFormat): MotionFormatSpec {
  return MOTION_FORMATS.find((item) => item.id === format) ?? MOTION_FORMATS[0];
}
