import { NextRequest, NextResponse } from "next/server";

export interface RealMusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  previewPath: string;
  durationSec: number;
}

interface DeezerItem {
  id?: number;
  title?: string;
  title_short?: string;
  duration?: number;
  preview?: string;
  artist?: { name?: string };
  album?: { title?: string; cover_medium?: string; cover_big?: string };
}

const CURATED_QUERIES = [
  "Plain White T's Hey There Delilah",
  "wave to earth bad",
  "LANY ILYSB",
  "Paolo Sandejas Just a Song",
];

async function searchDeezer(query: string, limit: number): Promise<RealMusicTrack[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=${limit}`,
      {
        signal: controller.signal,
        next: { revalidate: 1800 },
      },
    );
    clearTimeout(timeout);
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: DeezerItem[] };
    const out: RealMusicTrack[] = [];
    for (const item of data.data ?? []) {
      if (!item.id || !item.preview || !item.title || !item.artist?.name) continue;
      out.push({
        id: String(item.id),
        title: item.title_short || item.title,
        artist: item.artist.name,
        album: item.album?.title || "",
        coverUrl: item.album?.cover_medium || item.album?.cover_big || "",
        previewPath: `/api/music/preview/${item.id}`,
        durationSec: item.duration ?? 30,
      });
    }
    return out;
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (q.length > 90) {
    return NextResponse.json({ error: "Query too long" }, { status: 400 });
  }

  // If no query provided, return our 4 curated calm LDR songs with live Deezer metadata
  if (!q) {
    const batches = await Promise.all(CURATED_QUERIES.map((term) => searchDeezer(term, 1)));
    const curated = batches.flat();
    return NextResponse.json(
      { tracks: curated },
      { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } },
    );
  }

  const tracks = await searchDeezer(q, 6);
  return NextResponse.json(
    { tracks },
    { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } },
  );
}
