export interface CityPreset {
  name: string;
  country: string;
  code: string;
  lat: number;
  lng: number;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type TravelVehicle = "plane" | "car" | "scooter";

export const CITY_PRESETS: readonly CityPreset[] = [
  // Indonesia
  { name: "Jakarta", country: "Indonesia", code: "JKT", lat: -6.21, lng: 106.85 },
  { name: "Bandung", country: "Indonesia", code: "BDO", lat: -6.91, lng: 107.61 },
  { name: "Surabaya", country: "Indonesia", code: "SUB", lat: -7.25, lng: 112.75 },
  { name: "Yogyakarta", country: "Indonesia", code: "YIA", lat: -7.8, lng: 110.36 },
  { name: "Bali", country: "Indonesia", code: "DPS", lat: -8.65, lng: 115.22 },
  { name: "Denpasar", country: "Indonesia", code: "DPS", lat: -8.67, lng: 115.21 },
  { name: "Semarang", country: "Indonesia", code: "SRG", lat: -6.97, lng: 110.42 },
  { name: "Medan", country: "Indonesia", code: "KNO", lat: 3.59, lng: 98.67 },
  { name: "Makassar", country: "Indonesia", code: "UPG", lat: -5.14, lng: 119.43 },
  { name: "Malang", country: "Indonesia", code: "MLG", lat: -7.98, lng: 112.63 },
  { name: "Solo", country: "Indonesia", code: "SOC", lat: -7.56, lng: 110.82 },
  { name: "Bogor", country: "Indonesia", code: "BGR", lat: -6.6, lng: 106.8 },
  { name: "Tangerang", country: "Indonesia", code: "TNG", lat: -6.18, lng: 106.63 },
  { name: "Bekasi", country: "Indonesia", code: "BKS", lat: -6.24, lng: 106.99 },
  { name: "Palembang", country: "Indonesia", code: "PLM", lat: -2.98, lng: 104.76 },
  { name: "Batam", country: "Indonesia", code: "BTH", lat: 1.05, lng: 104.03 },
  { name: "Balikpapan", country: "Indonesia", code: "BPN", lat: -1.27, lng: 116.83 },
  { name: "Pontianak", country: "Indonesia", code: "PNK", lat: -0.02, lng: 109.34 },
  { name: "Manado", country: "Indonesia", code: "MDC", lat: 1.47, lng: 124.84 },
  { name: "Lombok", country: "Indonesia", code: "LOP", lat: -8.58, lng: 116.12 },
  { name: "Padang", country: "Indonesia", code: "PDG", lat: -0.95, lng: 100.35 },
  { name: "Pekanbaru", country: "Indonesia", code: "PKU", lat: 0.51, lng: 101.45 },
  // Southeast Asia & East Asia
  { name: "Singapore", country: "Singapore", code: "SIN", lat: 1.35, lng: 103.82 },
  { name: "Kuala Lumpur", country: "Malaysia", code: "KUL", lat: 3.14, lng: 101.69 },
  { name: "Penang", country: "Malaysia", code: "PEN", lat: 5.41, lng: 100.33 },
  { name: "Bangkok", country: "Thailand", code: "BKK", lat: 13.76, lng: 100.5 },
  { name: "Manila", country: "Philippines", code: "MNL", lat: 14.6, lng: 120.98 },
  { name: "Ho Chi Minh City", country: "Vietnam", code: "SGN", lat: 10.82, lng: 106.63 },
  { name: "Hanoi", country: "Vietnam", code: "HAN", lat: 21.03, lng: 105.85 },
  { name: "Tokyo", country: "Japan", code: "TYO", lat: 35.68, lng: 139.69 },
  { name: "Osaka", country: "Japan", code: "OSA", lat: 34.69, lng: 135.5 },
  { name: "Kyoto", country: "Japan", code: "UKY", lat: 35.01, lng: 135.77 },
  { name: "Seoul", country: "South Korea", code: "SEL", lat: 37.57, lng: 126.98 },
  { name: "Busan", country: "South Korea", code: "PUS", lat: 35.18, lng: 129.08 },
  { name: "Taipei", country: "Taiwan", code: "TPE", lat: 25.03, lng: 121.57 },
  { name: "Hong Kong", country: "Hong Kong", code: "HKG", lat: 22.32, lng: 114.17 },
  { name: "Shanghai", country: "China", code: "SHA", lat: 31.23, lng: 121.47 },
  { name: "Beijing", country: "China", code: "BJS", lat: 39.9, lng: 116.41 },
  // Oceania
  { name: "Sydney", country: "Australia", code: "SYD", lat: -33.87, lng: 151.21 },
  { name: "Melbourne", country: "Australia", code: "MEL", lat: -37.81, lng: 144.96 },
  { name: "Brisbane", country: "Australia", code: "BNE", lat: -27.47, lng: 153.03 },
  { name: "Perth", country: "Australia", code: "PER", lat: -31.95, lng: 115.86 },
  { name: "Auckland", country: "New Zealand", code: "AKL", lat: -36.85, lng: 174.76 },
  // Europe
  { name: "London", country: "United Kingdom", code: "LON", lat: 51.51, lng: -0.13 },
  { name: "Manchester", country: "United Kingdom", code: "MAN", lat: 53.48, lng: -2.24 },
  { name: "Paris", country: "France", code: "PAR", lat: 48.86, lng: 2.35 },
  { name: "Amsterdam", country: "Netherlands", code: "AMS", lat: 52.37, lng: 4.9 },
  { name: "Rotterdam", country: "Netherlands", code: "RTM", lat: 51.92, lng: 4.48 },
  { name: "Berlin", country: "Germany", code: "BER", lat: 52.52, lng: 13.4 },
  { name: "Munich", country: "Germany", code: "MUC", lat: 48.14, lng: 11.58 },
  { name: "Zurich", country: "Switzerland", code: "ZRH", lat: 47.37, lng: 8.54 },
  { name: "Rome", country: "Italy", code: "ROM", lat: 41.9, lng: 12.5 },
  { name: "Milan", country: "Italy", code: "MIL", lat: 45.46, lng: 9.19 },
  { name: "Madrid", country: "Spain", code: "MAD", lat: 40.42, lng: -3.7 },
  { name: "Barcelona", country: "Spain", code: "BCN", lat: 41.39, lng: 2.17 },
  { name: "Dublin", country: "Ireland", code: "DUB", lat: 53.35, lng: -6.26 },
  { name: "Stockholm", country: "Sweden", code: "STO", lat: 59.33, lng: 18.07 },
  { name: "Istanbul", country: "Turkey", code: "IST", lat: 41.01, lng: 28.98 },
  // Middle East & South Asia
  { name: "Dubai", country: "UAE", code: "DXB", lat: 25.2, lng: 55.27 },
  { name: "Doha", country: "Qatar", code: "DOH", lat: 25.29, lng: 51.53 },
  { name: "Mumbai", country: "India", code: "BOM", lat: 19.08, lng: 72.88 },
  { name: "New Delhi", country: "India", code: "DEL", lat: 28.61, lng: 77.21 },
  { name: "Bengaluru", country: "India", code: "BLR", lat: 12.97, lng: 77.59 },
  // Americas
  { name: "New York", country: "USA", code: "NYC", lat: 40.71, lng: -74.01 },
  { name: "Los Angeles", country: "USA", code: "LAX", lat: 34.05, lng: -118.24 },
  { name: "San Francisco", country: "USA", code: "SFO", lat: 37.77, lng: -122.42 },
  { name: "Chicago", country: "USA", code: "CHI", lat: 41.88, lng: -87.63 },
  { name: "Seattle", country: "USA", code: "SEA", lat: 47.61, lng: -122.33 },
  { name: "Boston", country: "USA", code: "BOS", lat: 42.36, lng: -71.06 },
  { name: "Toronto", country: "Canada", code: "YYZ", lat: 43.65, lng: -79.38 },
  { name: "Vancouver", country: "Canada", code: "YVR", lat: 49.28, lng: -123.12 },
  { name: "São Paulo", country: "Brazil", code: "GRU", lat: -23.55, lng: -46.63 },
] as const;

export function roundCoordinateForPrivacy(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateHaversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c);
}

export function findCityByName(input: string): CityPreset | null {
  const clean = input.trim().toLowerCase();
  if (!clean) return null;
  const exact = CITY_PRESETS.find((c) => c.name.toLowerCase() === clean);
  if (exact) return exact;
  return (
    CITY_PRESETS.find(
      (c) =>
        c.name.toLowerCase().startsWith(clean) ||
        c.code.toLowerCase() === clean ||
        `${c.name}, ${c.country}`.toLowerCase() === clean,
    ) ?? null
  );
}

export function findNearestCity(lat: number, lng: number): { city: CityPreset; offsetKm: number } {
  let best = CITY_PRESETS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const preset of CITY_PRESETS) {
    const d = calculateHaversineKm({ lat, lng }, { lat: preset.lat, lng: preset.lng });
    if (d < bestDist) {
      bestDist = d;
      best = preset;
    }
  }
  return { city: best, offsetKm: bestDist };
}

export function formatDistanceKm(km: number): string {
  return `${new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(km)))} KM`;
}

/**
 * Recommends a playful travel vehicle based on couple distance:
 * - < 80 km     : Cute Scooter / Vespa ("motoran")
 * - 80 - 750 km : Cute Roadtrip Car ("mobil bucin")
 * - > 750 km    : Airplane ("pesawat")
 */
export function recommendVehicleForDistance(km: number): TravelVehicle {
  if (km < 80) return "scooter";
  if (km <= 750) return "car";
  return "plane";
}

export function estimateTravelDuration(km: number, vehicle: TravelVehicle = "plane"): string {
  if (km < 5) return "Same neighborhood ♥";

  if (vehicle === "scooter") {
    const roadKm = km * 1.25;
    const hoursFloat = roadKm / 42;
    const hours = Math.floor(hoursFloat);
    const mins = Math.max(10, Math.round((hoursFloat - hours) * 60));
    return hours === 0 ? `~${mins}m motoran` : `~${hours}h ${mins}m motoran`;
  }

  if (vehicle === "car") {
    const roadKm = km * 1.22;
    const hoursFloat = roadKm / 72;
    const hours = Math.floor(hoursFloat);
    const mins = Math.round((hoursFloat - hours) * 60);
    if (hours === 0) return `~${Math.max(15, mins)}m drive`;
    return mins === 0 ? `~${hours}h roadtrip` : `~${hours}h ${mins}m roadtrip`;
  }

  if (km < 30) return "Same city";
  const hoursFloat = km / 820 + 0.45;
  const hours = Math.floor(hoursFloat);
  const mins = Math.round((hoursFloat - hours) * 60);
  if (hours === 0) return `~${Math.max(25, mins)}m flight`;
  if (mins === 0) return `~${hours}h flight`;
  return `~${hours}h ${mins}m flight`;
}

export function estimateFlightDuration(km: number): string {
  return estimateTravelDuration(km, "plane");
}

export function getVehicleSymbol(vehicle: TravelVehicle): string {
  if (vehicle === "car") return "🚗";
  if (vehicle === "scooter") return "🛵";
  return "✈";
}

export function getCityAirportCode(name?: string): string {
  if (!name) return "CTY";
  const match = findCityByName(name);
  if (match) return match.code;
  const letters = name.replace(/[^A-Za-z]/g, "").toUpperCase();
  return (letters.slice(0, 3) || "CTY").padEnd(3, "X");
}
