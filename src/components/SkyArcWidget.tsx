import { useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { DaySchedule } from '../types';
import { getMoonPhase } from '../utils/moon';
import { timeStringToSeconds } from '../utils/prayer';
import type { NightTimesInfo } from '../utils/sunnah';
import { MoonPhaseIcon } from './MoonPhaseIcon';

interface SkyArcWidgetProps {
  now: Date;
  nowSeconds: number;
  todaySchedule?: DaySchedule;
  tomorrowSchedule?: DaySchedule;
  solarInfo: NightTimesInfo | null;
  liveClockText: string;
  utcOffsetLabel: string;
}

type SkyMode = 'day' | 'night';

export function SkyArcWidget({
  now,
  nowSeconds,
  todaySchedule,
  tomorrowSchedule,
  solarInfo,
  liveClockText,
  utcOffsetLabel,
}: SkyArcWidgetProps) {
  const isActuallyDay = solarInfo?.isDaytime ?? true;
  const [userModeOverride, setUserModeOverride] = useState<SkyMode | null>(null);
  const [scrubValue, setScrubValue] = useState<number | null>(null);

  useEffect(() => {
    setUserModeOverride(null);
  }, [isActuallyDay]);

  const activeMode: SkyMode = userModeOverride ?? (isActuallyDay ? 'day' : 'night');
  const moon = useMemo(() => getMoonPhase(now), [now]);

  const nightProgress = useMemo(() => {
    if (!todaySchedule) return 0;
    const maghribSec = timeStringToSeconds(todaySchedule.maghrib);
    const todaySubuhSec = timeStringToSeconds(todaySchedule.subuh);
    const nextSubuhSec = timeStringToSeconds((tomorrowSchedule ?? todaySchedule).subuh) + 86400;
    if (nowSeconds >= maghribSec) {
      return Math.min(1, Math.max(0, (nowSeconds - maghribSec) / Math.max(60, nextSubuhSec - maghribSec)));
    }
    if (nowSeconds < todaySubuhSec) {
      const prevMaghribSec = maghribSec - 86400;
      return Math.min(1, Math.max(0, (nowSeconds - prevMaghribSec) / Math.max(60, todaySubuhSec - prevMaghribSec)));
    }
    return 0;
  }, [todaySchedule, tomorrowSchedule, nowSeconds]);

  const rawProgress = activeMode === 'day' ? (solarInfo?.sunProgress ?? 0.5) : nightProgress;
  const displayProgress = scrubValue ?? rawProgress;

  const getArcPoint = (t: number) => {
    const angle = Math.PI - Math.min(1, Math.max(0, t)) * Math.PI;
    return {
      x: 130 + 92 * Math.cos(angle),
      y: 84 - 64 * Math.sin(angle),
    };
  };

  const markerPt = getArcPoint(displayProgress);
  const tahajudPt = getArcPoint(2 / 3);

  const scrubTimeLabel = useMemo(() => {
    if (scrubValue === null || !todaySchedule) return null;
    const s =
      activeMode === 'day'
        ? timeStringToSeconds(todaySchedule.terbit)
        : timeStringToSeconds(todaySchedule.maghrib);
    const e =
      activeMode === 'day'
        ? timeStringToSeconds(todaySchedule.maghrib)
        : timeStringToSeconds((tomorrowSchedule ?? todaySchedule).subuh) + 86400;
    const sec = Math.round(s + scrubValue * (e - s));
    const h = Math.floor(sec / 3600) % 24;
    const m = Math.floor((sec % 3600) / 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }, [scrubValue, activeMode, todaySchedule, tomorrowSchedule]);

  return (
    <div className={`sidebar-section-box sky-widget${activeMode === 'night' ? ' is-night-mode' : ''}`}>
      {/* Clean single top bar: Siang/Malam toggle + live clock */}
      <div className="sky-top-row">
        <div className="sky-mode-pills" role="tablist" aria-label="Mode siang atau malam">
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
            <Sun size={12} />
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
            <Moon size={12} />
            <span>Malam</span>
          </button>
        </div>

        <span className="live-clock-pill tabular-nums" title={`Waktu lokal (${utcOffsetLabel})`}>
          {scrubTimeLabel ? `~ ${scrubTimeLabel}` : liveClockText}
        </span>
      </div>

      {/* Minimal Sky Canvas */}
      <div
        className={`sky-canvas-box${activeMode === 'night' ? ' is-night' : ' is-day'}`}
        title={
          activeMode === 'night'
            ? 'Rentang malam dari Maghrib menuju Subuh'
            : 'Perjalanan matahari dari Terbit ke Maghrib'
        }
      >
        <svg className="solar-arc-svg" viewBox="0 0 260 102" role="img" aria-label="Busur langit">
          {activeMode === 'night' && (
            <g fill="#F0CF79">
              <circle cx="42" cy="22" r="1.1" opacity="0.6" />
              <circle cx="80" cy="14" r="1.4" opacity="0.75" />
              <circle cx="172" cy="18" r="1.2" opacity="0.65" />
              <circle cx="216" cy="26" r="1.1" opacity="0.55" />
              <circle cx="204" cy="52" r="0.9" opacity="0.4" />
            </g>
          )}

          <line
            x1="24"
            y1="84"
            x2="236"
            y2="84"
            stroke={activeMode === 'night' ? 'rgba(166,190,178,0.28)' : 'var(--border-strong)'}
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          <path
            d="M 38 84 A 92 64 0 0 1 222 84"
            fill="none"
            stroke={activeMode === 'night' ? 'rgba(166,190,178,0.24)' : 'var(--border-strong)'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {displayProgress > 0.01 && (
            <path
              d={`M 38 84 A 92 64 0 0 1 ${markerPt.x.toFixed(1)} ${markerPt.y.toFixed(1)}`}
              fill="none"
              stroke={activeMode === 'night' ? '#E4BC5B' : 'var(--accent-gold)'}
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}

          {/* Subtle gold dot for Tahajud on night arc */}
          {activeMode === 'night' && (
            <circle
              cx={tahajudPt.x}
              cy={tahajudPt.y}
              r="3.2"
              fill="#113226"
              stroke="#F0CF79"
              strokeWidth="1.6"
            />
          )}

          {activeMode === 'day' ? (
            <g>
              <circle cx={markerPt.x} cy={markerPt.y} r="11" fill="var(--accent-gold)" opacity="0.22" />
              <circle
                cx={markerPt.x}
                cy={markerPt.y}
                r="6.5"
                fill="var(--accent-gold)"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          ) : (
            <g transform={`translate(${markerPt.x - 10}, ${markerPt.y - 10})`}>
              <MoonPhaseIcon phase={moon.phase} size={20} />
            </g>
          )}

          <text
            x="38"
            y="98"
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
              ? todaySchedule?.dzuhur ?? '--:--'
              : solarInfo?.islamicMidnight ?? '--:--'}
          </text>
          <text
            x="222"
            y="98"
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

        <div className="sky-scrubber-row">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(displayProgress * 100)}
            onChange={(e) => setScrubValue(Number(e.target.value) / 100)}
            className="sky-scrubber"
            aria-label={activeMode === 'day' ? 'Simulasi posisi matahari' : 'Simulasi waktu malam'}
          />
          {scrubValue !== null && (
            <button type="button" className="sky-reset-btn" onClick={() => setScrubValue(null)}>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Concise 3-stat strip (zero repetition) */}
      <div className="night-stats-grid">
        <div className="night-stat">
          <span className="night-stat-label">Siang</span>
          <strong className="night-stat-val tabular-nums">
            {solarInfo?.fastingDuration ?? '--'}
          </strong>
        </div>
        <div className="night-stat">
          <span className="night-stat-label">Tgh Malam</span>
          <strong className="night-stat-val tabular-nums">
            {solarInfo?.islamicMidnight ?? '--:--'}
          </strong>
        </div>
        <div className="night-stat is-highlight">
          <span className="night-stat-label">Tahajud</span>
          <strong className="night-stat-val tabular-nums">
            {solarInfo?.lastThirdStart ?? '--:--'}
          </strong>
        </div>
      </div>

      {/* Minimal Lunar Phase Card (Image + Name + %) */}
      <div className="moon-phase-card">
        <MoonPhaseIcon phase={moon.phase} size={40} />
        <div className="moon-phase-info">
          <div className="moon-phase-name">{moon.nameId}</div>
          <div className="moon-phase-meta tabular-nums">{moon.illuminationPct}% terang</div>
        </div>
      </div>
    </div>
  );
}
