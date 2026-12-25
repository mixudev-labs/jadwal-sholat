import {
  CALCULATION_METHODS,
  type DaySchedule,
  type HijriDate,
  type LocationData,
  type MonthlyScheduleResult,
  type UserSettings,
} from '../types';
import {
  HIJRI_MONTHS_ID,
  formatIsoDate,
  getFallbackHijriDate,
  getWetonJawa,
} from '../utils/calendar';
import { addMinutesToTime, cleanTime } from '../utils/prayer';
import { readCache, writeCache } from './storage';

const TTL_SCHEDULE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const TTL_HIJRI_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const TTL_META_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

async function fetchJson<T>(url: string, timeoutMs = 9000): Promise<T> {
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

/** Fetches official Kemenag province list from EQuran.id (cached 30 days) */
export async function fetchEquranProvinces(): Promise<string[]> {
  const key = 'equran:provinsi';
  const cached = readCache<string[]>(key);
  if (cached) return cached.data;

  const json = await fetchJson<{ code: number; data: string[] }>(
    'https://equran.id/api/v2/shalat/provinsi'
  );
  if (Array.isArray(json.data) && json.data.length > 0) {
    writeCache(key, json.data, TTL_META_MS);
    return json.data;
  }
  const stale = readCache<string[]>(key, true);
  if (stale) return stale.data;
  throw new Error('Gagal memuat daftar provinsi.');
}

/** Fetches official Kemenag kab/kota list for a province from EQuran.id (cached 30 days) */
export async function fetchEquranKabKota(provinsi: string): Promise<string[]> {
  const key = `equran:kabkota:${provinsi}`;
  const cached = readCache<string[]>(key);
  if (cached) return cached.data;

  const json = await fetchJson<{ code: number; data: string[] }>(
    `https://equran.id/api/v2/shalat/kabkota?provinsi=${encodeURIComponent(provinsi)}`
  );
  if (Array.isArray(json.data) && json.data.length > 0) {
    writeCache(key, json.data, TTL_META_MS);
    return json.data;
  }
  const stale = readCache<string[]>(key, true);
  if (stale) return stale.data;
  throw new Error(`Gagal memuat daftar kota untuk ${provinsi}.`);
}

/** Searches MyQuran city ID for fallback Kemenag mirror */
export async function findMyQuranCityId(cityQuery: string): Promise<string | undefined> {
  const clean = cityQuery
    .replace(/^(Kota Administrasi|Kota|Kab\.|Kabupaten)\s+/i, '')
    .trim()
    .toLowerCase();
  if (!clean) return undefined;

  const key = `myquran:cari:${clean}`;
  const cached = readCache<string>(key);
  if (cached) return cached.data;

  const json = await fetchJson<{
    status: boolean;
    data?: Array<{ id: string; lokasi: string }>;
  }>(`https://api.myquran.com/v2/sholat/kota/cari/${encodeURIComponent(clean)}`);

  if (!json.status || !json.data || json.data.length === 0) return undefined;

  const wantsKab = /^kab/i.test(cityQuery.trim());
  const match =
    json.data.find((d) =>
      wantsKab
        ? d.lokasi.toLowerCase().includes('kab')
        : d.lokasi.toLowerCase().includes('kota')
    ) ?? json.data[0];

  if (match?.id) {
    writeCache(key, match.id, TTL_META_MS);
    return match.id;
  }
  return undefined;
}

/**
 * Fetches monthly Gregorian -> Hijri mapping from Aladhan API (1 fast call per month, cached 30 days).
 * Keyed by day number 1..31.
 */
export async function fetchMonthlyHijriMap(
  year: number,
  month: number
): Promise<Record<number, HijriDate>> {
  const cacheKey = `hijri:${year}-${String(month).padStart(2, '0')}`;
  const cached = readCache<Record<number, HijriDate>>(cacheKey);
  if (cached) return cached.data;

  try {
    const json = await fetchJson<{
      code: number;
      data?: Array<{
        gregorian: { day: string };
        hijri: { day: string; month: { number: number }; year: string };
      }>;
    }>(`https://api.aladhan.com/v1/gToHCalendar/${month}/${year}`, 7000);

    if (Array.isArray(json.data) && json.data.length > 0) {
      const map: Record<number, HijriDate> = {};
      for (const item of json.data) {
        const gDay = parseInt(item.gregorian.day, 10);
        const hMonth = item.hijri.month.number;
        map[gDay] = {
          day: parseInt(item.hijri.day, 10),
          month: hMonth,
          monthName: HIJRI_MONTHS_ID[hMonth] ?? `Bulan ${hMonth}`,
          year: parseInt(item.hijri.year, 10),
        };
      }
      writeCache(cacheKey, map, TTL_HIJRI_MS);
      return map;
    }
  } catch {
    const stale = readCache<Record<number, HijriDate>>(cacheKey, true);
    if (stale) return stale.data;
  }

  // Offline fallback via Intl islamic-umalqura
  const daysInMonth = new Date(year, month, 0).getDate();
  const fallback: Record<number, HijriDate> = {};
  for (let d = 1; d <= daysInMonth; d++) {
    fallback[d] = getFallbackHijriDate(year, month, d, 0);
  }
  return fallback;
}

function attachCalendarMeta(
  days: Array<Omit<DaySchedule, 'pasaran' | 'hijri'>>,
  year: number,
  month: number,
  hijriMap: Record<number, HijriDate>
): DaySchedule[] {
  return days.map((d) => {
    const weton = getWetonJawa(year, month, d.tanggal);
    const hijri = hijriMap[d.tanggal] ?? getFallbackHijriDate(year, month, d.tanggal, 0);
    return {
      ...d,
      hari: d.hari || weton.hari,
      pasaran: weton.pasaran,
      hijri,
    };
  });
}

function buildScheduleCacheKey(
  loc: LocationData,
  year: number,
  month: number,
  settings: UserSettings
): string {
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  if (!settings.preferCoordinateFormula && loc.countryCode === 'ID' && loc.provinsi && loc.kabkota) {
    return `schedule:id:${loc.provinsi}|${loc.kabkota}:${ym}`;
  }
  const latKey = loc.lat.toFixed(2);
  const lonKey = loc.lon.toFixed(2);
  return `schedule:geo:${latKey},${lonKey}:m${settings.aladhanMethod}:${ym}`;
}

async function fetchFromEquran(
  provinsi: string,
  kabkota: string,
  year: number,
  month: number
): Promise<Array<Omit<DaySchedule, 'pasaran' | 'hijri'>>> {
  const url = `https://equran.id/api/v2/shalat?provinsi=${encodeURIComponent(provinsi)}&kabkota=${encodeURIComponent(kabkota)}&bulan=${month}&tahun=${year}`;
  const json = await fetchJson<{
    code: number;
    data?: {
      jadwal?: Array<{
        tanggal: number;
        tanggal_lengkap: string;
        hari: string;
        imsak: string;
        subuh: string;
        terbit: string;
        dhuha: string;
        dzuhur: string;
        ashar: string;
        maghrib: string;
        isya: string;
      }>;
    };
  }>(url);

  const list = json.data?.jadwal;
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('EQuran jadwal kosong');
  }
  return list.map((j) => ({
    tanggal: j.tanggal,
    tanggalLengkap: j.tanggal_lengkap || formatIsoDate(year, month, j.tanggal),
    hari: j.hari,
    imsak: cleanTime(j.imsak),
    subuh: cleanTime(j.subuh),
    terbit: cleanTime(j.terbit),
    dhuha: cleanTime(j.dhuha),
    dzuhur: cleanTime(j.dzuhur),
    ashar: cleanTime(j.ashar),
    maghrib: cleanTime(j.maghrib),
    isya: cleanTime(j.isya),
  }));
}

async function fetchFromMyQuran(
  cityId: string,
  year: number,
  month: number
): Promise<Array<Omit<DaySchedule, 'pasaran' | 'hijri'>>> {
  const url = `https://api.myquran.com/v2/sholat/jadwal/${cityId}/${year}/${String(month).padStart(2, '0')}`;
  const json = await fetchJson<{
    status: boolean;
    data?: {
      jadwal?: Array<{
        date: string;
        imsak: string;
        subuh: string;
        terbit: string;
        dhuha: string;
        dzuhur: string;
        ashar: string;
        maghrib: string;
        isya: string;
      }>;
    };
  }>(url);

  const list = json.data?.jadwal;
  if (!json.status || !Array.isArray(list) || list.length === 0) {
    throw new Error('MyQuran jadwal kosong');
  }
  return list.map((j) => {
    const dayNum = parseInt(j.date.split('-')[2] ?? '1', 10);
    return {
      tanggal: dayNum,
      tanggalLengkap: j.date,
      hari: getWetonJawa(year, month, dayNum).hari,
      imsak: cleanTime(j.imsak),
      subuh: cleanTime(j.subuh),
      terbit: cleanTime(j.terbit),
      dhuha: cleanTime(j.dhuha),
      dzuhur: cleanTime(j.dzuhur),
      ashar: cleanTime(j.ashar),
      maghrib: cleanTime(j.maghrib),
      isya: cleanTime(j.isya),
    };
  });
}

async function fetchFromAladhan(
  lat: number,
  lon: number,
  year: number,
  month: number,
  methodId: number
): Promise<{
  days: Array<Omit<DaySchedule, 'pasaran' | 'hijri'>>;
  hijriMap: Record<number, HijriDate>;
}> {
  const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${lat}&longitude=${lon}&method=${methodId}`;
  const json = await fetchJson<{
    code: number;
    data?: Array<{
      timings: {
        Imsak: string;
        Fajr: string;
        Sunrise: string;
        Dhuhr: string;
        Asr: string;
        Maghrib: string;
        Isha: string;
      };
      date: {
        gregorian: { day: string };
        hijri: { day: string; month: { number: number }; year: string };
      };
    }>;
  }>(url);

  if (!Array.isArray(json.data) || json.data.length === 0) {
    throw new Error('Aladhan calendar kosong');
  }

  const hijriMap: Record<number, HijriDate> = {};
  const days = json.data.map((entry) => {
    const dayNum = parseInt(entry.date.gregorian.day, 10);
    const sunrise = cleanTime(entry.timings.Sunrise);
    const hMonth = entry.date.hijri.month.number;
    hijriMap[dayNum] = {
      day: parseInt(entry.date.hijri.day, 10),
      month: hMonth,
      monthName: HIJRI_MONTHS_ID[hMonth] ?? `Bulan ${hMonth}`,
      year: parseInt(entry.date.hijri.year, 10),
    };

    return {
      tanggal: dayNum,
      tanggalLengkap: formatIsoDate(year, month, dayNum),
      hari: getWetonJawa(year, month, dayNum).hari,
      imsak: cleanTime(entry.timings.Imsak),
      subuh: cleanTime(entry.timings.Fajr),
      terbit: sunrise,
      // Standard Kemenag RI Dhuha (~4.5° sun altitude ≈ 26-28 min after sunrise in tropics)
      dhuha: addMinutesToTime(sunrise, 27),
      dzuhur: cleanTime(entry.timings.Dhuhr),
      ashar: cleanTime(entry.timings.Asr),
      maghrib: cleanTime(entry.timings.Maghrib),
      isya: cleanTime(entry.timings.Isha),
    };
  });

  return { days, hijriMap };
}

/**
 * Fetches monthly prayer schedule using multi-tier fallback chain and caches locally in localStorage.
 */
export async function fetchMonthlySchedule(
  loc: LocationData,
  year: number,
  month: number,
  settings: UserSettings,
  forceRefresh = false
): Promise<MonthlyScheduleResult> {
  const cacheKey = buildScheduleCacheKey(loc, year, month, settings);

  if (!forceRefresh) {
    const cached = readCache<MonthlyScheduleResult>(cacheKey);
    if (cached) {
      return { ...cached.data, fromCache: true };
    }
  }

  const useIndonesianOfficial = !settings.preferCoordinateFormula && loc.countryCode === 'ID';
  const methodMeta =
    CALCULATION_METHODS.find((m) => m.id === settings.aladhanMethod) ?? CALCULATION_METHODS[0];

  try {
    if (useIndonesianOfficial) {
      // Tier 1: EQuran.id (official Bimas Islam Kemenag RI data)
      if (loc.provinsi && loc.kabkota) {
        try {
          const [rawDays, hijriMap] = await Promise.all([
            fetchFromEquran(loc.provinsi, loc.kabkota, year, month),
            fetchMonthlyHijriMap(year, month),
          ]);
          const result: MonthlyScheduleResult = {
            month,
            year,
            source: 'equran-kemenag',
            sourceLabel: 'Kemenag RI · EQuran.id',
            methodLabel: 'Standar Bimas Islam Kemenag RI',
            locationLabel: loc.kabkota,
            fetchedAt: Date.now(),
            fromCache: false,
            days: attachCalendarMeta(rawDays, year, month, hijriMap),
          };
          writeCache(cacheKey, result, TTL_SCHEDULE_MS);
          return result;
        } catch {
          // continue to Tier 2
        }
      }

      // Tier 2: MyQuran v2 (Kemenag RI mirror)
      try {
        const myqId = loc.myquranId ?? (await findMyQuranCityId(loc.kabkota ?? loc.shortName));
        if (myqId) {
          const [rawDays, hijriMap] = await Promise.all([
            fetchFromMyQuran(myqId, year, month),
            fetchMonthlyHijriMap(year, month),
          ]);
          const result: MonthlyScheduleResult = {
            month,
            year,
            source: 'myquran-kemenag',
            sourceLabel: 'Kemenag RI · MyQuran API',
            methodLabel: 'Standar Bimas Islam Kemenag RI',
            locationLabel: loc.kabkota ?? loc.displayName,
            fetchedAt: Date.now(),
            fromCache: false,
            days: attachCalendarMeta(rawDays, year, month, hijriMap),
          };
          writeCache(cacheKey, result, TTL_SCHEDULE_MS);
          return result;
        }
      } catch {
        // continue to Tier 3 (Aladhan)
      }
    }

    // Tier 3 (or primary for Global / coordinate-precision mode): Aladhan API
    const { days: rawDays, hijriMap } = await fetchFromAladhan(
      loc.lat,
      loc.lon,
      year,
      month,
      settings.aladhanMethod
    );
    const result: MonthlyScheduleResult = {
      month,
      year,
      source: 'aladhan',
      sourceLabel: `Aladhan API (${methodMeta.name})`,
      methodLabel: `${methodMeta.name} · ${loc.lat.toFixed(3)}, ${loc.lon.toFixed(3)}`,
      locationLabel: loc.displayName,
      fetchedAt: Date.now(),
      fromCache: false,
      days: attachCalendarMeta(rawDays, year, month, hijriMap),
    };
    writeCache(cacheKey, result, TTL_SCHEDULE_MS);
    return result;
  } catch (err) {
    // Graceful offline recovery: use stale cache if any exists
    const stale = readCache<MonthlyScheduleResult>(cacheKey, true);
    if (stale) {
      return { ...stale.data, fromCache: true };
    }
    throw err instanceof Error ? err : new Error('Gagal memuat jadwal shalat dari server.');
  }
}
