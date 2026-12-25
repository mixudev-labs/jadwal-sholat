import { useCallback, useEffect, useMemo, useState } from 'react';
import { HeroHeader } from './components/HeroHeader';
import { MonthlyTable } from './components/MonthlyTable';
import { SidebarPanel } from './components/SidebarPanel';
import { LocationModal } from './components/LocationModal';
import { detectLocationByIP } from './services/location';
import { fetchMonthlySchedule } from './services/prayerApi';
import {
  DEFAULT_LOCATION,
  readSavedLocation,
  readSettings,
  saveLocation,
  saveSettings,
} from './services/storage';
import type { LocationData, MonthlyScheduleResult, UserSettings } from './types';
import {
  getFallbackHijriDate,
  getWetonJawa,
  getZonedDateParts,
  shiftHijriDate,
} from './utils/calendar';
import { getNextPrayerInfo, timeStringToSeconds } from './utils/prayer';

export default function App() {
  const [settings, setSettings] = useState<UserSettings>(() => readSettings());
  const [location, setLocation] = useState<LocationData>(() => readSavedLocation() ?? DEFAULT_LOCATION);
  const [isFirstVisit] = useState<boolean>(() => readSavedLocation() === null);

  const [now, setNow] = useState<Date>(() => new Date());
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Selected month/year for the monthly schedule table
  const initialZoned = useMemo(() => getZonedDateParts(new Date(), location.timezone), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [viewYear, setViewYear] = useState<number>(initialZoned.year);
  const [viewMonth, setViewMonth] = useState<number>(initialZoned.month);

  // Schedules
  const [todayMonthResult, setTodayMonthResult] = useState<MonthlyScheduleResult | null>(null);
  const [nextMonthResult, setNextMonthResult] = useState<MonthlyScheduleResult | null>(null);
  const [viewMonthResult, setViewMonthResult] = useState<MonthlyScheduleResult | null>(null);

  const [isLoadingLocation, setIsLoadingLocation] = useState<boolean>(false);
  const [isLoadingToday, setIsLoadingToday] = useState<boolean>(false);
  const [isLoadingView, setIsLoadingView] = useState<boolean>(false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [forceNextFetch, setForceNextFetch] = useState<boolean>(false);

  // Apply theme to root & meta theme-color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#0C1511' : '#146C43');
    }
    saveSettings(settings);
  }, [settings]);

  // Real-time 1-second clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Online / offline network listener
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // First-visit automatic IP location detection (silent, non-blocking, no permission popup)
  useEffect(() => {
    if (!isFirstVisit) return;
    let cancelled = false;
    setIsLoadingLocation(true);
    detectLocationByIP()
      .then((detected) => {
        if (cancelled) return;
        setLocation(detected);
        saveLocation(detected);
      })
      .catch(() => {
        // Keep default Surakarta silently if IP lookup fails
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLocation(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isFirstVisit]);

  // Zoned live date & time for the selected location
  const zoned = useMemo(
    () => getZonedDateParts(now, location.timezone),
    [now, location.timezone]
  );
  const nowSeconds = zoned.hour * 3600 + zoned.minute * 60 + zoned.second;

  // Fetch current real month schedule for Hero bar & countdown
  useEffect(() => {
    let cancelled = false;
    setIsLoadingToday(true);
    fetchMonthlySchedule(location, zoned.year, zoned.month, settings, forceNextFetch)
      .then((res) => {
        if (cancelled) return;
        setTodayMonthResult(res);
      })
      .catch(() => {
        // Handled cleanly in view error if same month
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingToday(false);
          if (forceNextFetch) setForceNextFetch(false);
        }
      });

    // Pre-fetch next month on the last day of the month so tomorrow's Imsak is exact
    const daysInMonth = new Date(zoned.year, zoned.month, 0).getDate();
    if (zoned.day === daysInMonth) {
      const nextY = zoned.month === 12 ? zoned.year + 1 : zoned.year;
      const nextM = zoned.month === 12 ? 1 : zoned.month + 1;
      fetchMonthlySchedule(location, nextY, nextM, settings, false)
        .then((res) => {
          if (!cancelled) setNextMonthResult(res);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [location, zoned.year, zoned.month, settings.aladhanMethod, settings.preferCoordinateFormula, refreshTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch viewed month schedule for the table (reuses todayMonthResult when viewing current month!)
  const isViewingCurrentMonth = viewYear === zoned.year && viewMonth === zoned.month;

  useEffect(() => {
    if (isViewingCurrentMonth && todayMonthResult && todayMonthResult.year === viewYear && todayMonthResult.month === viewMonth) {
      setViewMonthResult(todayMonthResult);
      setTableError(null);
      return;
    }

    let cancelled = false;
    setIsLoadingView(true);
    setTableError(null);
    fetchMonthlySchedule(location, viewYear, viewMonth, settings, forceNextFetch)
      .then((res) => {
        if (cancelled) return;
        setViewMonthResult(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setTableError(
          err instanceof Error
            ? err.message
            : 'Gagal mengambil jadwal bulanan. Periksa koneksi internet Anda.'
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingView(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    location,
    viewYear,
    viewMonth,
    isViewingCurrentMonth,
    todayMonthResult,
    settings.aladhanMethod,
    settings.preferCoordinateFormula,
    refreshTick,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resolve today's and tomorrow's schedule rows
  const todaySchedule = useMemo(
    () => todayMonthResult?.days.find((d) => d.tanggal === zoned.day),
    [todayMonthResult, zoned.day]
  );

  const tomorrowSchedule = useMemo(() => {
    if (!todayMonthResult) return undefined;
    const sameMonthNext = todayMonthResult.days.find((d) => d.tanggal === zoned.day + 1);
    if (sameMonthNext) return sameMonthNext;
    return nextMonthResult?.days.find((d) => d.tanggal === 1);
  }, [todayMonthResult, nextMonthResult, zoned.day]);

  const nextPrayer = useMemo(
    () => getNextPrayerInfo(todaySchedule, tomorrowSchedule, nowSeconds),
    [todaySchedule, tomorrowSchedule, nowSeconds]
  );

  // Javanese weton & Hijri date for today
  const weton = useMemo(
    () => getWetonJawa(zoned.year, zoned.month, zoned.day),
    [zoned.year, zoned.month, zoned.day]
  );

  const isAfterMaghrib = useMemo(() => {
    if (!todaySchedule) return false;
    return nowSeconds >= timeStringToSeconds(todaySchedule.maghrib);
  }, [todaySchedule, nowSeconds]);

  const activeHijri = useMemo(() => {
    const extraOffset = settings.maghribHijriShift && isAfterMaghrib ? 1 : 0;
    const totalOffset = settings.hijriAdjustment + extraOffset;
    if (todaySchedule?.hijri) {
      return shiftHijriDate(todaySchedule.hijri, zoned.year, zoned.month, zoned.day, totalOffset);
    }
    return getFallbackHijriDate(zoned.year, zoned.month, zoned.day, totalOffset);
  }, [todaySchedule, zoned.year, zoned.month, zoned.day, settings.hijriAdjustment, settings.maghribHijriShift, isAfterMaghrib]);

  const handleLocationSelected = useCallback((newLoc: LocationData) => {
    setLocation(newLoc);
    saveLocation(newLoc);
    const z = getZonedDateParts(new Date(), newLoc.timezone);
    setViewYear(z.year);
    setViewMonth(z.month);
    setRefreshTick(0);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const handleJumpToday = useCallback(() => {
    setViewYear(zoned.year);
    setViewMonth(zoned.month);
  }, [zoned.year, zoned.month]);

  const handleRefresh = useCallback(() => {
    setForceNextFetch(true);
    setRefreshTick((t) => t + 1);
  }, []);

  return (
    <div className="app-shell">
      <HeroHeader
        year={zoned.year}
        month={zoned.month}
        day={zoned.day}
        hijri={activeHijri}
        pasaran={weton.pasaran}
        location={location}
        todaySchedule={todaySchedule}
        nextPrayer={nextPrayer}
        nowSeconds={nowSeconds}
        isLoadingLocation={isLoadingLocation}
        isLoadingSchedule={isLoadingToday}
        isOffline={isOffline}
        onOpenLocationModal={() => setIsModalOpen(true)}
      />

      <main className="main-container">
        <div className="content-grid">
          <MonthlyTable
            viewYear={viewYear}
            viewMonth={viewMonth}
            todayIso={zoned.isoDate}
            todayYear={zoned.year}
            todayMonth={zoned.month}
            todayDay={zoned.day}
            schedule={viewMonthResult}
            hijriAdjustment={settings.hijriAdjustment}
            nextPrayer={nextPrayer}
            theme={settings.theme}
            preferredView={settings.scheduleView}
            cityName={location.displayName}
            tzAbbr={location.tzAbbr}
            isLoading={isLoadingView || (isViewingCurrentMonth && isLoadingToday)}
            error={tableError}
            onChangeMonth={(y, m) => {
              setViewYear(y);
              setViewMonth(m);
            }}
            onToggleTheme={handleToggleTheme}
            onChangeView={(view) =>
              setSettings((prev) => ({
                ...prev,
                scheduleView: view,
              }))
            }
            onJumpToday={handleJumpToday}
          />

          <SidebarPanel
            now={now}
            location={location}
            zonedTime={zoned}
            nowSeconds={nowSeconds}
            todaySchedule={todaySchedule}
            tomorrowSchedule={tomorrowSchedule}
            hijri={activeHijri}
            wetonHari={weton.hari}
            schedule={todayMonthResult}
            isRefreshing={isLoadingToday || isLoadingView}
            onRefresh={handleRefresh}
          />
        </div>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div>
            <strong>Jadwal Shalat Realtime</strong> · Data resmi Kemenag RI (EQuran.id &amp; MyQuran) &amp;
            Aladhan API
          </div>
          <div>
            Lokasi &amp; cache tersimpan lokal di perangkat Anda (tanpa database server)
          </div>
        </div>
      </footer>

      <LocationModal
        open={isModalOpen}
        currentLocation={location}
        settings={settings}
        onClose={() => setIsModalOpen(false)}
        onLocationSelected={handleLocationSelected}
        onSettingsChange={setSettings}
        onCacheCleared={handleRefresh}
      />
    </div>
  );
}
