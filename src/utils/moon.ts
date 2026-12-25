/**
 * Astronomical Lunar Phase Engine
 * Uses mean synodic month (29.530588853 days) anchored to J2000 New Moon
 * (6 January 2000, 18:14:00 UTC). Accurate to ~1 hour for visual display.
 */

const SYNODIC_MONTH = 29.530588853;
const KNOWN_NEW_MOON_UTC = Date.UTC(2000, 0, 6, 18, 14, 0);

export type MoonPhaseId =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent';

export interface MoonPhaseInfo {
  id: MoonPhaseId;
  nameId: string;
  subtitleId: string;
  /** Phase normalized 0..1 (0=New, 0.25=First Quarter, 0.5=Full, 0.75=Last Quarter) */
  phase: number;
  /** Age in days since New Moon (0..29.53) */
  ageDays: number;
  /** Illumination percentage 0..100 */
  illuminationPct: number;
  /** Days remaining until next Full Moon */
  daysToFull: number;
  /** Days remaining until next New Moon */
  daysToNew: number;
}

export function getMoonPhase(date: Date): MoonPhaseInfo {
  const diffDays = (date.getTime() - KNOWN_NEW_MOON_UTC) / 86_400_000;
  const ageDays = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phase = ageDays / SYNODIC_MONTH;
  const illumination = 0.5 * (1 - Math.cos(2 * Math.PI * phase));
  const illuminationPct = Math.round(illumination * 100);

  let id: MoonPhaseId;
  let nameId: string;
  let subtitleId: string;

  if (phase < 0.03 || phase >= 0.97) {
    id = 'new';
    nameId = 'Bulan Baru (Ijtima)';
    subtitleId = 'Awal siklus bulan Hijriah';
  } else if (phase < 0.22) {
    id = 'waxing-crescent';
    nameId = 'Sabit Awal (Hilal)';
    subtitleId = 'Cahaya bulan terus bertambah';
  } else if (phase < 0.28) {
    id = 'first-quarter';
    nameId = 'Kuartir Pertama';
    subtitleId = 'Separuh kanan bulan terang';
  } else if (phase < 0.47) {
    id = 'waxing-gibbous';
    nameId = 'Cembung Awal';
    subtitleId = 'Menjelang bulan purnama';
  } else if (phase < 0.53) {
    id = 'full';
    nameId = 'Bulan Purnama';
    subtitleId = 'Bulan tampak bulat penuh';
  } else if (phase < 0.72) {
    id = 'waning-gibbous';
    nameId = 'Cembung Akhir';
    subtitleId = 'Cahaya perlahan mulai surut';
  } else if (phase < 0.78) {
    id = 'last-quarter';
    nameId = 'Kuartir Akhir';
    subtitleId = 'Separuh kiri bulan terang';
  } else {
    id = 'waning-crescent';
    nameId = 'Sabit Akhir';
    subtitleId = 'Menjelang awal bulan baru';
  }

  const daysToFull =
    phase <= 0.5
      ? (0.5 - phase) * SYNODIC_MONTH
      : (1.5 - phase) * SYNODIC_MONTH;
  const daysToNew = (1 - phase) * SYNODIC_MONTH;

  return {
    id,
    nameId,
    subtitleId,
    phase,
    ageDays,
    illuminationPct,
    daysToFull: Math.max(0, Math.round(daysToFull)),
    daysToNew: Math.max(0, Math.round(daysToNew)),
  };
}

/**
 * Generates an accurate SVG path for the illuminated portion of the moon disc
 * centered at (cx, cy) with radius r.
 */
export function buildMoonLitPath(
  phase: number,
  cx = 50,
  cy = 50,
  r = 42
): string {
  const p = ((phase % 1) + 1) % 1;
  // Practically New Moon
  if (p < 0.015 || p > 0.985) return '';
  // Practically Full Moon
  if (p > 0.485 && p < 0.515) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }

  const k = Math.cos(2 * Math.PI * p);
  const rx = Math.max(0.01, Math.abs(k) * r);
  const topY = cy - r;
  const botY = cy + r;

  if (p <= 0.5) {
    // Waxing: outer arc on right (sweep=1)
    const innerSweep = p < 0.25 ? 0 : 1;
    return `M ${cx} ${topY} A ${r} ${r} 0 0 1 ${cx} ${botY} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${topY} Z`;
  }
  // Waning: outer arc on left (sweep=0)
  const innerSweep = p < 0.75 ? 0 : 1;
  return `M ${cx} ${topY} A ${r} ${r} 0 0 0 ${cx} ${botY} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${topY} Z`;
}
