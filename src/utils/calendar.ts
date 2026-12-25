import type { HijriDate } from '../types';

export const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const HARI_INDO = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const PASARAN_JAWA = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];

export const NEPTU_HARI: Record<string, number> = {
  Minggu: 5,
  Senin: 4,
  Selasa: 3,
  Rabu: 7,
  Kamis: 8,
  Jumat: 6,
  Sabtu: 9,
};

export const NEPTU_PASARAN: Record<string, number> = {
  Legi: 5,
  Pahing: 9,
  Pon: 7,
  Wage: 4,
  Kliwon: 8,
};

export const HIJRI_MONTHS_ID: Record<number, string> = {
  1: 'Muharram',
  2: 'Safar',
  3: 'Rabiul Awal',
  4: 'Rabiul Akhir',
  5: 'Jumadil Awal',
  6: 'Jumadil Akhir',
  7: 'Rajab',
  8: "Sya'ban",
  9: 'Ramadan',
  10: 'Syawal',
  11: 'Zulqaidah',
  12: 'Zulhijah',
};

const safeMod = (n: number, m: number): number => ((n % m) + m) % m;

/**
 * Calculates Javanese Pasaran (Legi, Pahing, Pon, Wage, Kliwon),
 * Indonesian weekday, and Neptu using UTC midnight difference from
 * 1 January 1970 (which is Kamis Wage).
 */
export function getWetonJawa(year: number, month: number, day: number): {
  hari: string;
  pasaran: string;
  weton: string;
  neptuHari: number;
  neptuPasaran: number;
  neptuTotal: number;
} {
  const targetUtc = Date.UTC(year, month - 1, day);
  const epochUtc = Date.UTC(1970, 0, 1); // Kamis Wage
  const diffDays = Math.floor((targetUtc - epochUtc) / 86_400_000);

  const hariList = ['Kamis', 'Jumat', 'Sabtu', 'Minggu', 'Senin', 'Selasa', 'Rabu'];
  const hari = hariList[safeMod(diffDays, 7)];
  // 1 Jan 1970 is Wage (index 3 in Legi..Kliwon)
  const pasaran = PASARAN_JAWA[safeMod(diffDays + 3, 5)];
  const neptuHari = NEPTU_HARI[hari] ?? 0;
  const neptuPasaran = NEPTU_PASARAN[pasaran] ?? 0;

  return {
    hari,
    pasaran,
    weton: `${hari} ${pasaran}`,
    neptuHari,
    neptuPasaran,
    neptuTotal: neptuHari + neptuPasaran,
  };
}

/**
 * Offline Hijri fallback using browser Intl Islamic Umm al-Qura calendar.
 * Note: For maximum Indonesian accuracy, Aladhan API calendar is fetched first
 * and cached locally; this ensures the UI never shows blank Hijri dates offline.
 */
export function getFallbackHijriDate(
  year: number,
  month: number,
  day: number,
  adjustmentDays = 0
): HijriDate {
  const dt = new Date(Date.UTC(year, month - 1, day + adjustmentDays, 12, 0, 0));
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const parts = formatter.formatToParts(dt);
    const d = parseInt(parts.find((p) => p.type === 'day')?.value ?? '1', 10);
    const m = parseInt(parts.find((p) => p.type === 'month')?.value ?? '1', 10);
    const y = parseInt(parts.find((p) => p.type === 'year')?.value ?? '1448', 10);
    return {
      day: d,
      month: m,
      monthName: HIJRI_MONTHS_ID[m] ?? `Bulan ${m}`,
      year: y,
    };
  } catch {
    return { day: 1, month: 1, monthName: 'Muharram', year: 1448 };
  }
}

/** Returns adjusted HijriDate by applying +/- day offset safely via Julian-like month stepping */
export function shiftHijriDate(base: HijriDate | undefined, year: number, month: number, day: number, offset: number): HijriDate {
  if (!base && offset === 0) return getFallbackHijriDate(year, month, day, 0);
  if (!base) return getFallbackHijriDate(year, month, day, offset);
  if (offset === 0) return base;
  const newDay = base.day + offset;
  if (newDay >= 1 && newDay <= 29) {
    return { ...base, day: newDay };
  }
  return getFallbackHijriDate(year, month, day, offset);
}

/** Returns YYYY-MM-DD, time parts, etc. in any IANA timezone */
export function getZonedDateParts(now: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  isoDate: string;
} {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }
  const parts = formatter.formatToParts(now);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '0', 10);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  let hour = get('hour');
  if (hour === 24) hour = 0;
  const minute = get('minute');
  const second = get('second');
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hour, minute, second, isoDate };
}

/** Derives WIB/WITA/WIT or UTC offset abbreviation from an IANA timezone */
export function getTimezoneMeta(timeZone: string, date = new Date()): {
  abbr: string;
  utcOffsetLabel: string;
} {
  if (timeZone === 'Asia/Jakarta' || timeZone === 'Asia/Pontianak') {
    return { abbr: 'WIB', utcOffsetLabel: 'UTC+7' };
  }
  if (timeZone === 'Asia/Makassar' || timeZone === 'Asia/Ujung_Pandang') {
    return { abbr: 'WITA', utcOffsetLabel: 'UTC+8' };
  }
  if (timeZone === 'Asia/Jayapura') {
    return { abbr: 'WIT', utcOffsetLabel: 'UTC+9' };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const raw = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
    const utcOffsetLabel = raw.replace('GMT', 'UTC') || 'UTC';
    const shortParts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(date);
    const abbrRaw = shortParts.find((p) => p.type === 'timeZoneName')?.value ?? utcOffsetLabel;
    const abbr = abbrRaw.startsWith('GMT') ? abbrRaw.replace('GMT', 'UTC') : abbrRaw;
    return { abbr, utcOffsetLabel };
  } catch {
    return { abbr: 'WIB', utcOffsetLabel: 'UTC+7' };
  }
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getHijriMonthSpan(days: Array<{ hijri?: HijriDate }>): string {
  const seen: string[] = [];
  for (const d of days) {
    if (!d.hijri) continue;
    const label = `${d.hijri.monthName} ${d.hijri.year}`;
    if (!seen.includes(label)) {
      seen.push(label);
    }
  }
  if (seen.length === 0) return '';
  if (seen.length === 1) return `${seen[0]} H`;
  const first = seen[0].split(' ');
  const last = seen[seen.length - 1].split(' ');
  if (first[first.length - 1] === last[last.length - 1]) {
    const m1 = first.slice(0, -1).join(' ');
    const m2 = last.slice(0, -1).join(' ');
    return `${m1} – ${m2} ${last[last.length - 1]} H`;
  }
  return `${seen[0]} – ${seen[seen.length - 1]} H`;
}
