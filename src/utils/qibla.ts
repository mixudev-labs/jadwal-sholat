/** Ka'bah coordinates (WGS84, Masjid al-Haram, Makkah) */
const KAABAH_LAT = 21.422487;
const KAABAH_LON = 39.826206;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/**
 * Calculates exact initial Great Circle bearing from (lat, lon) to the Ka'bah
 * measured clockwise from true North (0°..360°).
 */
export function calculateQiblaBearing(lat: number, lon: number): number {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABAH_LAT);
  const dLambda = toRad(KAABAH_LON - lon);

  const y = Math.sin(dLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
  const theta = toDeg(Math.atan2(y, x));
  return ((theta % 360) + 360) % 360;
}

/** Calculates great-circle distance in kilometers to the Ka'bah via Haversine formula */
export function calculateDistanceToKaabahKm(lat: number, lon: number): number {
  const R = 6371; // Earth mean radius in km
  const dLat = toRad(KAABAH_LAT - lat);
  const dLon = toRad(KAABAH_LON - lon);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(KAABAH_LAT)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/** Indonesian 16-wind cardinal label for a bearing in degrees */
export function bearingToIndonesianDirection(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const directions = [
    'Utara',
    'Utara-timur laut',
    'Timur laut',
    'Timur-timur laut',
    'Timur',
    'Timur-tenggara',
    'Tenggara',
    'Selatan-tenggara',
    'Selatan',
    'Selatan-barat daya',
    'Barat daya',
    'Barat-barat daya',
    'Barat',
    'Barat-barat laut',
    'Barat laut',
    'Utara-barat laut',
  ];
  const index = Math.round(normalized / 22.5) % 16;
  return directions[index];
}

export function formatBearingId(deg: number): string {
  return `${deg.toFixed(1).replace('.', ',')}°`;
}

export function formatDistanceId(km: number): string {
  return `${Math.round(km).toLocaleString('id-ID')} km`;
}
