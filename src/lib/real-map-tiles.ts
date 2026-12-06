import type { GeoPoint } from "@/lib/geo";

const TILE_SIZE = 256;
const MAX_MERCATOR_LAT = 85.05112878;

export interface LoadedTileSet {
  tiles: Map<string, HTMLImageElement>;
  baseZoom: number;
  detailZoomA: number;
  detailZoomB: number;
}

const globalTileCache = new Map<string, HTMLImageElement>();
const inflightTilePromises = new Map<string, Promise<HTMLImageElement | null>>();

function clampLat(lat: number): number {
  return Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
}

/** Convert geographic (lat, lng) into continuous Web Mercator pixel coords at `zoom`. */
export function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((clampLat(lat) * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

/** Compute the center and continuous zoom level that frames both points with breathing room. */
export function computeRouteViewport(
  pointA: GeoPoint,
  pointB: GeoPoint,
  width: number,
  height: number,
  paddingFraction = 0.24,
): { centerLat: number; centerLng: number; zoom: number } {
  // Handle antimeridian cleanly when longitude span > 180
  let lngA = pointA.lng;
  let lngB = pointB.lng;
  if (Math.abs(lngB - lngA) > 180) {
    if (lngA < 0) lngA += 360;
    else lngB += 360;
  }

  const centerLat = (pointA.lat + pointB.lat) / 2;
  let centerLng = (lngA + lngB) / 2;
  if (centerLng > 180) centerLng -= 360;

  const usableW = Math.max(80, width * (1 - paddingFraction * 2));
  const usableH = Math.max(80, height * (1 - paddingFraction * 2.2));

  // Measure span at zoom 0
  const pA0 = latLngToWorldPx(pointA.lat, pointA.lng, 0);
  const pB0 = latLngToWorldPx(pointB.lat, pointB.lng, 0);
  let dx = Math.abs(pB0.x - pA0.x);
  if (dx > TILE_SIZE / 2) dx = TILE_SIZE - dx;
  const dy = Math.abs(pB0.y - pA0.y);

  const zoomX = dx > 0.0001 ? Math.log2(usableW / dx) : 11;
  const zoomY = dy > 0.0001 ? Math.log2(usableH / dy) : 11;
  const rawZoom = Math.min(zoomX, zoomY);
  const zoom = Math.max(1.8, Math.min(11.5, rawZoom));

  return { centerLat, centerLng, zoom };
}

function getTileUrl(z: number, x: number, y: number): string {
  const n = 2 ** z;
  const wrappedX = ((x % n) + n) % n;
  // Esri ArcGIS World Topo Map uses {z}/{y}/{x} — clean Apple Maps pastel aesthetic, CORS *, zero API key
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${wrappedX}`;
}

function loadTile(z: number, x: number, y: number): Promise<HTMLImageElement | null> {
  const n = 2 ** z;
  if (y < 0 || y >= n) return Promise.resolve(null);
  const wrappedX = ((x % n) + n) % n;
  const key = `${z}/${wrappedX}/${y}`;

  const cached = globalTileCache.get(key);
  if (cached) return Promise.resolve(cached);

  const existing = inflightTilePromises.get(key);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    if (typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => {
      inflightTilePromises.delete(key);
      resolve(null);
    }, 5500);

    img.onload = () => {
      clearTimeout(timer);
      globalTileCache.set(key, img);
      inflightTilePromises.delete(key);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      inflightTilePromises.delete(key);
      resolve(null);
    };
    img.src = getTileUrl(z, wrappedX, y);
  });

  inflightTilePromises.set(key, promise);
  return promise;
}

function enumerateVisibleTiles(
  centerLat: number,
  centerLng: number,
  zoom: number,
  width: number,
  height: number,
  padTiles = 1,
): Array<{ z: number; x: number; y: number }> {
  const z = Math.max(1, Math.min(14, Math.round(zoom)));
  const scaleFactor = 2 ** (zoom - z);
  const center = latLngToWorldPx(centerLat, centerLng, z);
  const halfW = width / (2 * scaleFactor);
  const halfH = height / (2 * scaleFactor);

  const minTx = Math.floor((center.x - halfW) / TILE_SIZE) - padTiles;
  const maxTx = Math.floor((center.x + halfW) / TILE_SIZE) + padTiles;
  const minTy = Math.floor((center.y - halfH) / TILE_SIZE) - padTiles;
  const maxTy = Math.floor((center.y + halfH) / TILE_SIZE) + padTiles;

  const n = 2 ** z;
  const list: Array<{ z: number; x: number; y: number }> = [];
  for (let ty = minTy; ty <= maxTy; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wx = ((tx % n) + n) % n;
      list.push({ z, x: wx, y: ty });
    }
  }
  return list;
}

/**
 * Preload real CartoDB Voyager @2x tiles for the overview route AND closer city views
 * so smooth camera pan/zoom renders crisp real geography at 60fps.
 */
export async function preloadRealMapTiles(
  pointA: GeoPoint,
  pointB: GeoPoint,
  width: number,
  height: number,
): Promise<LoadedTileSet> {
  const vp = computeRouteViewport(pointA, pointB, width, height);
  const baseZoom = Math.max(2, Math.min(12, Math.round(vp.zoom)));
  const detailZoomA = Math.min(12, baseZoom + 2);
  const detailZoomB = Math.min(12, baseZoom + 2);

  const wantedMap = new Map<string, { z: number; x: number; y: number }>();
  const addBatch = (batch: Array<{ z: number; x: number; y: number }>) => {
    for (const t of batch) {
      wantedMap.set(`${t.z}/${t.x}/${t.y}`, t);
    }
  };

  addBatch(enumerateVisibleTiles(vp.centerLat, vp.centerLng, baseZoom, width, height, 1));
  // Also prefetch slightly zoomed-in city context for A and B (kept light: pad 0)
  addBatch(enumerateVisibleTiles(pointA.lat, pointA.lng, detailZoomA, width * 0.75, height * 0.65, 0));
  addBatch(enumerateVisibleTiles(pointB.lat, pointB.lng, detailZoomB, width * 0.75, height * 0.65, 0));

  const wanted = Array.from(wantedMap.values()).slice(0, 36);
  const loadedEntries = await Promise.all(
    wanted.map(async (t) => {
      const img = await loadTile(t.z, t.x, t.y);
      return img ? ([`${t.z}/${t.x}/${t.y}`, img] as const) : null;
    }),
  );

  const tiles = new Map<string, HTMLImageElement>();
  for (const entry of loadedEntries) {
    if (entry) tiles.set(entry[0], entry[1]);
  }

  return { tiles, baseZoom, detailZoomA, detailZoomB };
}

/**
 * Draw seamlessly-stitched real CartoDB Voyager map tiles onto a 2D canvas
 * at any fractional `zoom` and camera center `(centerLat, centerLng)`.
 * Returns true if at least one real tile was painted.
 */
export function drawRealMapTiles(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  centerLat: number,
  centerLng: number,
  zoom: number,
  tileSet?: LoadedTileSet | null,
): boolean {
  const sourceMap = tileSet?.tiles ?? globalTileCache;
  if (sourceMap.size === 0) return false;

  // Choose the closest integer zoom that actually has cached tiles
  const idealZ = Math.max(1, Math.min(14, Math.round(zoom)));
  const candidateZooms = [
    idealZ,
    tileSet?.baseZoom ?? idealZ,
    idealZ - 1,
    idealZ + 1,
    idealZ - 2,
  ];
  let chosenZ = idealZ;
  for (const cz of candidateZooms) {
    if (cz < 1 || cz > 14) continue;
    const prefix = `${cz}/`;
    for (const k of sourceMap.keys()) {
      if (k.startsWith(prefix)) {
        chosenZ = cz;
        break;
      }
    }
    if (chosenZ === cz) {
      let hasAny = false;
      for (const k of sourceMap.keys()) {
        if (k.startsWith(prefix)) {
          hasAny = true;
          break;
        }
      }
      if (hasAny) break;
    }
  }

  const scaleFactor = 2 ** (zoom - chosenZ);
  const drawTilePx = TILE_SIZE * scaleFactor;
  const centerWorld = latLngToWorldPx(centerLat, centerLng, chosenZ);
  const originScreenX = x + w / 2 - centerWorld.x * scaleFactor;
  const originScreenY = y + h / 2 - centerWorld.y * scaleFactor;

  const minTx = Math.floor((-originScreenX + x) / drawTilePx) - 1;
  const maxTx = Math.ceil((-originScreenX + x + w) / drawTilePx) + 1;
  const minTy = Math.floor((-originScreenY + y) / drawTilePx) - 1;
  const maxTy = Math.ceil((-originScreenY + y + h) / drawTilePx) + 1;

  const n = 2 ** chosenZ;
  let drawn = 0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Warm ocean base matching CartoDB Voyager so edges never flash
  ctx.fillStyle = "#D4E8F5";
  ctx.fillRect(x, y, w, h);

  // If zoomed closer than baseZoom, paint baseZoom underneath first as crisp fallback
  if (tileSet && tileSet.baseZoom !== chosenZ) {
    const baseZ = tileSet.baseZoom;
    const bScale = 2 ** (zoom - baseZ);
    const bTilePx = TILE_SIZE * bScale;
    const bCenter = latLngToWorldPx(centerLat, centerLng, baseZ);
    const bOriginX = x + w / 2 - bCenter.x * bScale;
    const bOriginY = y + h / 2 - bCenter.y * bScale;
    const bN = 2 ** baseZ;
    const bMinTx = Math.floor((-bOriginX + x) / bTilePx) - 1;
    const bMaxTx = Math.ceil((-bOriginX + x + w) / bTilePx) + 1;
    const bMinTy = Math.floor((-bOriginY + y) / bTilePx) - 1;
    const bMaxTy = Math.ceil((-bOriginY + y + h) / bTilePx) + 1;

    for (let ty = bMinTy; ty <= bMaxTy; ty++) {
      if (ty < 0 || ty >= bN) continue;
      for (let tx = bMinTx; tx <= bMaxTx; tx++) {
        const wx = ((tx % bN) + bN) % bN;
        const img = sourceMap.get(`${baseZ}/${wx}/${ty}`);
        if (!img) continue;
        ctx.drawImage(
          img,
          bOriginX + tx * bTilePx,
          bOriginY + ty * bTilePx,
          bTilePx + 0.6,
          bTilePx + 0.6,
        );
        drawn++;
      }
    }
  }

  for (let ty = minTy; ty <= maxTy; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = minTx; tx <= maxTx; tx++) {
      const wx = ((tx % n) + n) % n;
      const img = sourceMap.get(`${chosenZ}/${wx}/${ty}`);
      if (!img) continue;
      ctx.drawImage(
        img,
        originScreenX + tx * drawTilePx,
        originScreenY + ty * drawTilePx,
        drawTilePx + 0.6,
        drawTilePx + 0.6,
      );
      drawn++;
    }
  }

  ctx.restore();
  return drawn > 0;
}

/** Project a geographic point onto canvas coordinates given current camera state. */
export function geoToCanvasPx(
  point: GeoPoint,
  x: number,
  y: number,
  w: number,
  h: number,
  centerLat: number,
  centerLng: number,
  zoom: number,
): { x: number; y: number } {
  const worldScale = TILE_SIZE * 2 ** zoom;
  const c = latLngToWorldPx(centerLat, centerLng, zoom);
  const p = latLngToWorldPx(point.lat, point.lng, zoom);
  let dx = p.x - c.x;
  if (dx > worldScale / 2) dx -= worldScale;
  if (dx < -worldScale / 2) dx += worldScale;
  return {
    x: x + w / 2 + dx,
    y: y + h / 2 + (p.y - c.y),
  };
}
