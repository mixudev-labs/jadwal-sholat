import { ChevronDown, MapPin } from 'lucide-react';
import type {
  DaySchedule,
  HijriDate,
  LocationData,
  PrayerHighlightInfo,
} from '../types';
import { BULAN_INDO } from '../utils/calendar';
import { MAIN_PRAYER_SLOTS, splitSecondsToHMS, timeStringToSeconds } from '../utils/prayer';

interface HeroHeaderProps {
  year: number;
  month: number;
  day: number;
  hijri: HijriDate;
  pasaran: string;
  location: LocationData;
  todaySchedule?: DaySchedule;
  nextPrayer: PrayerHighlightInfo | null;
  nowSeconds: number;
  isLoadingLocation: boolean;
  isLoadingSchedule: boolean;
  isOffline: boolean;
  onOpenLocationModal: () => void;
}

export function HeroHeader({
  year,
  month,
  day,
  hijri,
  pasaran,
  location,
  todaySchedule,
  nextPrayer,
  nowSeconds,
  isLoadingLocation,
  isLoadingSchedule,
  isOffline,
  onOpenLocationModal,
}: HeroHeaderProps) {
  const monthUpper = BULAN_INDO[month - 1]?.toUpperCase() ?? '';
  const countdown = nextPrayer ? splitSecondsToHMS(nextPrayer.remainingSeconds) : null;

  let statusText = 'Lokasi manual';
  let statusDotClass = '';
  if (isLoadingLocation) {
    statusText = 'Mendeteksi lokasi...';
    statusDotClass = 'is-loading';
  } else if (isOffline) {
    statusText = 'Mode offline · Cache lokal';
    statusDotClass = 'is-offline';
  } else if (location.mode === 'gps') {
    statusText = location.accuracyMeters
      ? `GPS akurat (±${location.accuracyMeters} m)`
      : 'Lokasi GPS akurat';
  } else if (location.mode === 'ip') {
    statusText = 'Lokasi otomatis (IP)';
    statusDotClass = 'is-ip';
  } else {
    statusText = `Lokasi pilihan · ${location.tzAbbr}`;
  }

  return (
    <header className="hero-wrapper">
      <div className="hero-band">
        <div className="hero-inner">
          <div className="hero-meta-strip">
            <span className="status-pill" title={location.sourceLabel}>
              <span className={`status-pill-dot ${statusDotClass}`} />
              <span>{statusText}</span>
            </span>
          </div>

          <h1 className="hero-date-title tabular-nums">
            {day} {monthUpper} {year}
          </h1>

          <div className="hero-subtitle-row">
            <span>
              {hijri.day} {hijri.monthName} {hijri.year} H
            </span>
            <span aria-hidden="true">–</span>
            <span className="hero-pasaran-badge">
              <span className="hero-pasaran-dot" />
              {pasaran.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Folder Tab + 6-Column Prayer Bar + Countdown Box */}
      <div className="prayer-overlap-container">
        <div className="location-tab-strip" role="group" aria-label="Lokasi jadwal shalat">
          <div className="location-tab-name" title={location.displayName}>
            <MapPin size={14} strokeWidth={2.4} />
            <span>{location.shortName}</span>
          </div>
          <button
            type="button"
            className="location-tab-btn"
            onClick={onOpenLocationModal}
            aria-label="Ubah lokasi dan pengaturan"
          >
            <span>UBAH</span>
            <ChevronDown size={14} strokeWidth={2.6} />
          </button>
        </div>

        <section className="prayer-bar-card" aria-label="Jadwal shalat hari ini">
          {MAIN_PRAYER_SLOTS.map((slot) => {
            const rawTime = todaySchedule?.[slot.key] ?? '--:--';
            const slotSec = todaySchedule ? timeStringToSeconds(rawTime) : -1;
            const isNext = nextPrayer && !nextPrayer.isTomorrow && nextPrayer.key === slot.key;
            const isPassed =
              todaySchedule &&
              !isNext &&
              ((nextPrayer?.isTomorrow ?? false) || (slotSec >= 0 && slotSec <= nowSeconds));

            return (
              <div
                key={slot.key}
                className={`prayer-slot${isNext ? ' is-next' : ''}${isPassed ? ' is-passed' : ''}`}
              >
                <div className="prayer-slot-label">
                  {isNext && <span className="prayer-next-dot" aria-hidden="true" />}
                  <span>{slot.label}</span>
                </div>
                <div className="prayer-slot-time tabular-nums">
                  {isLoadingSchedule && !todaySchedule ? (
                    <span className="skeleton-line" style={{ display: 'inline-block', width: 68, height: 24 }} />
                  ) : (
                    rawTime
                  )}
                </div>
                <div className="prayer-slot-sub">
                  {isNext ? 'Berikutnya' : isPassed ? 'Lewat' : ''}
                </div>
              </div>
            );
          })}
        </section>

        {/* Attached Countdown Banner */}
        <div className="countdown-box-wrap">
          <div className="countdown-box" aria-live="polite" aria-label="Hitung mundur waktu salat berikutnya">
            <div className="countdown-label-block">
              <span className="countdown-kicker">
                {nextPrayer?.isTomorrow ? 'Besok' : 'Menuju'}
              </span>
              <span className="countdown-prayer-name">
                {nextPrayer?.label ?? 'SALAT'}
              </span>
            </div>

            <div className="countdown-divider" aria-hidden="true" />

            <div className="countdown-digits">
              <div className="countdown-unit">
                <span className="countdown-num">{countdown?.hours ?? '--'}</span>
                <span className="countdown-unit-label">JAM</span>
              </div>
              <span className="countdown-colon" aria-hidden="true">:</span>
              <div className="countdown-unit">
                <span className="countdown-num">{countdown?.minutes ?? '--'}</span>
                <span className="countdown-unit-label">MENIT</span>
              </div>
              <span className="countdown-colon" aria-hidden="true">:</span>
              <div className="countdown-unit">
                <span className="countdown-num">{countdown?.seconds ?? '--'}</span>
                <span className="countdown-unit-label">DETIK</span>
              </div>
            </div>

            <div className="countdown-progress-track" aria-hidden="true">
              <div
                className="countdown-progress-fill"
                style={{ width: `${nextPrayer?.progressPercent ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
