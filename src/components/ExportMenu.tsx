import { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, ImageDown, Printer, Save } from 'lucide-react';
import type { MonthlyScheduleResult } from '../types';
import { downloadScheduleCSV, downloadSchedulePNG } from '../utils/export';

interface ExportMenuProps {
  schedule: MonthlyScheduleResult | null;
  cityName: string;
  tzAbbr: string;
  onPrint: () => void;
}

export function ExportMenu({ schedule, cityName, tzAbbr, onPrint }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div className="export-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-action-btn is-primary-dark"
        onClick={() => setOpen((v) => !v)}
        disabled={!schedule}
        title="Simpan / Unduh jadwal bulanan"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Save size={16} />
      </button>

      {open && schedule && (
        <div className="export-menu" role="menu">
          <button
            type="button"
            className="export-menu-item"
            role="menuitem"
            onClick={() => {
              downloadSchedulePNG(schedule, cityName, tzAbbr);
              setOpen(false);
            }}
          >
            <ImageDown size={17} />
            <div>
              Simpan Gambar (.png)
              <small>Poster jadwal siap bagikan</small>
            </div>
          </button>
          <button
            type="button"
            className="export-menu-item"
            role="menuitem"
            onClick={() => {
              downloadScheduleCSV(schedule, cityName);
              setOpen(false);
            }}
          >
            <FileSpreadsheet size={17} />
            <div>
              Unduh CSV (.csv)
              <small>Untuk Excel / Spreadsheet</small>
            </div>
          </button>
          <button
            type="button"
            className="export-menu-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onPrint();
            }}
          >
            <Printer size={17} />
            <div>
              Cetak / Simpan PDF
              <small>Tata letak kertas A4 rapi</small>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
