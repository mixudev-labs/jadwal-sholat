import type { DaySchedule, HijriDate } from '../types';
import { addMinutesToTime, timeStringToSeconds } from './prayer';

export interface NightTimesInfo {
  /** Duration from Subuh to Maghrib formatted e.g. "14j 01m" */
  fastingDuration: string;
  /** Duration from Terbit to Maghrib formatted e.g. "12j 41m" */
  daylightDuration: string;
  /** Duration from Maghrib to next Subuh formatted e.g. "9j 59m" */
  nightDuration: string;
  /** Syar'i midnight (midpoint between Maghrib and Subuh) HH:MM */
  islamicMidnight: string;
  /** Start of last third of the night (best time for Tahajud) HH:MM */
  lastThirdStart: string;
  /** Progress along solar arc 0..1 when daytime */
  sunProgress: number;
  /** Whether current time is between Terbit and Maghrib */
  isDaytime: boolean;
  /** Status label under arc */
  solarStatusLabel: string;
}

function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}j ${String(m).padStart(2, '0')}m`;
}

/**
 * Computes solar arc progress, fasting/daylight/night durations,
 * syar'i midnight, and start of the last third of the night (Tahajud).
 */
export function calculateSolarAndNightInfo(
  today: DaySchedule | undefined,
  tomorrow: DaySchedule | undefined,
  nowSeconds: number
): NightTimesInfo | null {
  if (!today) return null;

  const subuhSec = timeStringToSeconds(today.subuh);
  const terbitSec = timeStringToSeconds(today.terbit);
  const maghribSec = timeStringToSeconds(today.maghrib);
  const nextSubuhSec = timeStringToSeconds((tomorrow ?? today).subuh) + 86400;

  const fastingMin = (maghribSec - subuhSec) / 60;
  const daylightMin = (maghribSec - terbitSec) / 60;
  const nightSec = Math.max(60, nextSubuhSec - maghribSec);
  const nightMin = nightSec / 60;

  const midnightOffsetMin = Math.round(nightMin / 2);
  const lastThirdOffsetMin = Math.round((nightMin * 2) / 3);

  const islamicMidnight = addMinutesToTime(today.maghrib, midnightOffsetMin);
  const lastThirdStart = addMinutesToTime(today.maghrib, lastThirdOffsetMin);

  const isDaytime = nowSeconds >= terbitSec && nowSeconds <= maghribSec;
  let sunProgress = 0;
  let solarStatusLabel = '';

  if (isDaytime) {
    sunProgress = (nowSeconds - terbitSec) / Math.max(1, maghribSec - terbitSec);
    const remainMin = Math.ceil((maghribSec - nowSeconds) / 60);
    solarStatusLabel = `Terbenam dalam ${formatDurationMinutes(remainMin)}`;
  } else if (nowSeconds < terbitSec) {
    sunProgress = 0;
    const remainMin = Math.ceil((terbitSec - nowSeconds) / 60);
    solarStatusLabel = `Terbit dalam ${formatDurationMinutes(remainMin)}`;
  } else {
    sunProgress = 1;
    const remainMin = Math.ceil((nextSubuhSec - nowSeconds) / 60);
    solarStatusLabel = `Subuh dalam ${formatDurationMinutes(remainMin)}`;
  }

  return {
    fastingDuration: formatDurationMinutes(fastingMin),
    daylightDuration: formatDurationMinutes(daylightMin),
    nightDuration: formatDurationMinutes(nightMin),
    islamicMidnight,
    lastThirdStart,
    sunProgress: Math.min(1, Math.max(0, sunProgress)),
    isDaytime,
    solarStatusLabel,
  };
}

export type SunnahBadgeKind = 'gold' | 'green' | 'warn';

export interface SunnahItem {
  id: string;
  title: string;
  detail: string;
  kind: SunnahBadgeKind;
  isFasting?: boolean;
}

/**
 * Derives authentic sunnah observances, recommended fasts, or forbidden fasting days
 * from Indonesian weekday and Hijri date.
 */
export function getSunnahForDate(hari: string, hijri?: HijriDate): SunnahItem[] {
  const items: SunnahItem[] = [];
  if (!hijri) return items;

  const { day: hd, month: hm } = hijri;

  // Days when fasting is prohibited (Idul Fitri, Idul Adha, Tasyrik)
  if (hm === 10 && hd === 1) {
    items.push({
      id: 'idul-fitri',
      title: 'Hari Raya Idul Fitri',
      detail: 'Diharamkan berpuasa pada 1 Syawal.',
      kind: 'warn',
    });
    return items;
  }
  if (hm === 12 && hd === 10) {
    items.push({
      id: 'idul-adha',
      title: 'Hari Raya Idul Adha',
      detail: 'Diharamkan berpuasa pada 10 Zulhijah.',
      kind: 'warn',
    });
    return items;
  }
  if (hm === 12 && hd >= 11 && hd <= 13) {
    items.push({
      id: 'tasyrik',
      title: 'Hari Tasyrik',
      detail: 'Diharamkan berpuasa (11–13 Zulhijah).',
      kind: 'warn',
    });
    return items;
  }

  // Mandatory Ramadan fasting
  if (hm === 9) {
    items.push({
      id: 'ramadan',
      title: `Puasa Ramadan · Hari ke-${hd}`,
      detail: 'Perbanyak tilawah, sedekah, & qiyamul lail.',
      kind: 'gold',
      isFasting: true,
    });
  } else {
    // High-virtue annual sunnah fasts
    if (hm === 1 && hd === 9) {
      items.push({
        id: 'tasua',
        title: "Puasa Tasu'a (9 Muharram)",
        detail: 'Sunnah menyertai puasa Asyura esok hari.',
        kind: 'gold',
        isFasting: true,
      });
    } else if (hm === 1 && hd === 10) {
      items.push({
        id: 'asyura',
        title: 'Puasa Asyura (10 Muharram)',
        detail: 'Menghapus dosa setahun yang lalu.',
        kind: 'gold',
        isFasting: true,
      });
    } else if (hm === 12 && hd === 8) {
      items.push({
        id: 'tarwiyah',
        title: 'Amalan Awal Zulhijah',
        detail: '10 hari pertama Zulhijah penuh keutamaan.',
        kind: 'gold',
        isFasting: true,
      });
    } else if (hm === 12 && hd === 9) {
      items.push({
        id: 'arafah',
        title: 'Puasa Arafah (9 Zulhijah)',
        detail: 'Menghapus dosa setahun lalu & yang akan datang.',
        kind: 'gold',
        isFasting: true,
      });
    } else if (hm === 10 && hd >= 2) {
      items.push({
        id: 'syawal',
        title: 'Puasa Sunnah Syawal',
        detail: 'Kesempatan 6 hari puasa di bulan Syawal.',
        kind: 'green',
        isFasting: true,
      });
    }

    // Ayyamul Bidh (13, 14, 15 Hijriah)
    if (hd >= 13 && hd <= 15) {
      items.push({
        id: 'ayyamul-bidh',
        title: `Ayyamul Bidh (${hd} ${hijri.monthName})`,
        detail: 'Puasa sunnah pertengahan bulan Hijriah.',
        kind: 'gold',
        isFasting: true,
      });
    }

    // Senin & Kamis
    if (hari === 'Senin') {
      items.push({
        id: 'senin',
        title: 'Puasa Sunnah Senin',
        detail: 'Hari diangkatnya amal & kelahiran Nabi ﷺ.',
        kind: 'green',
        isFasting: true,
      });
    } else if (hari === 'Kamis') {
      items.push({
        id: 'kamis',
        title: 'Puasa Sunnah Kamis',
        detail: 'Amalan utama mingguan yang dicontohkan Nabi ﷺ.',
        kind: 'green',
        isFasting: true,
      });
    }
  }

  // Friday special virtues
  if (hari === 'Jumat') {
    items.push({
      id: 'jumat',
      title: 'Sunnah Hari Jumat',
      detail: 'Baca Al-Kahfi, perbanyak shalawat, & doa ba\'da Ashar.',
      kind: 'green',
    });
  }

  return items;
}

/** Compact one-line indicator whether a day has a fasting observance */
export function hasFastingSunnah(hari: string, hijri?: HijriDate): boolean {
  return getSunnahForDate(hari, hijri).some((i) => i.isFasting);
}
