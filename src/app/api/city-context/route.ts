import { NextRequest, NextResponse } from "next/server";
import { roundCoordinateForPrivacy } from "@/lib/geo";

export interface CityContextResponse {
  tempC: number;
  weatherCode: number;
  condition: string;
  isDay: boolean;
  timezone: string;
  utcOffsetSeconds: number;
  localTime: string;
}

function describeWmoCode(code: number, isDay: boolean): string {
  if (code === 0) return isDay ? "Cerah" : "Malam cerah";
  if (code === 1 || code === 2) return isDay ? "Cerah berawan" : "Berawan tipis";
  if (code === 3) return "Mendung";
  if (code === 45 || code === 48) return "Berkabut";
  if (code >= 51 && code <= 57) return "Gerimis";
  if (code >= 61 && code <= 67) return "Hujan";
  if (code >= 71 && code <= 77) return "Salju";
  if (code >= 80 && code <= 82) return "Hujan ringan";
  if (code >= 95) return "Badai petir";
  return isDay ? "Cerah" : "Tenang";
}

function formatLocalClock(utcOffsetSeconds: number): string {
  const nowUtcMs = Date.now();
  const local = new Date(nowUtcMs + utcOffsetSeconds * 1000);
  const hh = String(local.getUTCHours()).padStart(2, "0");
  const mm = String(local.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const rLat = roundCoordinateForPrivacy(lat);
  const rLng = roundCoordinateForPrivacy(lng);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${rLat}&longitude=${rLng}&current=temperature_2m,weather_code,is_day&timezone=auto`;
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 600 },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ error: "Weather upstream unavailable" }, { status: 502 });
    }

    const data = (await res.json()) as {
      timezone?: string;
      utc_offset_seconds?: number;
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        is_day?: number;
      };
    };

    const utcOffsetSeconds = data.utc_offset_seconds ?? 0;
    const isDay = (data.current?.is_day ?? 1) === 1;
    const weatherCode = data.current?.weather_code ?? 0;
    const tempC = Math.round(data.current?.temperature_2m ?? 24);

    const payload: CityContextResponse = {
      tempC,
      weatherCode,
      condition: describeWmoCode(weatherCode, isDay),
      isDay,
      timezone: data.timezone ?? "UTC",
      utcOffsetSeconds,
      localTime: formatLocalClock(utcOffsetSeconds),
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      },
    });
  } catch {
    return NextResponse.json({ error: "Weather fetch timeout" }, { status: 504 });
  }
}
