import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  DaySchedule,
  HijriDate,
  LocationData,
  MonthlyScheduleResult,
} from '../types';
import { getFallbackHijriDate, getWetonJawa } from '../utils/calendar';
import {
  bearingToIndonesianDirection,
  calculateDistanceToKaabahKm,
  calculateQiblaBearing,
  formatBearingId,
  formatDistanceId,
} from '../utils/qibla';
import { calculateSolarAndNightInfo, getSunnahForDate } from '../utils/sunnah';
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

type OrientationEventWithWebkit = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
};

type OrientationConstructorWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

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
  const [liveCompass, setLiveCompass] = useState(false);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [compassNote, setCompassNote] = useState<string | null>(null);

  const qiblaBearing = calculateQiblaBearing(location.lat, location.lon);
  const distanceKm = calculateDistanceToKaabahKm(location.lat, location.lon);
  const cardinalLabel = bearingToIndonesianDirection(qiblaBearing);

  const dialRotation = liveCompass && deviceHeading !== null ? -deviceHeading : 0;
  const needleRotation = qiblaBearing + dialRotation;

  const solarInfo = useMemo(
    () => calculateSolarAndNightInfo(todaySchedule, tomorrowSchedule, nowSeconds),
    [todaySchedule, tomorrowSchedule, nowSeconds]
  );

  const todaySunnah = useMemo(
    () => getSunnahForDate(wetonHari, hijri),
    [wetonHari, hijri]
  );

  // Tomorrow preview (helpful evening reminder for Sunnah fasting / Jumat)
  const tomorrowMeta = useMemo(() => {
    const dt = new Date(Date.UTC(zonedTime.year, zonedTime.month - 1, zonedTime.day + 1));
    const ty = dt.getUTCFullYear();
    const tm = dt.getUTCMonth() + 1;
    const td = dt.getUTCDate();
    const weton = getWetonJawa(ty, tm, td);
    const tHijri = tomorrowSchedule?.hijri ?? getFallbackHijriDate(ty, tm, td);
    const sunnah = getSunnahForDate(weton.hari, tHijri).filter((s) => s.isFasting || s.id === 'jumat');
    return { weton, hijri: tHijri, sunnah };
  }, [zonedTime.year, zonedTime.month, zonedTime.day, tomorrowSchedule]);

  useEffect(() => {
    if (!liveCompass) return;

    const handler = (ev: Event) => {
      const e = ev as OrientationEventWithWebkit;
      let heading: number | null = null;
      if (typeof e.webkitCompassHeading === 'number') {
        heading = e.webkitCompassHeading;
      } else if (typeof e.alpha === 'number') {
        heading = (360 - e.alpha) % 360;
      }
      if (heading !== null && !Number.isNaN(heading)) {
        setDeviceHeading(heading);
        setCompassNote('Kompas aktif — arahkan atas ponsel ke depan.');
      }
    };

    window.addEventListener('deviceorientationabsolute', handler, true);
    window.addEventListener('deviceorientation', handler, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handler, true);
      window.removeEventListener('deviceorientation', handler, true);
    };
  }, [liveCompass]);

  const toggleLiveCompass = async () => {
    if (liveCompass) {
      setLiveCompass(false);
      setDeviceHeading(null);
      setCompassNote(null);
      return;
    }
    if (typeof DeviceOrientationEvent === 'undefined') {
      setCompassNote('Sensor kompas tidak tersedia di perangkat ini.');
      return;
    }
    try {
      const ctor = DeviceOrientationEvent as OrientationConstructorWithPermission;
      if (typeof ctor.requestPermission === 'function') {
        const res = await ctor.requestPermission();
        if (res !== 'granted') {
          setCompassNote('Izin sensor arah ditolak.');
          return;
        }
      }
      setLiveCompass(true);
      setCompassNote('Menunggu pembacaan sensor kompas...');
    } catch {
      setCompassNote('Tidak dapat mengaktifkan sensor kompas.');
    }
  };

  const hh = String(zonedTime.hour).padStart(2, '0');
  const mm = String(zonedTime.minute).padStart(2, '0');
  const ss = String(zonedTime.second).padStart(2, '0');
  const liveClockText = `${hh}:${mm}:${ss} ${location.tzAbbr}`;

  const tickAngles = Array.from({ length: 36 }, (_, i) => i * 10);

  return (
    <aside className="sidebar-card" aria-label="Posisi matahari, fase bulan, sunnah harian, dan arah kiblat">
      {/* 1. Interactive Sky Arc (Siang/Malam) + Accurate Lunar Phase Card */}
      <SkyArcWidget
        now={now}
        nowSeconds={nowSeconds}
        todaySchedule={todaySchedule}
        tomorrowSchedule={tomorrowSchedule}
        hijri={hijri}
        solarInfo={solarInfo}
        liveClockText={liveClockText}
        utcOffsetLabel={location.utcOffsetLabel}
      />

      {/* 2. UNIQUE: Sunnah & Ibadah Hari Ini + Besok */}
      <div className="sidebar-section-box sunnah-box">
        <div className="mini-kicker">
          <Sparkles size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          Ibadah &amp; Sunnah Hari Ini
        </div>

        {todaySunnah.length > 0 ? (
          <div className="sunnah-list">
            {todaySunnah.map((item) => (
              <div key={item.id} className={`sunnah-item is-${item.kind}`}>
                <strong>{item.title}</strong>
                <span>{item.detail}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="sunnah-empty">
            Perbanyak dzikir pagi–petang, tilawah Al-Qur&apos;an, dan jaga shalat tepat waktu.
          </div>
        )}

        <div className="tomorrow-teaser">
          <span className="tomorrow-label">Besok</span>
          <span className="tomorrow-val">
            {tomorrowMeta.weton.hari} {tomorrowMeta.weton.pasaran} · {tomorrowMeta.hijri.day}{' '}
            {tomorrowMeta.hijri.monthName}
            {tomorrowMeta.sunnah.length > 0 && (
              <b className="tomorrow-badge"> · {tomorrowMeta.sunnah[0].title}</b>
            )}
          </span>
        </div>
      </div>

      {/* 3. UNIQUE: Dark Emerald Qibla Compass Card */}
      <div className="qibla-card">
        <div className="qibla-card-header">
          <span className="qibla-card-title">Arah kiblat</span>
          <span className="qibla-card-target">Ka&apos;bah, Makkah</span>
        </div>

        <div className="compass-svg-wrap">
          <svg
            className="compass-svg"
            viewBox="0 0 200 200"
            role="img"
            aria-label={`Kompas arah kiblat ${formatBearingId(qiblaBearing)} dari utara (${cardinalLabel})`}
          >
            <circle cx="100" cy="100" r="88" fill="rgba(255,255,255,0.03)" stroke="rgba(166,190,178,0.22)" strokeWidth="1.2" />
            <circle cx="100" cy="100" r="70" fill="none" stroke="rgba(166,190,178,0.16)" strokeWidth="1" strokeDasharray="3 4" />
            <circle cx="100" cy="100" r="40" fill="none" stroke="rgba(166,190,178,0.14)" strokeWidth="1" />

            <g
              style={{
                transform: `rotate(${dialRotation}deg)`,
                transformOrigin: '100px 100px',
                transition: 'transform 0.2s ease-out',
              }}
            >
              <line x1="100" y1="22" x2="100" y2="178" stroke="rgba(166,190,178,0.16)" strokeWidth="1" />
              <line x1="22" y1="100" x2="178" y2="100" stroke="rgba(166,190,178,0.16)" strokeWidth="1" />

              {tickAngles.map((deg) => {
                const isMajor = deg % 90 === 0;
                const isMid = deg % 30 === 0;
                const rOuter = 86;
                const rInner = isMajor ? 76 : isMid ? 79 : 82;
                const rad = ((deg - 90) * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={100 + Math.cos(rad) * rInner}
                    y1={100 + Math.sin(rad) * rInner}
                    x2={100 + Math.cos(rad) * rOuter}
                    y2={100 + Math.sin(rad) * rOuter}
                    stroke={isMajor ? '#E4BC5B' : 'rgba(166,190,178,0.35)'}
                    strokeWidth={isMajor ? 2 : 1}
                  />
                );
              })}

              <text x="100" y="14" textAnchor="middle" fill="#E4BC5B" fontSize="11.5" fontWeight="800">U</text>
              <text x="190" y="104" textAnchor="middle" fill="#A6BEB2" fontSize="11" fontWeight="700">T</text>
              <text x="100" y="196" textAnchor="middle" fill="#A6BEB2" fontSize="11" fontWeight="700">S</text>
              <text x="10" y="104" textAnchor="middle" fill="#A6BEB2" fontSize="11" fontWeight="700">B</text>
            </g>

            <g
              style={{
                transform: `rotate(${needleRotation}deg)`,
                transformOrigin: '100px 100px',
                transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <line
                x1="100"
                y1="100"
                x2="100"
                y2="34"
                stroke="#E4BC5B"
                strokeOpacity="0.22"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <polygon points="100,28 91,100 109,100" fill="#E4BC5B" />
              <polygon points="100,28 100,100 109,100" fill="#C9972E" />
              <polygon points="100,152 94,100 106,100" fill="#5D7B6E" opacity="0.7" />
              <rect
                x="96"
                y="19"
                width="8"
                height="8"
                rx="1.5"
                fill="#113226"
                stroke="#F0CF79"
                strokeWidth="1.5"
              />
            </g>

            <circle cx="100" cy="100" r="8" fill="#113226" stroke="#E4BC5B" strokeWidth="2.5" />
            <circle cx="100" cy="100" r="3" fill="#F0CF79" />
          </svg>
        </div>

        <div className="qibla-degree tabular-nums">
          {formatBearingId(qiblaBearing)} dari utara
        </div>
        <div className="qibla-cardinal">{cardinalLabel}</div>
        <div className="qibla-distance tabular-nums">
          Jarak {formatDistanceId(distanceKm)} · {location.lat.toFixed(3)}, {location.lon.toFixed(3)}
        </div>

        <button
          type="button"
          className={`qibla-live-btn${liveCompass ? ' is-active' : ''}`}
          onClick={toggleLiveCompass}
        >
          <Compass size={15} />
          <span>{liveCompass ? 'Matikan Kompas Sensor' : 'Aktifkan Kompas Ponsel'}</span>
        </button>

        {compassNote && <div className="qibla-hint">{compassNote}</div>}
      </div>

      {/* Source & Refresh Footnote */}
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
