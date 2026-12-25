export type LocationMode = 'gps' | 'ip' | 'manual';

export interface LocationData {
  mode: LocationMode;
  /** Short uppercase label for folder tab (e.g., "SURAKARTA") */
  shortName: string;
  /** Full readable city label (e.g., "Surakarta, Indonesia") */
  displayName: string;
  /** Region / province name */
  region: string;
  /** Country name */
  country: string;
  /** ISO country code (e.g., "ID") */
  countryCode: string;
  /** Official Kemenag province name for EQuran.id API */
  provinsi?: string;
  /** Official Kemenag kab/kota name for EQuran.id API */
  kabkota?: string;
  /** MyQuran city ID fallback */
  myquranId?: string;
  /** WGS84 Latitude */
  lat: number;
  /** WGS84 Longitude */
  lon: number;
  /** IANA timezone (e.g., "Asia/Jakarta") */
  timezone: string;
  /** Human-readable abbreviation (e.g., "WIB", "WITA", "WIT", "AST") */
  tzAbbr: string;
  /** Formatted UTC offset (e.g., "UTC+7") */
  utcOffsetLabel: string;
  /** Source provider label */
  sourceLabel: string;
  /** Epoch ms when location was resolved */
  updatedAt: number;
  /** Optional GPS accuracy in meters */
  accuracyMeters?: number;
}

export interface HijriDate {
  day: number;
  month: number;
  monthName: string;
  year: number;
}

export interface DaySchedule {
  tanggal: number; // 1..31
  tanggalLengkap: string; // YYYY-MM-DD
  hari: string; // Senin..Minggu
  pasaran: string; // Legi..Kliwon
  imsak: string; // HH:MM
  subuh: string;
  terbit: string;
  dhuha: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  hijri?: HijriDate;
}

export type PrayerSourceId = 'equran-kemenag' | 'myquran-kemenag' | 'aladhan';

export interface MonthlyScheduleResult {
  month: number; // 1..12
  year: number;
  source: PrayerSourceId;
  sourceLabel: string;
  methodLabel: string;
  locationLabel: string;
  fetchedAt: number;
  fromCache: boolean;
  days: DaySchedule[];
}

export type ThemeMode = 'light' | 'dark';
export type ScheduleViewMode = 'calendar' | 'cards' | 'table';

export interface UserSettings {
  theme: ThemeMode;
  /** Preferred monthly schedule view mode (null = auto responsive: cards on mobile, table on desktop) */
  scheduleView: ScheduleViewMode | null;
  /** Aladhan calculation method ID (default 20 = Kemenag RI) */
  aladhanMethod: number;
  /** Prefer GPS/Aladhan coordinate formula over regional Kemenag table */
  preferCoordinateFormula: boolean;
  /** Manual Hijri day adjustment (-2..+2) */
  hijriAdjustment: number;
  /** Shift Hijri date forward after Maghrib */
  maghribHijriShift: boolean;
}

export interface PrayerHighlightInfo {
  key: 'imsak' | 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';
  label: string;
  time: string;
  isTomorrow: boolean;
  remainingSeconds: number;
  progressPercent: number; // 0..100 elapsed since previous prayer
  previousLabel: string;
  previousTime: string;
}

export interface CalculationMethodOption {
  id: number;
  name: string;
  region: string;
}

export const CALCULATION_METHODS: CalculationMethodOption[] = [
  { id: 20, name: 'Kemenag RI', region: 'Indonesia (20° / 18°)' },
  { id: 11, name: 'MUIS', region: 'Singapura (20° / 18°)' },
  { id: 17, name: 'JAKIM', region: 'Malaysia (20° / 18°)' },
  { id: 3, name: 'Muslim World League', region: 'Global (18° / 17°)' },
  { id: 4, name: 'Umm Al-Qura', region: 'Makkah / Saudi Arabia' },
  { id: 5, name: 'Egyptian General Authority', region: 'Mesir / Afrika' },
  { id: 2, name: 'ISNA', region: 'Amerika Utara' },
  { id: 1, name: 'Univ. of Islamic Sciences', region: 'Karachi / Asia Selatan' },
];
