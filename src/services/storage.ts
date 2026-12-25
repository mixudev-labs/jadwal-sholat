import type { LocationData, UserSettings } from '../types';

const PREFIX = 'jamdigital:v1:';
const CACHE_PREFIX = `${PREFIX}cache:`;

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  scheduleView: null,
  aladhanMethod: 20, // Kemenag RI
  preferCoordinateFormula: false,
  hijriAdjustment: 0,
  maghribHijriShift: false,
};

export const DEFAULT_LOCATION: LocationData = {
  mode: 'manual',
  shortName: 'SURAKARTA',
  displayName: 'Kota Surakarta, Jawa Tengah',
  region: 'Jawa Tengah',
  country: 'Indonesia',
  countryCode: 'ID',
  provinsi: 'Jawa Tengah',
  kabkota: 'Kota Surakarta',
  myquranId: '1434',
  lat: -7.5666,
  lon: 110.8167,
  timezone: 'Asia/Jakarta',
  tzAbbr: 'WIB',
  utcOffsetLabel: 'UTC+7',
  sourceLabel: 'Default (Surakarta)',
  updatedAt: 0,
};

function isStorageAvailable(): boolean {
  try {
    const testKey = `${PREFIX}__test__`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

const hasLS = typeof window !== 'undefined' && isStorageAvailable();

export function readSavedLocation(): LocationData | null {
  if (!hasLS) return null;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}location`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocationData;
    if (typeof parsed.lat === 'number' && typeof parsed.lon === 'number' && parsed.timezone) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocation(loc: LocationData): void {
  if (!hasLS) return;
  try {
    window.localStorage.setItem(`${PREFIX}location`, JSON.stringify(loc));
  } catch {
    // ignore quota errors
  }
}

export function readSettings(): UserSettings {
  if (!hasLS) return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}settings`);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  if (!hasLS) return;
  try {
    window.localStorage.setItem(`${PREFIX}settings`, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

interface CacheEnvelope<T> {
  data: T;
  savedAt: number;
  expiresAt: number;
}

export function readCache<T>(key: string, allowStale = false): { data: T; isStale: boolean } | null {
  if (!hasLS) return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const env = JSON.parse(raw) as CacheEnvelope<T>;
    const now = Date.now();
    const isStale = now > env.expiresAt;
    if (isStale && !allowStale) return null;
    return { data: env.data, isStale };
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T, ttlMs: number): void {
  if (!hasLS) return;
  try {
    const env: CacheEnvelope<T> = {
      data,
      savedAt: Date.now(),
      expiresAt: Date.now() + ttlMs,
    };
    window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(env));
  } catch {
    // On storage quota exceeded, evict oldest cache entries and retry once
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) keysToRemove.push(k);
      }
      keysToRemove.slice(0, Math.ceil(keysToRemove.length / 2)).forEach((k) => {
        window.localStorage.removeItem(k);
      });
      const env: CacheEnvelope<T> = {
        data,
        savedAt: Date.now(),
        expiresAt: Date.now() + ttlMs,
      };
      window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(env));
    } catch {
      // ignore if still full
    }
  }
}

export function clearScheduleCache(): void {
  if (!hasLS) return;
  const toDelete: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && (k.startsWith(`${CACHE_PREFIX}schedule:`) || k.startsWith(`${CACHE_PREFIX}hijri:`))) {
      toDelete.push(k);
    }
  }
  toDelete.forEach((k) => window.localStorage.removeItem(k));
}

export function getCacheStats(): { entries: number; bytes: number } {
  if (!hasLS) return { entries: 0, bytes: 0 };
  let entries = 0;
  let bytes = 0;
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(PREFIX)) {
      entries++;
      bytes += (window.localStorage.getItem(k)?.length ?? 0) * 2;
    }
  }
  return { entries, bytes };
}
