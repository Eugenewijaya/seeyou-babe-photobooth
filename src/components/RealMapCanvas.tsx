"use client";

import { useEffect, useRef, useState } from "react";
import {
  type CityLiveContext,
  drawEditorialFlightMap,
} from "@/lib/flight-map-renderer";
import { type GeoPoint, type TravelVehicle, calculateHaversineKm } from "@/lib/geo";
import { type LoadedTileSet, preloadRealMapTiles } from "@/lib/real-map-tiles";

interface RealMapCanvasProps {
  cityA: string;
  pointA: GeoPoint;
  cityB: string;
  pointB: GeoPoint;
  vehicle?: TravelVehicle;
  avatarASrc?: string;
  avatarBSrc?: string;
  width?: number;
  height?: number;
  compact?: boolean;
  className?: string;
  onContextsLoaded?: (ctxA: CityLiveContext | null, ctxB: CityLiveContext | null) => void;
}

function loadImgQuietly(src?: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function fetchContext(pt: GeoPoint): Promise<CityLiveContext | null> {
  try {
    const res = await fetch(`/api/city-context?lat=${pt.lat}&lng=${pt.lng}`);
    if (!res.ok) return null;
    return (await res.json()) as CityLiveContext;
  } catch {
    return null;
  }
}

export function RealMapCanvas({
  cityA,
  pointA,
  cityB,
  pointB,
  vehicle,
  avatarASrc,
  avatarBSrc,
  width = 520,
  height = 460,
  compact = false,
  className,
  onContextsLoaded,
}: RealMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tilesLoaded, setTilesLoaded] = useState(false);
  const stateRef = useRef<{
    tileSet: LoadedTileSet | null;
    avatarA: HTMLImageElement | null;
    avatarB: HTMLImageElement | null;
    ctxA: CityLiveContext | null;
    ctxB: CityLiveContext | null;
  }>({
    tileSet: null,
    avatarA: null,
    avatarB: null,
    ctxA: null,
    ctxB: null,
  });

  useEffect(() => {
    let active = true;
    setTilesLoaded(false);

    Promise.all([
      preloadRealMapTiles(pointA, pointB, width, height).catch(() => null),
      loadImgQuietly(avatarASrc),
      loadImgQuietly(avatarBSrc),
      fetchContext(pointA),
      fetchContext(pointB),
    ]).then(([tileSet, avatarA, avatarB, ctxA, ctxB]) => {
      if (!active) return;
      stateRef.current = { tileSet, avatarA, avatarB, ctxA, ctxB };
      setTilesLoaded(true);
      onContextsLoaded?.(ctxA, ctxB);
    });

    return () => {
      active = false;
    };
  }, [pointA, pointB, width, height, avatarASrc, avatarBSrc, onContextsLoaded]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    let rafId = 0;
    const startMs = performance.now();
    const cycleMs = 7600;
    const distKm = calculateHaversineKm(pointA, pointB);

    const tick = (now: number) => {
      const elapsed = (now - startMs) % cycleMs;
      // Smooth glide 0->1 over 5.8s, gentle hold 1.8s at arrival
      const progress = Math.min(1, elapsed / 5800);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      drawEditorialFlightMap(ctx, {
        x: 0,
        y: 0,
        width,
        height,
        cityA,
        pointA,
        cityB,
        pointB,
        distanceKm: distKm,
        vehicle,
        progress,
        compact,
        tileSet: stateRef.current.tileSet,
        avatarA: stateRef.current.avatarA,
        avatarB: stateRef.current.avatarB,
        contextA: stateRef.current.ctxA,
        contextB: stateRef.current.ctxB,
      });
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cityA, pointA, cityB, pointB, vehicle, width, height, compact, tilesLoaded]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: "auto", aspectRatio: `${width} / ${height}`, display: "block" }}
      aria-label={`Peta perjalanan nyata ${cityA} menuju ${cityB}`}
    />
  );
}
