import type { LocationData } from '../types';
import { getTimezoneMeta } from '../utils/calendar';
import { fetchEquranKabKota, fetchEquranProvinces, findMyQuranCityId } from './prayerApi';

const FETCH_TIMEOUT_MS = 8500;

async function fetchJson<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeName(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b(kota administrasi|kota|kabupaten|kab\.?|daerah istimewa|d\.i\.?|daerah khusus ibukota|dki|provinsi|regency|city|municipality)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const CITY_ALIASES: Record<string, string> = {
  solo: 'surakarta',
  jogja: 'yogyakarta',
  jogjakarta: 'yogyakarta',
  djogja: 'yogyakarta',
  ujungpandang: 'makassar',
  'ujung pandang': 'makassar',
  batavia: 'jakarta pusat',
  jakarta: 'jakarta pusat',
};

function makeShortName(name: string): string {
  const cleaned = name
    .replace(/^(Kota Adm\.|Kota Administrasi|Kota|Kab\.|Kabupaten)\s+/i, '')
    .trim();
  return cleaned.toUpperCase();
}

/** Matches an Indonesian province name from reverse geocoding to official Kemenag province string */
export async function matchKemenagProvince(rawProvince: string): Promise<string | undefined> {
  if (!rawProvince) return undefined;
  const provinces = await fetchEquranProvinces().catch(() => [] as string[]);
  if (provinces.length === 0) return undefined;

  const lower = rawProvince.toLowerCase().trim();
  if (lower.includes('jakarta')) return provinces.find((p) => p === 'DKI Jakarta');
  if (lower.includes('yogyakarta')) return provinces.find((p) => p === 'D.I. Yogyakarta');
  if (lower.includes('nanggroe aceh') || lower === 'aceh') {
    return provinces.find((p) => p === 'Aceh');
  }
  if (lower.includes('bangka')) return provinces.find((p) => p.includes('Bangka Belitung'));

  const exact = provinces.find((p) => p.toLowerCase() === lower);
  if (exact) return exact;

  const norm = normalizeName(rawProvince);
  if (!norm) return undefined;
  return (
    provinces.find((p) => normalizeName(p) === norm) ??
    provinces.find((p) => normalizeName(p).includes(norm) || norm.includes(normalizeName(p)))
  );
}

/** Matches a city/regency name to official Kemenag kabkota string inside a province */
export async function matchKemenagKabKota(
  provinsi: string,
  candidates: string[],
  preferKota = true
): Promise<string | undefined> {
  const list = await fetchEquranKabKota(provinsi).catch(() => [] as string[]);
  if (list.length === 0) return undefined;

  for (const raw of candidates) {
    if (!raw) continue;
    const exact = list.find((k) => k.toLowerCase() === raw.toLowerCase());
    if (exact) return exact;

    const baseNorm = normalizeName(raw);
    const aliased = CITY_ALIASES[baseNorm] ?? baseNorm;
    if (!aliased) continue;

    // Exact normalized match with preference for Kota vs Kab.
    const matches = list.filter((k) => normalizeName(k) === aliased);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) {
      if (preferKota) {
        return matches.find((m) => m.toLowerCase().startsWith('kota')) ?? matches[0];
      }
      return matches.find((m) => m.toLowerCase().startsWith('kab')) ?? matches[0];
    }

    // Special Jakarta handling (e.g. "Jakarta" -> "Kota Jakarta")
    if (provinsi === 'DKI Jakarta' && aliased.includes('jakarta')) {
      const kotaJkt = list.find((k) => k.toLowerCase() === 'kota jakarta');
      if (kotaJkt) return kotaJkt;
    }
  }

  // Fuzzy includes pass
  for (const raw of candidates) {
    const baseNorm = normalizeName(raw);
    const aliased = CITY_ALIASES[baseNorm] ?? baseNorm;
    if (!aliased || aliased.length < 3) continue;
    const fuzzy = list.filter((k) => {
      const nk = normalizeName(k);
      return nk.includes(aliased) || aliased.includes(nk);
    });
    if (fuzzy.length > 0) {
      if (preferKota) {
        return fuzzy.find((m) => m.toLowerCase().startsWith('kota')) ?? fuzzy[0];
      }
      return fuzzy[0];
    }
  }

  // Fallback to first city/capital in province for Jakarta
  if (provinsi === 'DKI Jakarta') return list[0];
  return undefined;
}

/**
 * Estimates Indonesian IANA timezone purely from longitude when provider omits timezone.
 */
function guessIndonesiaTimezone(lon: number): string {
  if (lon >= 125.0) return 'Asia/Jayapura'; // WIT
  if (lon >= 114.5) return 'Asia/Makassar'; // WITA
  return 'Asia/Jakarta'; // WIB
}

interface IpWhoResponse {
  success: boolean;
  city?: string;
  region?: string;
  country?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
  timezone?: { id?: string; abbr?: string; utc?: string };
}

interface BigDataCloudResponse {
  latitude?: number;
  longitude?: number;
  countryName?: string;
  countryCode?: string;
  principalSubdivision?: string;
  city?: string;
  locality?: string;
  localityInfo?: {
    administrative?: Array<{ name: string; adminLevel?: number; order?: number; description?: string }>;
  };
}

interface FreeIpApiResponse {
  latitude?: number;
  longitude?: number;
  cityName?: string;
  regionName?: string;
  countryName?: string;
  countryCode?: string;
  timeZones?: string[];
}

/** Enriches raw coordinates + region hints with Kemenag mapping & MyQuran ID */
async function buildLocationData(params: {
  mode: LocationData['mode'];
  lat: number;
  lon: number;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  timezone?: string;
  adminNames?: string[];
  sourceLabel: string;
  accuracyMeters?: number;
  explicitProvinsi?: string;
  explicitKabkota?: string;
}): Promise<LocationData> {
  const isID = params.countryCode.toUpperCase() === 'ID';
  const tz =
    params.timezone ||
    (isID ? guessIndonesiaTimezone(params.lon) : Intl.DateTimeFormat().resolvedOptions().timeZone);
  const tzMeta = getTimezoneMeta(tz);

  let provinsi = params.explicitProvinsi;
  let kabkota = params.explicitKabkota;
  let myquranId: string | undefined;

  if (isID) {
    const adminList = params.adminNames ?? [];
    if (!provinsi) {
      const provCandidates = [
        params.region,
        ...adminList.filter((n) =>
          !/^(indonesia|jawa|sumatra|sumatera|kalimantan|sulawesi|papua|nusa tenggara|maluku)$/i.test(n.trim())
        ),
      ];
      for (const candidate of provCandidates) {
        const matched = await matchKemenagProvince(candidate);
        if (matched) {
          provinsi = matched;
          break;
        }
      }
    }

    if (provinsi && !kabkota) {
      const cityCandidates = [params.city, ...[...adminList].reverse()].filter(Boolean);
      const preferKota = !/\b(kabupaten|kab\.?|regency)\b/i.test(
        [params.city, ...adminList].join(' ')
      );
      kabkota = await matchKemenagKabKota(provinsi, cityCandidates, preferKota);
    }

    const searchHint = kabkota ?? params.city;
    if (searchHint) {
      myquranId = await findMyQuranCityId(searchHint).catch(() => undefined);
    }
  }

  const labelCity = kabkota
    ? kabkota.replace(/^Kota\s+/i, 'Kota ')
    : params.city || provinsi || 'Lokasi Saat Ini';
  const displayName = isID
    ? `${labelCity}${provinsi ? `, ${provinsi}` : ', Indonesia'}`
    : `${params.city || params.region || 'Lokasi'}${params.country ? `, ${params.country}` : ''}`;

  return {
    mode: params.mode,
    shortName: makeShortName(kabkota ?? params.city ?? params.region ?? 'LOKASI'),
    displayName,
    region: provinsi ?? params.region ?? '',
    country: params.country || (isID ? 'Indonesia' : ''),
    countryCode: params.countryCode.toUpperCase(),
    provinsi,
    kabkota,
    myquranId,
    lat: params.lat,
    lon: params.lon,
    timezone: tz,
    tzAbbr: tzMeta.abbr,
    utcOffsetLabel: tzMeta.utcOffsetLabel,
    sourceLabel: params.sourceLabel,
    updatedAt: Date.now(),
    accuracyMeters: params.accuracyMeters,
  };
}

/**
 * Automatically resolves user location via IP geolocation using a multi-provider
 * HTTPS + CORS fallback chain: ipwho.is -> BigDataCloud -> FreeIPAPI.
 */
export async function detectLocationByIP(): Promise<LocationData> {
  // 1. Primary: ipwho.is (HTTPS, CORS, no key, rich timezone + lat/lon)
  try {
    const ip = await fetchJson<IpWhoResponse>('https://ipwho.is/');
    if (ip.success && typeof ip.latitude === 'number' && typeof ip.longitude === 'number') {
      const countryCode = ip.country_code ?? 'ID';
      let adminNames: string[] = [];
      let city = ip.city ?? '';
      let region = ip.region ?? '';

      // Enrich Indonesian locations with BigDataCloud reverse geocode so province matches accurately
      // (ipwho.is sometimes returns region: "Java" instead of "Jawa Tengah" / "DI Yogyakarta")
      if (countryCode.toUpperCase() === 'ID') {
        try {
          const bdc = await fetchJson<BigDataCloudResponse>(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${ip.latitude}&longitude=${ip.longitude}&localityLanguage=id`,
            5000
          );
          adminNames = (bdc.localityInfo?.administrative ?? []).map((a) => a.name);
          city = bdc.city || bdc.locality || city;
          region = bdc.principalSubdivision || region;
        } catch {
          // continue with ipwho data
        }
      }

      return buildLocationData({
        mode: 'ip',
        lat: ip.latitude,
        lon: ip.longitude,
        city,
        region,
        country: ip.country ?? 'Indonesia',
        countryCode,
        timezone: ip.timezone?.id,
        adminNames,
        sourceLabel: 'Deteksi IP (ipwho.is)',
      });
    }
  } catch {
    // fallback to BigDataCloud
  }

  // 2. Fallback: BigDataCloud client-side IP geolocation
  try {
    const bdc = await fetchJson<BigDataCloudResponse>(
      'https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=id'
    );
    if (typeof bdc.latitude === 'number' && typeof bdc.longitude === 'number') {
      const adminNames = (bdc.localityInfo?.administrative ?? []).map((a) => a.name);
      return buildLocationData({
        mode: 'ip',
        lat: bdc.latitude,
        lon: bdc.longitude,
        city: bdc.city || bdc.locality || '',
        region: bdc.principalSubdivision || '',
        country: bdc.countryName || 'Indonesia',
        countryCode: bdc.countryCode || 'ID',
        adminNames,
        sourceLabel: 'Deteksi IP (BigDataCloud)',
      });
    }
  } catch {
    // fallback to FreeIPAPI
  }

  // 3. Fallback: FreeIPAPI
  const free = await fetchJson<FreeIpApiResponse>('https://freeipapi.com/api/json');
  if (typeof free.latitude === 'number' && typeof free.longitude === 'number') {
    return buildLocationData({
      mode: 'ip',
      lat: free.latitude,
      lon: free.longitude,
      city: free.cityName ?? '',
      region: free.regionName ?? '',
      country: free.countryName ?? '',
      countryCode: free.countryCode ?? 'ID',
      timezone: free.timeZones?.[0],
      sourceLabel: 'Deteksi IP (FreeIPAPI)',
    });
  }

  throw new Error('Tidak dapat mendeteksi lokasi dari IP. Silakan pilih kota secara manual.');
}

/**
 * Requests real GPS location via Browser Geolocation API and reverse-geocodes
 * via BigDataCloud (fallback: Nominatim OSM).
 */
export async function detectLocationByGPS(): Promise<LocationData> {
  if (!('geolocation' in navigator)) {
    throw new Error('Browser Anda tidak mendukung layanan lokasi GPS.');
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000,
    });
  }).catch((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      throw new Error('Izin lokasi ditolak. Aktifkan izin lokasi browser atau pilih kota manual.');
    }
    if (err.code === err.TIMEOUT) {
      throw new Error('Waktu pencarian sinyal GPS habis. Coba lagi atau gunakan deteksi IP.');
    }
    throw new Error('Lokasi GPS tidak tersedia saat ini.');
  });

  const { latitude: lat, longitude: lon, accuracy } = pos.coords;

  // Primary reverse geocoder: BigDataCloud (no key, fast, CORS)
  try {
    const bdc = await fetchJson<BigDataCloudResponse>(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`
    );
    const adminNames = (bdc.localityInfo?.administrative ?? []).map((a) => a.name);
    return buildLocationData({
      mode: 'gps',
      lat,
      lon,
      city: bdc.city || bdc.locality || '',
      region: bdc.principalSubdivision || '',
      country: bdc.countryName || '',
      countryCode: bdc.countryCode || 'ID',
      adminNames,
      accuracyMeters: Math.round(accuracy),
      sourceLabel: 'GPS Akurat (BigDataCloud)',
    });
  } catch {
    // Fallback reverse geocoder: Nominatim OpenStreetMap
    try {
      const nom = await fetchJson<{
        address?: {
          city?: string;
          town?: string;
          county?: string;
          municipality?: string;
          state?: string;
          country?: string;
          country_code?: string;
        };
      }>(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&accept-language=id`
      );
      const addr = nom.address ?? {};
      const city = addr.city || addr.town || addr.county || addr.municipality || '';
      return buildLocationData({
        mode: 'gps',
        lat,
        lon,
        city,
        region: addr.state ?? '',
        country: addr.country ?? '',
        countryCode: (addr.country_code ?? 'id').toUpperCase(),
        adminNames: [addr.state ?? '', city].filter(Boolean),
        accuracyMeters: Math.round(accuracy),
        sourceLabel: 'GPS Akurat (OpenStreetMap)',
      });
    } catch {
      return buildLocationData({
        mode: 'gps',
        lat,
        lon,
        city: `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
        region: '',
        country: '',
        countryCode: 'ID',
        accuracyMeters: Math.round(accuracy),
        sourceLabel: 'GPS Koordinat Langsung',
      });
    }
  }
}

/**
 * Resolves a manually selected Indonesian Kemenag (provinsi + kabkota) into full LocationData
 * with accurate WGS84 coordinates for Qibla compass and timezone.
 */
export async function resolveManualKemenagCity(
  provinsi: string,
  kabkota: string
): Promise<LocationData> {
  let lat = -6.2088;
  let lon = 106.8456;
  let foundCoords = false;

  const queryText = `${kabkota.replace(/^Kab\.\s*/i, 'Kabupaten ')}, ${provinsi}, Indonesia`;
  try {
    const results = await fetchJson<Array<{ lat: string; lon: string }>>(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&q=${encodeURIComponent(queryText)}`,
      6000
    );
    if (results.length > 0) {
      lat = parseFloat(results[0].lat);
      lon = parseFloat(results[0].lon);
      foundCoords = true;
    }
  } catch {
    // fallback query without province
  }

  if (!foundCoords) {
    try {
      const cleanName = kabkota.replace(/^(Kota|Kab\.)\s+/i, '');
      const results = await fetchJson<Array<{ lat: string; lon: string }>>(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&q=${encodeURIComponent(`${cleanName}, Indonesia`)}`,
        5000
      );
      if (results.length > 0) {
        lat = parseFloat(results[0].lat);
        lon = parseFloat(results[0].lon);
      }
    } catch {
      // keep approximate Jakarta fallback if completely offline
    }
  }

  return buildLocationData({
    mode: 'manual',
    lat,
    lon,
    city: kabkota,
    region: provinsi,
    country: 'Indonesia',
    countryCode: 'ID',
    explicitProvinsi: provinsi,
    explicitKabkota: kabkota,
    timezone: guessIndonesiaTimezone(lon),
    sourceLabel: 'Pilihan Manual (Kemenag RI)',
  });
}

export interface GlobalSearchResult {
  displayName: string;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
}

/** Searches cities worldwide using OpenStreetMap Nominatim */
export async function searchGlobalCities(query: string): Promise<GlobalSearchResult[]> {
  if (query.trim().length < 2) return [];
  const data = await fetchJson<
    Array<{
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        county?: string;
        state?: string;
        country?: string;
        country_code?: string;
      };
    }>
  >(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=id&q=${encodeURIComponent(query.trim())}`
  );

  return data.map((item) => {
    const a = item.address ?? {};
    const city = item.name || a.city || a.town || a.county || a.village || item.display_name.split(',')[0];
    return {
      displayName: item.display_name,
      city,
      region: a.state ?? '',
      country: a.country ?? '',
      countryCode: (a.country_code ?? '').toUpperCase(),
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
    };
  });
}

/** Converts a GlobalSearchResult into full LocationData (auto-detecting timezone via coordinates if needed) */
export async function selectGlobalCity(item: GlobalSearchResult): Promise<LocationData> {
  // Fetch timezone accurately from Aladhan timings endpoint metadata for exact lat/lon
  let timezone: string | undefined;
  try {
    const al = await fetchJson<{ data?: { meta?: { timezone?: string } } }>(
      `https://api.aladhan.com/v1/timings?latitude=${item.lat}&longitude=${item.lon}&method=20`,
      5000
    );
    timezone = al.data?.meta?.timezone;
  } catch {
    if (item.countryCode === 'ID') {
      timezone = guessIndonesiaTimezone(item.lon);
    }
  }

  return buildLocationData({
    mode: 'manual',
    lat: item.lat,
    lon: item.lon,
    city: item.city,
    region: item.region,
    country: item.country,
    countryCode: item.countryCode || 'ID',
    timezone,
    adminNames: [item.region, item.city].filter(Boolean),
    sourceLabel: item.countryCode === 'ID' ? 'Pencarian Kota (ID)' : 'Pencarian Kota (Global)',
  });
}
