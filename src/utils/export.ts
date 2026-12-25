import type { DaySchedule, MonthlyScheduleResult } from '../types';
import { BULAN_INDO, getHijriMonthSpan } from './calendar';

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Downloads monthly prayer schedule as UTF-8 BOM CSV (Excel-friendly on Windows) */
export function downloadScheduleCSV(
  schedule: MonthlyScheduleResult,
  cityName: string
): void {
  const headers = [
    'Tanggal',
    'Hari',
    'Pasaran',
    'Hijriah',
    'Imsak',
    'Subuh',
    'Terbit',
    'Dhuha',
    'Dzuhur',
    'Ashar',
    'Maghrib',
    'Isya',
  ];
  const rows = schedule.days.map((d: DaySchedule) => [
    d.tanggalLengkap,
    d.hari,
    d.pasaran,
    d.hijri ? `${d.hijri.day} ${d.hijri.monthName} ${d.hijri.year} H` : '',
    d.imsak,
    d.subuh,
    d.terbit,
    d.dhuha,
    d.dzuhur,
    d.ashar,
    d.maghrib,
    d.isya,
  ]);
  const csv = [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slugCity = cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `jadwal-shalat-${slugCity}-${BULAN_INDO[schedule.month - 1].toLowerCase()}-${schedule.year}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates a crisp, shareable high-resolution PNG poster of the monthly schedule
 * using HTML5 Canvas (zero external libraries required).
 */
export function downloadSchedulePNG(
  schedule: MonthlyScheduleResult,
  cityName: string,
  tzAbbr: string
): void {
  const cols = [
    { label: 'Tanggal', x: 70, w: 130, align: 'left' as CanvasTextAlign },
    { label: 'Imsak', x: 245, w: 90, align: 'center' as CanvasTextAlign },
    { label: 'Subuh', x: 350, w: 90, align: 'center' as CanvasTextAlign },
    { label: 'Terbit', x: 455, w: 90, align: 'center' as CanvasTextAlign },
    { label: 'Dhuha', x: 560, w: 90, align: 'center' as CanvasTextAlign },
    { label: 'Dzuhur', x: 665, w: 90, align: 'center' as CanvasTextAlign },
    { label: 'Ashar', x: 770, w: 90, align: 'center' as CanvasTextAlign },
    { label: 'Maghrib', x: 875, w: 95, align: 'center' as CanvasTextAlign },
    { label: 'Isya', x: 985, w: 90, align: 'center' as CanvasTextAlign },
  ];

  const width = 1080;
  const headerH = 190;
  const tableHeaderH = 54;
  const rowH = 38;
  const footerH = 74;
  const height = headerH + tableHeaderH + schedule.days.length * rowH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#F3F6F2';
  ctx.fillRect(0, 0, width, height);

  // Header band
  ctx.fillStyle = '#113226';
  ctx.fillRect(0, 0, width, headerH);

  // Gold accent bar
  ctx.fillStyle = '#D4A843';
  ctx.fillRect(0, headerH - 6, width, 6);

  // Title
  ctx.fillStyle = '#D4A843';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JADWAL SHALAT & IMSAKIYAH', width / 2, 54);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${BULAN_INDO[schedule.month - 1]} ${schedule.year}`, width / 2, 108);

  const hijriSpan = getHijriMonthSpan(schedule.days);
  ctx.fillStyle = '#C7D8CE';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${cityName} · ${tzAbbr}${hijriSpan ? ` · ${hijriSpan}` : ''}`,
    width / 2,
    148
  );

  // Table header
  const thY = headerH + 20;
  const cardMargin = 36;
  ctx.fillStyle = '#146C43';
  ctx.beginPath();
  ctx.roundRect(cardMargin, thY - 12, width - cardMargin * 2, tableHeaderH, 10);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  for (const col of cols) {
    ctx.textAlign = col.align;
    ctx.fillText(col.label, col.x, thY + 21);
  }

  // Rows
  let y = thY + tableHeaderH;
  schedule.days.forEach((d, idx) => {
    const isFriday = d.hari === 'Jumat';
    if (isFriday) {
      ctx.fillStyle = '#E0F0E6';
    } else if (idx % 2 === 1) {
      ctx.fillStyle = '#EAEFEA';
    } else {
      ctx.fillStyle = '#FFFFFF';
    }
    ctx.fillRect(cardMargin, y - 12, width - cardMargin * 2, rowH);

    ctx.textAlign = 'left';
    ctx.fillStyle = isFriday ? '#0F5534' : '#16241E';
    ctx.font = `${isFriday ? '700' : '600'} 16px "Plus Jakarta Sans", system-ui, sans-serif`;
    const dd = String(d.tanggal).padStart(2, '0');
    const hShort = d.hijri ? `${d.hijri.day} ${d.hijri.monthName.slice(0, 3)}` : '';
    ctx.fillText(`${dd} · ${d.hari.slice(0, 3)}`, cols[0].x, y + 12);
    if (hShort) {
      ctx.fillStyle = '#556B61';
      ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(hShort, cols[0].x + 86, y + 11);
    }

    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillStyle = '#16241E';
    ctx.textAlign = 'center';
    const times = [d.imsak, d.subuh, d.terbit, d.dhuha, d.dzuhur, d.ashar, d.maghrib, d.isya];
    times.forEach((t, i) => {
      ctx.fillText(t, cols[i + 1].x, y + 12);
    });

    y += rowH;
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4C6057';
  ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `Sumber: ${schedule.sourceLabel} · ${schedule.methodLabel} · Dicetak ${new Date().toLocaleDateString('id-ID')}`,
    width / 2,
    height - 28
  );

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slugCity = cityName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `jadwal-shalat-${slugCity}-${BULAN_INDO[schedule.month - 1].toLowerCase()}-${schedule.year}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 'image/png');
}
