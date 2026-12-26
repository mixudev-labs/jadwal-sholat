import { useMemo } from 'react';
import { Inbox, Moon, RefreshCw, Sparkles } from 'lucide-react';
import type { DaySchedule, HijriDate, LocationData, MonthlyScheduleResult } from '../types';
import { getMoonPhase } from '../utils/moon';
import { calculateSolarAndNightInfo, getSunnahForDate } from '../utils/sunnah';
import { MoonPhaseIcon } from './MoonPhaseIcon';
import { SkyArcWidget } from './SkyArcWidget';

interface SidebarPanelProps {
  now: Date;
  location: LocationData;
  zonedTime: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
  };
  nowSeconds: number;
  todaySchedule?: DaySchedule;
  tomorrowSchedule?: DaySchedule;
  hijri: HijriDate;
  wetonHari: string;
  schedule: MonthlyScheduleResult | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function SidebarPanel({
  now,
  location,
  zonedTime,
  nowSeconds,
  todaySchedule,
  tomorrowSchedule,
  hijri,
  wetonHari,
  schedule,
  isRefreshing,
  onRefresh,
}: SidebarPanelProps) {
  const solarInfo = useMemo(
    () => calculateSolarAndNightInfo(todaySchedule, tomorrowSchedule, nowSeconds),
    [todaySchedule, tomorrowSchedule, nowSeconds]
  );
  const moon = useMemo(() => getMoonPhase(now), [now]);
  const todaySunnah = useMemo(
    () => getSunnahForDate(wetonHari, hijri),
    [wetonHari, hijri]
  );

  const liveClockText = `${String(zonedTime.hour).padStart(2, '0')}:${String(
    zonedTime.minute
  ).padStart(2, '0')}:${String(zonedTime.second).padStart(2, '0')} ${location.tzAbbr}`;

  return (
    <aside
      className="sidebar-card"
      aria-label="Fase bulan dan catatan ibadah hari ini"
    >
      <SkyArcWidget
        now={now}
        nowSeconds={nowSeconds}
        todaySchedule={todaySchedule}
        tomorrowSchedule={tomorrowSchedule}
        solarInfo={solarInfo}
        liveClockText={liveClockText}
        utcOffsetLabel={location.utcOffsetLabel}
      />

      <section className="moon-feature-card" aria-labelledby="moon-feature-title">
        <div className="moon-feature-header">
          <div>
            <span className="moon-feature-kicker">Langit hari ini</span>
            <h2 id="moon-feature-title">Fase bulan</h2>
          </div>
          <Moon size={18} aria-hidden="true" />
        </div>

        <div className="moon-feature-visual" aria-label={`${moon.nameId}, ${moon.illuminationPct}% terang`}>
          <MoonPhaseIcon phase={moon.phase} size={190} />
        </div>

        <div className="moon-feature-summary">
          <div>
            <strong>{moon.nameId}</strong>
            <span>{moon.subtitleId}</span>
          </div>
          <div className="moon-feature-percent tabular-nums">
            <b>{moon.illuminationPct}%</b>
            <span>terang</span>
          </div>
        </div>
      </section>

      <section className="daily-note-card" aria-label="Panduan singkat">
        {todaySunnah.length > 0 ? (
          <div className="daily-note-list" aria-label="Daftar amalan hari ini">
            {todaySunnah.map((item) => (
              <article key={item.id} className={`daily-note-item is-${item.kind}`}>
                <div className="daily-note-item-title">
                  <Sparkles size={14} aria-hidden="true" />
                  <strong>{item.title}</strong>
                </div>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
        ) : (
          <div className="daily-note-empty" aria-hidden="true">
            <Inbox size={24} />
          </div>
        )}
      </section>

      <div className="sidebar-footnote">
        <span title={schedule?.methodLabel ?? ''}>
          {schedule ? schedule.sourceLabel : 'Sumber: Kemenag RI / Aladhan'}
        </span>
        <button
          type="button"
          className="link-btn"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Perbarui data jadwal dari server"
        >
          <RefreshCw size={12} className={isRefreshing ? 'spin' : ''} />
          <span>Perbarui</span>
        </button>
      </div>
    </aside>
  );
}
