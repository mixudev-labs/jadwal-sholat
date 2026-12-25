import type { DaySchedule, PrayerHighlightInfo } from '../types';

export const MAIN_PRAYER_SLOTS: Array<{
  key: PrayerHighlightInfo['key'];
  label: string;
}> = [
  { key: 'imsak', label: 'IMSAK' },
  { key: 'subuh', label: 'SUBUH' },
  { key: 'dzuhur', label: 'DZUHUR' },
  { key: 'ashar', label: 'ASHAR' },
  { key: 'maghrib', label: 'MAGHRIB' },
  { key: 'isya', label: 'ISYA' },
];

export const PRAYER_TITLE_CASE: Record<PrayerHighlightInfo['key'], string> = {
  imsak: 'Imsak',
  subuh: 'Subuh',
  dzuhur: 'Dzuhur',
  ashar: 'Ashar',
  maghrib: 'Maghrib',
  isya: 'Isya',
};

/** Parses "HH:MM" (or "HH:MM (WIB)") into seconds since midnight */
export function timeStringToSeconds(time: string): number {
  const clean = time.trim().slice(0, 5);
  const [hStr, mStr] = clean.split(':');
  const h = parseInt(hStr ?? '0', 10);
  const m = parseInt(mStr ?? '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 3600 + m * 60;
}

/** Sanitizes API time string to strict "HH:MM" */
export function cleanTime(raw: string | undefined): string {
  if (!raw) return '--:--';
  const m = raw.match(/(\d{1,2}):(\d{2})/);
  if (!m) return '--:--';
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/** Adds minutes to an "HH:MM" time string safely wrapping 24h */
export function addMinutesToTime(time: string, minutesToAdd: number): string {
  const totalSec = timeStringToSeconds(time) + minutesToAdd * 60;
  const wrapped = ((Math.floor(totalSec / 60) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function splitSecondsToHMS(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return {
    hours: String(h).padStart(2, '0'),
    minutes: String(m).padStart(2, '0'),
    seconds: String(s).padStart(2, '0'),
  };
}

/**
 * Determines the next upcoming prayer/imsak slot, remaining seconds,
 * and elapsed progress percentage from the previous prayer slot.
 */
export function getNextPrayerInfo(
  today: DaySchedule | undefined,
  tomorrow: DaySchedule | undefined,
  nowSeconds: number
): PrayerHighlightInfo | null {
  if (!today) return null;

  const slots = MAIN_PRAYER_SLOTS.map((slot) => ({
    key: slot.key,
    label: slot.label,
    time: today[slot.key],
    seconds: timeStringToSeconds(today[slot.key]),
  }));

  for (let i = 0; i < slots.length; i++) {
    if (slots[i].seconds > nowSeconds) {
      const next = slots[i];
      const prev =
        i > 0
          ? slots[i - 1]
          : {
              label: 'ISYA',
              time: today.isya,
              seconds: timeStringToSeconds(today.isya) - 86400,
            };
      const totalSpan = Math.max(1, next.seconds - prev.seconds);
      const elapsed = Math.max(0, nowSeconds - prev.seconds);
      return {
        key: next.key,
        label: next.label,
        time: next.time,
        isTomorrow: false,
        remainingSeconds: next.seconds - nowSeconds,
        progressPercent: Math.min(100, Math.max(0, (elapsed / totalSpan) * 100)),
        previousLabel: prev.label,
        previousTime: prev.time,
      };
    }
  }

  // All of today's prayers have passed -> countdown to tomorrow's Imsak
  const targetDay = tomorrow ?? today;
  const targetTime = targetDay.imsak;
  const targetSeconds = timeStringToSeconds(targetTime) + 86400;
  const prevSeconds = timeStringToSeconds(today.isya);
  const totalSpan = Math.max(1, targetSeconds - prevSeconds);
  const elapsed = Math.max(0, nowSeconds - prevSeconds);

  return {
    key: 'imsak',
    label: 'IMSAK',
    time: targetTime,
    isTomorrow: true,
    remainingSeconds: targetSeconds - nowSeconds,
    progressPercent: Math.min(100, Math.max(0, (elapsed / totalSpan) * 100)),
    previousLabel: 'ISYA',
    previousTime: today.isya,
  };
}
