import { NextRequest, NextResponse } from "next/server";
import { CITY_PRESETS, roundCoordinateForPrivacy } from "@/lib/geo";

export interface GeocodeResult {
  name: string;
  region?: string;
  country: string;
  display: string;
  lat: number;
  lng: number;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    town?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

function fallbackLocalSearch(query: string): GeocodeResult[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return CITY_PRESETS.slice(0, 6).map((c) => ({
      name: c.name,
      country: c.country,
      display: `${c.name}, ${c.country}`,
      lat: roundCoordinateForPrivacy(c.lat),
      lng: roundCoordinateForPrivacy(c.lng),
    }));
  }
  return CITY_PRESETS.filter(
    (c) => c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q),
  )
    .slice(0, 6)
    .map((c) => ({
      name: c.name,
      country: c.country,
      display: `${c.name}, ${c.country}`,
      lat: roundCoordinateForPrivacy(c.lat),
      lng: roundCoordinateForPrivacy(c.lng),
    }));
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");

  // Reverse geocoding from GPS coordinates
  if (latRaw !== null && lngRaw !== null) {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
    }
    const rLat = roundCoordinateForPrivacy(lat);
    const rLng = roundCoordinateForPrivacy(lng);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${rLat}&lon=${rLng}&format=json&zoom=10&accept-language=id,en`,
        {
          headers: { "User-Agent": "seeyou-babe-photobooth/4.0 (https://seeyou-babe-photobooth.vercel.app)" },
          signal: controller.signal,
          next: { revalidate: 3600 },
        },
      );
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as {
          address?: {
            city?: string;
            town?: string;
            municipality?: string;
            county?: string;
            state_district?: string;
            state?: string;
            country?: string;
          };
          name?: string;
        };
        const a = data.address ?? {};
        const city =
          a.city || a.town || a.municipality || a.county || a.state_district || a.state || data.name;
        const country = a.country || "";
        if (city) {
          const cleanName = city.replace(/^Kota\s+/i, "").replace(/^Kabupaten\s+/i, "").trim();
          const result: GeocodeResult = {
            name: cleanName,
            region: a.state,
            country,
            display: country ? `${cleanName}, ${country}` : cleanName,
            lat: rLat,
            lng: rLng,
          };
          return NextResponse.json(
            { result },
            { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
          );
        }
      }
    } catch {
      // Fallback gracefully below
    }

    return NextResponse.json({
      result: {
        name: "Lokasi Saat Ini",
        country: "",
        display: `${rLat.toFixed(2)}, ${rLng.toFixed(2)}`,
        lat: rLat,
        lng: rLng,
      },
    });
  }

  // Forward global city search via OpenStreetMap Photon API
  if (q.length < 2) {
    return NextResponse.json({ results: fallbackLocalSearch(q) });
  }
  if (q.length > 80) {
    return NextResponse.json({ error: "Query too long" }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=en`;
    const res = await fetch(url, {
      headers: { "User-Agent": "seeyou-babe-photobooth/4.0" },
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const json = (await res.json()) as { features?: PhotonFeature[] };
      const seen = new Set<string>();
      const results: GeocodeResult[] = [];

      for (const feat of json.features ?? []) {
        const coords = feat.geometry?.coordinates;
        const props = feat.properties;
        if (!coords || coords.length < 2 || !props) continue;
        const rawName = props.city || props.name || props.town || props.county;
        if (!rawName) continue;
        const name = rawName.replace(/^Kota\s+/i, "").trim();
        const country = props.country ?? "";
        const dedupeKey = `${name.toLowerCase()}|${country.toLowerCase()}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        results.push({
          name,
          region: props.state,
          country,
          display: props.state && props.state !== name && country
            ? `${name}, ${props.state}, ${country}`
            : country
              ? `${name}, ${country}`
              : name,
          lat: roundCoordinateForPrivacy(coords[1]),
          lng: roundCoordinateForPrivacy(coords[0]),
        });
        if (results.length >= 6) break;
      }

      if (results.length > 0) {
        return NextResponse.json(
          { results },
          { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
        );
      }
    }
  } catch {
    // Fall through to local catalog
  }

  return NextResponse.json({ results: fallbackLocalSearch(q) });
}
