import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  Moon,
  Printer,
  Sparkles,
  Sun,
  Table2,
} from 'lucide-react';
import type {
  DaySchedule,
  MonthlyScheduleResult,
  PrayerHighlightInfo,
  ScheduleViewMode,
  ThemeMode,
} from '../types';
import { BULAN_INDO, getHijriMonthSpan, shiftHijriDate } from '../utils/calendar';
import { getSunnahForDate, hasFastingSunnah } from '../utils/sunnah';
import { ExportMenu } from './ExportMenu';

interface MonthlyTableProps {
  viewYear: number;
  viewMonth: number;
  todayIso: string;
  todayYear: number;
  todayMonth: number;
  todayDay: number;
  schedule: MonthlyScheduleResult | null;
  hijriAdjustment: number;
  nextPrayer: PrayerHighlightInfo | null;
  theme: ThemeMode;
  preferredView: ScheduleViewMode | null;
  cityName: string;
  tzAbbr: string;
  isLoading: boolean;
  error: string | null;
  onChangeMonth: (year: number, month: number) => void;
  onToggleTheme: () => void;
  onChangeView: (view: ScheduleViewMode) => void;
  onJumpToday: () => void;
}

const YEAR_OPTIONS = Array.from({ length: 11 }, (_, i) => 2022 + i);
const WEEKDAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const DETAIL_SLOTS: Array<{ key: keyof Pick<DaySchedule, 'imsak' | 'subuh' | 'terbit' | 'dhuha' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya'>; label: string }> = [
  { key: 'imsak', label: 'Imsak' },
  { key: 'subuh', label: 'Subuh' },
  { key: 'terbit', label: 'Terbit' },
  { key: 'dhuha', label: 'Dhuha' },
  { key: 'dzuhur', label: 'Dzuhur' },
  { key: 'ashar', label: 'Ashar' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isya', label: 'Isya' },
];

export function MonthlyTable({
  viewYear,
  viewMonth,
  todayIso,
  todayYear,
  todayMonth,
  todayDay,
  schedule,
  hijriAdjustment,
  nextPrayer,
  theme,
  preferredView,
  cityName,
  tzAbbr,
  isLoading,
  error,
  onChangeMonth,
  onToggleTheme,
  onChangeView,
  onJumpToday,
}: MonthlyTableProps) {
  const isCurrentMonth = viewYear === todayYear && viewMonth === todayMonth;

  // Responsive automatic default: Cards on mobile (<= 720px), Table on desktop
  const [isMobile, setIsMobile] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth <= 720 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const activeView: ScheduleViewMode = preferredView ?? (isMobile ? 'cards' : 'table');

  const adjustedDays = useMemo(
    () =>
      (schedule?.days ?? []).map((d) => ({
        ...d,
        hijri: shiftHijriDate(d.hijri, viewYear, viewMonth, d.tanggal, hijriAdjustment),
      })),
    [schedule, viewYear, viewMonth, hijriAdjustment]
  );

  // Active selected day for Calendar & Card views
  const [selectedDayNum, setSelectedDayNum] = useState<number>(
    isCurrentMonth ? todayDay : 1
  );

  useEffect(() => {
    setSelectedDayNum(isCurrentMonth ? todayDay : 1);
  }, [viewYear, viewMonth, isCurrentMonth, todayDay]);

  const cardsWrapRef = useRef<HTMLDivElement>(null);

  // Scroll today's card gently to the top/center inside the list when switching to Kartu view
  useEffect(() => {
    if (activeView !== 'cards' || !isCurrentMonth) return;
    const container = cardsWrapRef.current;
    if (!container) return;
    const todayCard = container.querySelector<HTMLElement>('.day-card.is-today');
    if (todayCard) {
      const targetTop = Math.max(0, todayCard.offsetTop - container.offsetTop - 12);
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  }, [activeView, isCurrentMonth, adjustedDays.length]);

  const selectedDay =
    adjustedDays.find((d) => d.tanggal === selectedDayNum) ?? adjustedDays[0];

  const hijriSpan = getHijriMonthSpan(adjustedDays);

  // Calculate blank leading cells for 7-col Sunday-first monthly calendar grid
  const firstWeekdayIndex = useMemo(
    () => new Date(viewYear, viewMonth - 1, 1).getDay(), // 0=Sun..6=Sat
    [viewYear, viewMonth]
  );

  const handlePrev = () => {
    if (viewMonth === 1) onChangeMonth(viewYear - 1, 12);
    else onChangeMonth(viewYear, viewMonth - 1);
  };

  const handleNext = () => {
    if (viewMonth === 12) onChangeMonth(viewYear + 1, 1);
    else onChangeMonth(viewYear, viewMonth + 1);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <section className="table-card" aria-label="Jadwal shalat bulanan">
      {/* Month Navigation Header */}
      <div className="table-header-row">
        <button
          type="button"
          className="nav-circle-btn"
          onClick={handlePrev}
          aria-label="Bulan sebelumnya"
          title="Bulan sebelumnya"
        >
          <ChevronLeft size={19} strokeWidth={2.5} />
        </button>

        <div className="table-month-heading">
          <h2 className="table-month-title">
            {BULAN_INDO[viewMonth - 1]} {viewYear}
          </h2>
          <p className="table-month-hijri">
            {hijriSpan || 'Memuat kalender Hijriah...'}
          </p>
        </div>

        <button
          type="button"
          className="nav-circle-btn"
          onClick={handleNext}
          aria-label="Bulan berikutnya"
          title="Bulan berikutnya"
        >
          <ChevronRight size={19} strokeWidth={2.5} />
        </button>
      </div>

      {/* Action Toolbar */}
      <div className="table-toolbar">
        <div className="toolbar-actions">
          <button
            type="button"
            className="icon-action-btn"
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Aktifkan mode malam' : 'Aktifkan mode siang'}
            aria-label={theme === 'light' ? 'Aktifkan mode malam' : 'Aktifkan mode siang'}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            type="button"
            className="icon-action-btn is-secondary-filled"
            onClick={handlePrint}
            title="Cetak jadwal (A4)"
            aria-label="Cetak jadwal bulanan"
          >
            <Printer size={16} />
          </button>

          <ExportMenu
            schedule={schedule}
            cityName={cityName}
            tzAbbr={tzAbbr}
            onPrint={handlePrint}
          />

          {!isCurrentMonth && (
            <button
              type="button"
              className="icon-action-btn is-today-jump"
              onClick={onJumpToday}
              title="Kembali ke bulan hari ini"
            >
              <CalendarCheck2 size={15} />
              <span>Hari Ini</span>
            </button>
          )}
        </div>

        <div className="toolbar-right-group">
          {/* Segmented View Switcher: Kalender / Kartu / Tabel */}
          <div className="view-switcher" role="tablist" aria-label="Tampilan jadwal">
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'calendar'}
              className={`view-switch-btn${activeView === 'calendar' ? ' is-active' : ''}`}
              onClick={() => onChangeView('calendar')}
              title="Tampilan kalender interaktif"
            >
              <CalendarDays size={14} />
              <span>Kalender</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'cards'}
              className={`view-switch-btn${activeView === 'cards' ? ' is-active' : ''}`}
              onClick={() => onChangeView('cards')}
              title="Tampilan daftar kartu (nyaman di HP)"
            >
              <LayoutList size={14} />
              <span>Kartu</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'table'}
              className={`view-switch-btn${activeView === 'table' ? ' is-active' : ''}`}
              onClick={() => onChangeView('table')}
              title="Tampilan tabel lengkap"
            >
              <Table2 size={14} />
              <span>Tabel</span>
            </button>
          </div>

          <div className="toolbar-selects">
            <select
              className="styled-select"
              value={viewMonth}
              onChange={(e) => onChangeMonth(viewYear, Number(e.target.value))}
              aria-label="Pilih bulan"
            >
              {BULAN_INDO.map((nama, idx) => (
                <option key={nama} value={idx + 1}>
                  {nama}
                </option>
              ))}
            </select>

            <select
              className="styled-select"
              value={viewYear}
              onChange={(e) => onChangeMonth(Number(e.target.value), viewMonth)}
              aria-label="Pilih tahun"
            >
              {YEAR_OPTIONS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="inline-alert" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>{error}</div>
        </div>
      )}

      {/* ---------- VIEW 1: INTERACTIVE CALENDAR GRID ---------- */}
      {activeView === 'calendar' && (
        <div className="screen-only calendar-view-wrap">
          {isLoading && adjustedDays.length === 0 ? (
            <div className="skeleton-line" style={{ height: 280, borderRadius: 14 }} />
          ) : (
            <>
              <div className="cal-weekdays" aria-hidden="true">
                {WEEKDAY_HEADERS.map((wd) => (
                  <div
                    key={wd}
                    className={`cal-weekday${wd === 'Jum' ? ' is-friday' : ''}`}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="cal-grid" role="grid" aria-label="Kalender bulanan">
                {Array.from({ length: firstWeekdayIndex }, (_, i) => (
                  <div key={`blank-${i}`} className="cal-cell is-empty" aria-hidden="true" />
                ))}

                {adjustedDays.map((d) => {
                  const isToday = d.tanggalLengkap === todayIso;
                  const isSelected = d.tanggal === selectedDayNum;
                  const isFriday = d.hari === 'Jumat';
                  const hasFast = hasFastingSunnah(d.hari, d.hijri);

                  return (
                    <button
                      key={d.tanggalLengkap}
                      type="button"
                      className={`cal-cell${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}${isFriday ? ' is-friday' : ''}`}
                      onClick={() => setSelectedDayNum(d.tanggal)}
                      aria-pressed={isSelected}
                      aria-label={`${d.hari}, ${d.tanggal} ${BULAN_INDO[viewMonth - 1]} ${viewYear}`}
                    >
                      <div className="cal-cell-top">
                        <span className="cal-cell-num tabular-nums">{d.tanggal}</span>
                        <span className="cal-cell-dots">
                          {hasFast && <span className="cal-dot is-fast" title="Puasa Sunnah / Ramadan" />}
                          {isToday && <span className="cal-dot is-today" title="Hari ini" />}
                        </span>
                      </div>
                      <span className="cal-cell-hijri">
                        {d.hijri ? `${d.hijri.day} ${d.hijri.monthName.split(' ')[0].slice(0, 3)}` : ''}
                      </span>
                      <span className="cal-cell-peek tabular-nums">
                        {d.subuh} · {d.maghrib}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Detail Panel */}
              {selectedDay && (() => {
                const sunnahList = getSunnahForDate(selectedDay.hari, selectedDay.hijri);
                const isSelectedToday = selectedDay.tanggalLengkap === todayIso;
                const nextKey =
                  isSelectedToday && nextPrayer && !nextPrayer.isTomorrow ? nextPrayer.key : null;

                return (
                  <div className="cal-detail-panel">
                    <div className="cal-detail-header">
                      <div>
                        <div className="cal-detail-title">
                          {selectedDay.hari}, {selectedDay.tanggal} {BULAN_INDO[viewMonth - 1]}{' '}
                          {viewYear}
                          {isSelectedToday && <span className="inline-badge">Hari Ini</span>}
                        </div>
                        <div className="cal-detail-sub">
                          {selectedDay.hijri
                            ? `${selectedDay.hijri.day} ${selectedDay.hijri.monthName} ${selectedDay.hijri.year} H`
                            : ''}{' '}
                          · Pasaran {selectedDay.pasaran}
                        </div>
                      </div>
                      <div className="cal-detail-tz">{tzAbbr}</div>
                    </div>

                    <div className="detail-times-grid">
                      {DETAIL_SLOTS.map((slot) => {
                        const active = nextKey === slot.key;
                        return (
                          <div
                            key={slot.key}
                            className={`detail-time-chip${active ? ' is-next' : ''}`}
                          >
                            <span className="detail-time-label">{slot.label}</span>
                            <span className="detail-time-val tabular-nums">
                              {selectedDay[slot.key]}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {sunnahList.length > 0 && (
                      <div className="cal-detail-sunnah">
                        <Sparkles size={14} />
                        <span>
                          {sunnahList.map((s) => s.title).join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}

      {/* ---------- VIEW 2: MODERN ACCORDION CARD LIST (BEST FOR MOBILE) ---------- */}
      {activeView === 'cards' && (
        <div className="screen-only cards-list-wrap" ref={cardsWrapRef}>
          {isLoading && adjustedDays.length === 0 ? (
            Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton-line" style={{ height: 68, borderRadius: 14 }} />
            ))
          ) : (
            adjustedDays.map((row) => {
              const isToday = row.tanggalLengkap === todayIso;
              const isFriday = row.hari === 'Jumat';
              const isExpanded = row.tanggal === selectedDayNum;
              const sunnahList = getSunnahForDate(row.hari, row.hijri);
              const hasFast = sunnahList.some((s) => s.isFasting);
              const nextKey = isToday && nextPrayer && !nextPrayer.isTomorrow ? nextPrayer.key : null;

              return (
                <article
                  key={row.tanggalLengkap}
                  className={`day-card${isToday ? ' is-today' : ''}${isFriday ? ' is-friday' : ''}${isExpanded ? ' is-expanded' : ''}`}
                >
                  <button
                    type="button"
                    className="day-card-summary"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setSelectedDayNum((prev) => (prev === row.tanggal ? -1 : row.tanggal))
                    }
                  >
                    <div className="day-card-left">
                      <div className="day-card-badge tabular-nums">
                        <span className="day-card-dd">{String(row.tanggal).padStart(2, '0')}</span>
                        <span className="day-card-wd">{row.hari.slice(0, 3)}</span>
                      </div>

                      <div className="day-card-meta">
                        <div className="day-card-title">
                          <span>
                            {row.hijri
                              ? `${row.hijri.day} ${row.hijri.monthName.split(' ')[0]}`
                              : row.hari}
                          </span>
                          <span className="day-card-pasaran">· {row.pasaran}</span>
                          {isToday && <span className="inline-badge">Hari Ini</span>}
                          {!isToday && hasFast && (
                            <span className="inline-badge is-gold">Puasa</span>
                          )}
                        </div>
                        <div className="day-card-preview tabular-nums">
                          <span>Subuh <b>{row.subuh}</b></span>
                          <span>Maghrib <b>{row.maghrib}</b></span>
                          <span>Isya <b>{row.isya}</b></span>
                        </div>
                      </div>
                    </div>

                    <ChevronDown
                      size={18}
                      className={`day-card-chevron${isExpanded ? ' is-open' : ''}`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="day-card-body">
                      <div className="detail-times-grid">
                        {DETAIL_SLOTS.map((slot) => {
                          const active = nextKey === slot.key;
                          return (
                            <div
                              key={slot.key}
                              className={`detail-time-chip${active ? ' is-next' : ''}`}
                            >
                              <span className="detail-time-label">{slot.label}</span>
                              <span className="detail-time-val tabular-nums">{row[slot.key]}</span>
                            </div>
                          );
                        })}
                      </div>

                      {sunnahList.length > 0 && (
                        <div className="cal-detail-sunnah">
                          <Sparkles size={14} />
                          <span>{sunnahList.map((s) => s.title).join(' · ')}</span>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ---------- VIEW 3: FULL TABLE (ALWAYS VISIBLE IN PRINT) ---------- */}
      <div className={activeView === 'table' ? 'table-scroll' : 'table-scroll print-only-table'}>
        <table className="schedule-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Imsak</th>
              <th>Subuh</th>
              <th>Terbit</th>
              <th>Dhuha</th>
              <th>Dzuhur</th>
              <th>Ashar</th>
              <th>Maghrib</th>
              <th>Isya</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && adjustedDays.length === 0 ? (
              Array.from({ length: 10 }, (_, idx) => (
                <tr key={idx}>
                  {Array.from({ length: 9 }, (__, cIdx) => (
                    <td key={cIdx}>
                      <div className="skeleton-line" style={{ width: cIdx === 0 ? 52 : 44, margin: '0 auto' }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              adjustedDays.map((row) => {
                const isToday = row.tanggalLengkap === todayIso;
                const isFriday = row.hari === 'Jumat';
                const rowClass = `${isToday ? 'is-today' : isFriday ? 'is-friday' : ''}`;
                const nextKey = isToday && nextPrayer && !nextPrayer.isTomorrow ? nextPrayer.key : null;

                return (
                  <tr key={row.tanggalLengkap} className={rowClass}>
                    <td className="date-cell">
                      <div className="date-cell-day tabular-nums">
                        {isToday && <span className="today-dot" aria-hidden="true" />}
                        <span>{String(row.tanggal).padStart(2, '0')}</span>
                      </div>
                      <div className="date-cell-hijri">
                        {row.hijri
                          ? `${row.hijri.day} ${row.hijri.monthName.split(' ')[0]}`
                          : row.hari.slice(0, 3)}
                      </div>
                    </td>
                    <td className={nextKey === 'imsak' ? 'is-next-cell' : ''}>{row.imsak}</td>
                    <td className={nextKey === 'subuh' ? 'is-next-cell' : ''}>{row.subuh}</td>
                    <td>{row.terbit}</td>
                    <td>{row.dhuha}</td>
                    <td className={nextKey === 'dzuhur' ? 'is-next-cell' : ''}>{row.dzuhur}</td>
                    <td className={nextKey === 'ashar' ? 'is-next-cell' : ''}>{row.ashar}</td>
                    <td className={nextKey === 'maghrib' ? 'is-next-cell' : ''}>{row.maghrib}</td>
                    <td className={nextKey === 'isya' ? 'is-next-cell' : ''}>{row.isya}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Subtle Footer Legend & Source Info */}
      <div className="table-footer">
        <div className="table-legend">
          <span className="legend-item">
            <span className="legend-swatch is-today" />
            <span>Hari ini</span>
          </span>
          <span className="legend-item">
            <span className="legend-swatch is-friday" />
            <span>Jumat</span>
          </span>
          {activeView === 'calendar' && (
            <span className="legend-item">
              <span className="cal-dot is-fast" />
              <span>Puasa Sunnah</span>
            </span>
          )}
        </div>

        <span>
          {schedule
            ? `${schedule.sourceLabel} · Zona ${tzAbbr}${schedule.fromCache ? ' (cache lokal)' : ''}`
            : 'Standar Bimas Islam Kemenag RI'}
        </span>
      </div>
    </section>
  );
}
