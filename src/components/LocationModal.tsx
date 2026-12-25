import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Crosshair,
  Globe2,
  Loader2,
  MapPin,
  Search,
  Settings2,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  CALCULATION_METHODS,
  type LocationData,
  type UserSettings,
} from '../types';
import {
  detectLocationByGPS,
  detectLocationByIP,
  resolveManualKemenagCity,
  searchGlobalCities,
  selectGlobalCity,
  type GlobalSearchResult,
} from '../services/location';
import { fetchEquranKabKota, fetchEquranProvinces } from '../services/prayerApi';
import { clearScheduleCache, getCacheStats } from '../services/storage';

interface LocationModalProps {
  open: boolean;
  currentLocation: LocationData;
  settings: UserSettings;
  onClose: () => void;
  onLocationSelected: (loc: LocationData) => void;
  onSettingsChange: (next: UserSettings) => void;
  onCacheCleared: () => void;
}

type ModalTab = 'auto' | 'manual' | 'settings';

export function LocationModal({
  open,
  currentLocation,
  settings,
  onClose,
  onLocationSelected,
  onSettingsChange,
  onCacheCleared,
}: LocationModalProps) {
  const [tab, setTab] = useState<ModalTab>('auto');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Indonesian Kemenag picker state
  const [provinces, setProvinces] = useState<string[]>([]);
  const [selectedProv, setSelectedProv] = useState<string>(
    currentLocation.provinsi ?? 'Jawa Tengah'
  );
  const [kabList, setKabList] = useState<string[]>([]);
  const [selectedKab, setSelectedKab] = useState<string>(
    currentLocation.kabkota ?? 'Kota Surakarta'
  );

  // Global search state
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [cacheInfo, setCacheInfo] = useState(() => getCacheStats());

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCacheInfo(getCacheStats());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || tab !== 'manual') return;
    if (provinces.length > 0) return;
    fetchEquranProvinces()
      .then((list) => {
        setProvinces(list);
        if (!list.includes(selectedProv) && list.includes('Jawa Tengah')) {
          setSelectedProv('Jawa Tengah');
        }
      })
      .catch(() => setError('Gagal memuat daftar provinsi Indonesia.'));
  }, [open, tab, provinces.length, selectedProv]);

  useEffect(() => {
    if (!open || tab !== 'manual' || !selectedProv) return;
    fetchEquranKabKota(selectedProv)
      .then((list) => {
        setKabList(list);
        if (list.length > 0) {
          setSelectedKab((prev) => (list.includes(prev) ? prev : list[0]));
        }
      })
      .catch(() => setKabList([]));
  }, [open, tab, selectedProv]);

  // Debounced global search
  useEffect(() => {
    if (!open || tab !== 'manual' || query.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setIsSearching(true);
      searchGlobalCities(query)
        .then((res) => setSearchResults(res))
        .catch(() => setSearchResults([]))
        .finally(() => setIsSearching(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [open, tab, query]);

  if (!open) return null;

  const handleGPS = async () => {
    setError(null);
    setBusyAction('gps');
    try {
      const loc = await detectLocationByGPS();
      onLocationSelected(loc);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membaca lokasi GPS.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleIP = async () => {
    setError(null);
    setBusyAction('ip');
    try {
      const loc = await detectLocationByIP();
      onLocationSelected(loc);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mendeteksi lokasi IP.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleApplyIndonesianCity = async () => {
    if (!selectedProv || !selectedKab) return;
    setError(null);
    setBusyAction('kemenag');
    try {
      const loc = await resolveManualKemenagCity(selectedProv, selectedKab);
      onLocationSelected(loc);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menerapkan lokasi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectGlobal = async (item: GlobalSearchResult) => {
    setError(null);
    setBusyAction('global');
    try {
      const loc = await selectGlobalCity(item);
      onLocationSelected(loc);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memilih lokasi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearCache = () => {
    clearScheduleCache();
    setCacheInfo(getCacheStats());
    onCacheCleared();
  };

  const cacheKb = (cacheInfo.bytes / 1024).toFixed(1);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-location-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 className="modal-title" id="modal-location-title">
            Ubah Lokasi &amp; Pengaturan
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Tutup jendela"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'auto'}
            className={`modal-tab-btn${tab === 'auto' ? ' is-active' : ''}`}
            onClick={() => setTab('auto')}
          >
            <Crosshair size={15} />
            <span>Otomatis</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'manual'}
            className={`modal-tab-btn${tab === 'manual' ? ' is-active' : ''}`}
            onClick={() => setTab('manual')}
          >
            <MapPin size={15} />
            <span>Pilih Kota</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'settings'}
            className={`modal-tab-btn${tab === 'settings' ? ' is-active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <Settings2 size={15} />
            <span>Pengaturan</span>
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="inline-alert" role="alert" style={{ marginBottom: 0 }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {tab === 'auto' && (
            <>
              <button
                type="button"
                className="action-card-btn"
                onClick={handleGPS}
                disabled={busyAction !== null}
              >
                <div className="action-card-icon">
                  {busyAction === 'gps' ? (
                    <Loader2 size={20} className="spin" />
                  ) : (
                    <Crosshair size={20} />
                  )}
                </div>
                <div>
                  <div className="action-card-title">Gunakan Lokasi GPS Akurat</div>
                  <div className="action-card-desc">
                    Memakai koordinat real-time perangkat (paling presisi untuk jadwal &amp; arah kiblat)
                  </div>
                </div>
              </button>

              <button
                type="button"
                className="action-card-btn"
                onClick={handleIP}
                disabled={busyAction !== null}
              >
                <div className="action-card-icon is-gold">
                  {busyAction === 'ip' ? (
                    <Loader2 size={20} className="spin" />
                  ) : (
                    <Wifi size={20} />
                  )}
                </div>
                <div>
                  <div className="action-card-title">Deteksi Otomatis via IP</div>
                  <div className="action-card-desc">
                    Cepat tanpa izin GPS (menggunakan ipwho.is &amp; BigDataCloud fallback)
                  </div>
                </div>
              </button>

              <div className="calendar-mini-card" style={{ marginTop: 4 }}>
                <div className="mini-kicker">Lokasi aktif saat ini</div>
                <div className="calendar-mini-gregorian">{currentLocation.displayName}</div>
                <div className="calendar-mini-hijri tabular-nums">
                  {currentLocation.lat.toFixed(4)}, {currentLocation.lon.toFixed(4)} ·{' '}
                  {currentLocation.tzAbbr} ({currentLocation.utcOffsetLabel})
                </div>
                <div className="calendar-mini-neptu">
                  Sumber: {currentLocation.sourceLabel}
                </div>
              </div>
            </>
          )}

          {tab === 'manual' && (
            <>
              <div className="mini-kicker" style={{ marginBottom: -4 }}>
                Wilayah Indonesia (Data Resmi Kemenag RI)
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="sel-provinsi">
                  Provinsi
                </label>
                <select
                  id="sel-provinsi"
                  className="field-select"
                  value={selectedProv}
                  onChange={(e) => setSelectedProv(e.target.value)}
                >
                  {provinces.length === 0 ? (
                    <option value={selectedProv}>{selectedProv}</option>
                  ) : (
                    provinces.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="sel-kabkota">
                  Kabupaten / Kota
                </label>
                <select
                  id="sel-kabkota"
                  className="field-select"
                  value={selectedKab}
                  onChange={(e) => setSelectedKab(e.target.value)}
                >
                  {kabList.length === 0 ? (
                    <option value={selectedKab}>Memuat kota...</option>
                  ) : (
                    kabList.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <button
                type="button"
                className="primary-btn"
                onClick={handleApplyIndonesianCity}
                disabled={busyAction !== null || kabList.length === 0}
              >
                {busyAction === 'kemenag' && <Loader2 size={16} className="spin" />}
                <span>Terapkan Kota Indonesia</span>
              </button>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: '6px 0' }} />

              <div className="mini-kicker" style={{ marginBottom: -4 }}>
                <Globe2 size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Cari Kota Seluruh Dunia
              </div>

              <div className="field-group">
                <div style={{ position: 'relative' }}>
                  <Search
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    type="text"
                    className="field-input"
                    style={{ paddingLeft: 36 }}
                    placeholder="Ketik kota, mis. Makkah, Tokyo, Kuala Lumpur..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>

              {isSearching && (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Loader2 size={14} className="spin" />
                  <span>Mencari lokasi...</span>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="search-results-list">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.lat}-${res.lon}-${idx}`}
                      type="button"
                      className="search-result-item"
                      disabled={busyAction !== null}
                      onClick={() => handleSelectGlobal(res)}
                    >
                      <strong>
                        {res.city}
                        {res.country ? `, ${res.country}` : ''}
                      </strong>
                      <span>{res.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'settings' && (
            <>
              <div className="setting-row">
                <div className="setting-row-info">
                  <strong>Mode gelap (ramah mata malam)</strong>
                  <span>Mengurangi silau layar saat Subuh &amp; Isya</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch${settings.theme === 'dark' ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={settings.theme === 'dark'}
                  onClick={() =>
                    onSettingsChange({
                      ...settings,
                      theme: settings.theme === 'dark' ? 'light' : 'dark',
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-row-info">
                  <strong>Utamakan rumus koordinat GPS</strong>
                  <span>Gunakan Aladhan berdasarkan titik lat/lon persis, bukan tabel kota Kemenag</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch${settings.preferCoordinateFormula ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={settings.preferCoordinateFormula}
                  onClick={() =>
                    onSettingsChange({
                      ...settings,
                      preferCoordinateFormula: !settings.preferCoordinateFormula,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="sel-method">
                  Metode perhitungan (Aladhan / Luar Negeri)
                </label>
                <select
                  id="sel-method"
                  className="field-select"
                  value={settings.aladhanMethod}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      aladhanMethod: Number(e.target.value),
                    })
                  }
                >
                  {CALCULATION_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.region}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="sel-hijri-adj">
                  Koreksi tanggal Hijriah (Rukyat lokal)
                </label>
                <select
                  id="sel-hijri-adj"
                  className="field-select"
                  value={settings.hijriAdjustment}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      hijriAdjustment: Number(e.target.value),
                    })
                  }
                >
                  <option value={-2}>-2 hari</option>
                  <option value={-1}>-1 hari</option>
                  <option value={0}>0 hari (Standar)</option>
                  <option value={1}>+1 hari</option>
                  <option value={2}>+2 hari</option>
                </select>
              </div>

              <div className="setting-row">
                <div className="setting-row-info">
                  <strong>Pergantian hari Hijriah saat Maghrib</strong>
                  <span>Sesuai sistem kalender Islam setelah matahari terbenam</span>
                </div>
                <button
                  type="button"
                  className={`toggle-switch${settings.maghribHijriShift ? ' is-on' : ''}`}
                  role="switch"
                  aria-checked={settings.maghribHijriShift}
                  onClick={() =>
                    onSettingsChange({
                      ...settings,
                      maghribHijriShift: !settings.maghribHijriShift,
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <div className="setting-row-info">
                  <strong>Penyimpanan lokal (tanpa database)</strong>
                  <span>
                    {cacheInfo.entries} entri tersimpan di browser ({cacheKb} KB)
                  </span>
                </div>
                <button
                  type="button"
                  className="danger-outline-btn"
                  onClick={handleClearCache}
                >
                  <Trash2 size={14} />
                  <span>Reset Cache</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
