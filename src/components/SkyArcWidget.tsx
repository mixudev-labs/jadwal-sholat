import { useEffect, useMemo, useState } from 'react';
import { Moon, MoonStar, Sun, Sunrise, Sunset } from 'lucide-react';
import type { DaySchedule, HijriDate } from '../types';
import { getMoonPhase } from '../utils/moon';
import { timeStringToSeconds } from '../utils/prayer';
import type { NightTimesInfo } from '../utils/sunnah';
import { MoonPhaseIcon } from './MoonPhaseIcon';

interface SkyArcWidgetProps {
  now: Date;
  nowSeconds: number;
  todaySchedule?: DaySchedule;
  tomorrowSchedule?: DaySchedule;
  hijri: HijriDate;
  solarInfo: NightTimesInfo | null;
  liveClockText: string;
  utcOffsetLabel: string;
}

type SkyMode = 'day' | 'night';

function formatRemain(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}j ${String(m).padStart(2, '0')}m`;
}

export function SkyArcWidget({
  now,
  nowSeconds,
  todaySchedule,
  tomorrowSchedule,
  hijri,
  solarInfo,
  liveClockText,
  utcOffsetLabel,
}: SkyArcWidgetProps) {
  const isActuallyDay = solarInfo?.isDaytime ?? true;
  const [userModeOverride, setUserModeOverride] = useState<SkyMode | null>(null);

  // Reset manual peek whenever natural day/night transitions
  useEffect(() => {
    setUserModeOverride(null);
  }, [isActuallyDay]);

  const activeMode: SkyMode = userModeOverride ?? (isActuallyDay ? 'day' : 'night');
  const moon = useMemo(() => getMoonPhase(now), [now]);

  // Calculate night-arc progress (Maghrib -> next Subuh)
  const nightCalc = useMemo(() => {
    if (!todaySchedule) return { progress: 0, status: 'Memuat...' };
    const maghribSec = timeStringToSeconds(todaySchedule.maghrib);
    const todaySubuhSec = timeStringToSeconds(todaySchedule.subuh);
    const nextSubuhSec = timeStringToSeconds((tomorrowSchedule ?? todaySchedule).subuh) + 86400;
    const totalNight = Math.max(60, nextSubuhSec - maghribSec);

    if (nowSeconds >= maghribSec) {
      const elapsed = nowSeconds - maghribSec;
      const remainMin = Math.ceil((nextSubuhSec - nowSeconds) / 60);
      return {
        progress: Math.min(1, Math.max(0, elapsed / totalNight)),
        status: `Subuh dalam ${formatRemain(remainMin)}`,
      };
    }
    if (nowSeconds < todaySubuhSec) {
      // Between midnight and today's Subuh
      const prevMaghribSec = maghribSec - 86400;
      const elapsed = nowSeconds - prevMaghribSec;
      const remainMin = Math.ceil((todaySubuhSec - nowSeconds) / 60);
      return {
        progress: Math.min(1, Math.max(0, elapsed / Math.max(60, todaySubuhSec - prevMaghribSec))),
        status: `Subuh dalam ${formatRemain(remainMin)}`,
      };
    }
    return {
      progress: 0,
      status: `Malam mulai pukul ${todaySchedule.maghrib}`,
    };
  }, [todaySchedule, tomorrowSchedule, nowSeconds]);

  // Interactive scrub slider to preview any point along the arc!
  const [scrubValue, setScrubValue] = useState<number | null>(null);

  const rawProgress = activeMode === 'day' ? (solarInfo?.sunProgress ?? 0.5) : nightCalc.progress;
  const displayProgress = scrubValue ?? rawProgress;

  // Point on semi-ellipse arc (cx=130, cy=88, rx=92, ry=68)
  const getArcPoint = (t: number) => {
    const angle = Math.PI - Math.min(1, Math.max(0, t)) * Math.PI;
    return {
      x: 130 + 92 * Math.cos(angle),
      y: 88 - 68 * Math.sin(angle),
    };
  };

  const markerPt = getArcPoint(displayProgress);
  const tahajudPt = getArcPoint(2 / 3); // 1/3 malam terakhir

  // Compute simulated clock label when user drags slider
  const scrubTimeLabel = useMemo(() => {
    if (scrubValue === null || !todaySchedule) return null;
    if (activeMode === 'day') {
      const s = timeStringToSeconds(todaySchedule.terbit);
      const e = timeStringToSeconds(todaySchedule.maghrib);
      const sec = Math.round(s + scrubValue * (e - s));
      const h = Math.floor(sec / 3600) % 24;
      const m = Math.floor((sec % 3600) / 60);
      return `Pratinjau ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    const s = timeStringToSeconds(todaySchedule.maghrib);
    const e = timeStringToSeconds((tomorrowSchedule ?? todaySchedule).subuh) + 86400;
    const sec = Math.round(s + scrubValue * (e - s));
    const h = Math.floor(sec / 3600) % 24;
    const m = Math.floor((sec % 3600) / 60);
    return `Pratinjau ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }, [scrubValue, activeMode, todaySchedule, tomorrowSchedule]);

  const headerKicker = activeMode === 'day' ? 'Perjalanan Matahari' : 'Rentang Malam Ibadah';
  const statusText =
    scrubTimeLabel ??
    (activeMode === 'day'
      ? isActuallyDay
        ? solarInfo?.solarStatusLabel ?? 'Siang hari'
        : `Terbit pukul ${todaySchedule?.terbit ?? '--:--'}`
      : nightCalc.status);

  return (
    <div className={`sidebar-section-box sky-widget${activeMode === 'night' ? ' is-night-mode' : ''}`}>
      {/* Header Row */}
      <div className="sky-widget-header">
        <div>
          <div className="mini-kicker" style={{ marginBottom: 1 }}>
            {headerKicker}
          </div>
          <div className="solar-status-text">{statusText}</div>
        </div>
        <span className="live-clock-pill tabular-nums" title={`Waktu lokal (${utcOffsetLabel})`}>
          {liveClockText}
        </span>
      </div>

      {/* Interactive Mode Switcher: Siang / Malam */}
      <div className="sky-mode-tabs" role="tablist" aria-label="Pilih tampilan busur siang atau malam">
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'day'}
          className={`sky-mode-btn${activeMode === 'day' ? ' is-active' : ''}`}
          onClick={() => {
            setUserModeOverride('day');
            setScrubValue(null);
          }}
        >
          <Sun size={13} />
          <span>Siang</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'night'}
          className={`sky-mode-btn${activeMode === 'night' ? ' is-active' : ''}`}
          onClick={() => {
            setUserModeOverride('night');
            setScrubValue(null);
          }}
        >
          <Moon size={13} />
          <span>Malam</span>
        </button>
      </div>

      {/* Sky Canvas SVG */}
      <div className={`sky-canvas-box${activeMode === 'night' ? ' is-night' : ' is-day'}`}>
        <svg
          className="solar-arc-svg"
          viewBox="0 0 260 112"
          role="img"
          aria-label={
            activeMode === 'day'
              ? 'Busur perjalanan matahari dari terbit ke maghrib'
              : 'Busur waktu malam dari maghrib menuju subuh'
          }
        >
          {/* Decorative stars in Night mode */}
          {activeMode === 'night' && (
            <g fill="#F0CF79">
              <circle cx="34" cy="24" r="1.2" opacity="0.65" />
              <circle cx="72" cy="18" r="1.5" opacity="0.8" />
              <circle cx="106" cy="36" r="1" opacity="0.5" />
              <circle cx="164" cy="22" r="1.3" opacity="0.7" />
              <circle cx="206" cy="30" r="1.1" opacity="0.6" />
              <circle cx="228" cy="18" r="1.5" opacity="0.75" />
              <circle cx="54" cy="48" r="0.9" opacity="0.45" />
              <circle cx="218" cy="56" r="1" opacity="0.45" />
            </g>
          )}

          {/* Horizon baseline */}
          <line
            x1="20"
            y1="88"
            x2="240"
            y2="88"
            stroke={activeMode === 'night' ? 'rgba(166,190,178,0.32)' : 'var(--border-strong)'}
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />

          {/* Full arc guide */}
          <path
            d="M 38 88 A 92 68 0 0 1 222 88"
            fill="none"
            stroke={activeMode === 'night' ? 'rgba(166,190,178,0.28)' : 'var(--border-strong)'}
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Elapsed progress arc */}
          {displayProgress > 0.01 && (
            <path
              d={`M 38 88 A 92 68 0 0 1 ${markerPt.x.toFixed(1)} ${markerPt.y.toFixed(1)}`}
              fill="none"
              stroke={activeMode === 'night' ? '#E4BC5B' : 'var(--accent-gold)'}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          )}

          {/* Tahajud 1/3 malam marker dot on Night arc */}
          {activeMode === 'night' && (
            <g>
              <circle
                cx={tahajudPt.x}
                cy={tahajudPt.y}
                r="4"
                fill="#113226"
                stroke="#F0CF79"
                strokeWidth="1.8"
              />
              <text
                x={tahajudPt.x + 6}
                y={tahajudPt.y - 9}
                textAnchor="middle"
                fill="#F0CF79"
                fontSize="8.5"
                fontWeight="700"
              >
                Tahajud
              </text>
            </g>
          )}

          {/* Animated Celestial Marker */}
          {activeMode === 'day' ? (
            <g>
              <circle cx={markerPt.x} cy={markerPt.y} r="13" fill="var(--accent-gold)" opacity="0.22" />
              <circle
                cx={markerPt.x}
                cy={markerPt.y}
                r="7.5"
                fill="var(--accent-gold)"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          ) : (
            <g transform={`translate(${markerPt.x - 11}, ${markerPt.y - 11})`}>
              <MoonPhaseIcon phase={moon.phase} size={22} />
            </g>
          )}

          {/* Labels */}
          <text
            x="38"
            y="104"
            textAnchor="middle"
            fill={activeMode === 'night' ? '#C7D8CE' : 'var(--text-muted)'}
            fontSize="9.5"
            fontWeight="700"
          >
            {activeMode === 'day'
              ? todaySchedule?.terbit ?? '--:--'
              : todaySchedule?.maghrib ?? '--:--'}
          </text>
          <text
            x="130"
            y="12"
            textAnchor="middle"
            fill={activeMode === 'night' ? '#A6BEB2' : 'var(--text-muted)'}
            fontSize="9"
            fontWeight="700"
          >
            {activeMode === 'day'
              ? `DZUHUR ${todaySchedule?.dzuhur ?? '--:--'}`
              : `TENGAH MALAM ${solarInfo?.islamicMidnight ?? '--:--'}`}
          </text>
          <text
            x="222"
            y="104"
            textAnchor="middle"
            fill={activeMode === 'night' ? '#C7D8CE' : 'var(--text-muted)'}
            fontSize="9.5"
            fontWeight="700"
          >
            {activeMode === 'day'
              ? todaySchedule?.maghrib ?? '--:--'
              : (tomorrowSchedule ?? todaySchedule)?.subuh ?? '--:--'}
          </text>
        </svg>

        {/* Interactive Timeline Scrubber */}
        <div className="sky-scrubber-row">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(displayProgress * 100)}
            onChange={(e) => setScrubValue(Number(e.target.value) / 100)}
            className="sky-scrubber"
            aria-label={
              activeMode === 'day'
                ? 'Geser untuk simulasi posisi matahari'
                : 'Geser untuk simulasi waktu malam'
            }
          />
          {scrubValue !== null && (
            <button
              type="button"
              className="sky-reset-btn"
              onClick={() => setScrubValue(null)}
            >
              Sekarang
            </button>
          )}
        </div>

        {activeMode === 'night' && (
          <div className="sky-honest-note">
            Lintasan waktu malam menuju Subuh (bukan jadwal terbit-terbenam bulan).
          </div>
        )}
      </div>

      {/* Sun Times Quick Pair */}
      <div className="sun-quick-pair">
        <span className="sun-quick-item">
          <Sunrise size={13} />
          <span>Terbit <b className="tabular-nums">{todaySchedule?.terbit ?? '--:--'}</b></span>
        </span>
        <span className="sun-quick-item">
          <Sunset size={13} />
          <span>Dhuha <b className="tabular-nums">{todaySchedule?.dhuha ?? '--:--'}</b></span>
        </span>
      </div>

      {/* 3 Computed Durations / Night Worship Times */}
      <div className="night-stats-grid">
        <div className="night-stat">
          <span className="night-stat-label">Durasi Siang</span>
          <strong className="night-stat-val tabular-nums">
            {solarInfo?.fastingDuration ?? '--'}
          </strong>
        </div>
        <div className="night-stat">
          <span className="night-stat-label">Tengah Malam</span>
          <strong className="night-stat-val tabular-nums">
            {solarInfo?.islamicMidnight ?? '--:--'}
          </strong>
        </div>
        <div className="night-stat is-highlight">
          <span className="night-stat-label">
            <MoonStar size={11} style={{ verticalAlign: 'middle', marginRight: 2 }} />
            Tahajud
          </span>
          <strong className="night-stat-val tabular-nums">
            {solarInfo?.lastThirdStart ?? '--:--'}
          </strong>
        </div>
      </div>

      {/* Accurate Lunar Phase Card */}
      <div className="moon-phase-card">
        <div className="moon-phase-visual">
          <MoonPhaseIcon phase={moon.phase} size={48} />
        </div>
        <div className="moon-phase-info">
          <div className="moon-phase-kicker">Fase Bulan Hari Ini</div>
          <div className="moon-phase-name">{moon.nameId}</div>
          <div className="moon-phase-meta tabular-nums">
            {moon.illuminationPct}% terang · {hijri.day} {hijri.monthName}
          </div>
          <div className="moon-phase-sub">
            {moon.id === 'full'
              ? 'Bertepatan malam purnama penuh'
              : moon.id === 'new'
              ? 'Fase ijtima menjelang hilal baru'
              : moon.phase < 0.5
              ? `Purnama dalam ±${moon.daysToFull} hari`
              : `Bulan baru dalam ±${moon.daysToNew} hari`}
          </div>
        </div>
      </div>
    </div>
  );
}
