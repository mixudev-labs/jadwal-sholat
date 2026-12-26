# Jadwal Shalat & Waktu Ibadah Realtime

**Live website:** [jadwal-sholat-omega.vercel.app](https://jadwal-sholat-omega.vercel.app/)

Website jadwal shalat harian dan bulanan **realtime** berbasis **React + TypeScript + Vite**, dirancang untuk deployment otomatis di **Vercel tanpa database server** (seluruh preferensi lokasi, tema, pengaturan metode hisab, dan cache jadwal tersimpan lokal di browser tiap pengguna via `localStorage`).

## Fitur Utama

- **Tata Letak Final Sesuai Wireframe**:
  - Header tanggal Masehi, tanggal **Hijriah**, dan **Pasaran Jawa (Legi / Pahing / Pon / Wage / Kliwon)** beserta perhitungan **Neptu Jawa**.
  - Tab lokasi model folder dengan tombol **UBAH** yang menempel pada bar 6 waktu utama (`Imsak`, `Subuh`, `Dzuhur`, `Ashar`, `Maghrib`, `Isya`).
  - Banner **Hitung Mundur Realtime** menuju salat berikutnya lengkap dengan *progress bar*.
  - **Tabel Jadwal Bulanan** lengkap (`Tanggal + Hijriah`, `Imsak`, `Subuh`, `Terbit`, `Dhuha`, `Dzuhur`, `Ashar`, `Maghrib`, `Isya`) dengan navigasi bulan/tahun, penanda hari ini & hari Jumat, tombol **Mode Gelap/Terang**, **Cetak A4**, dan **Ekspor (PNG poster / CSV Excel / PDF)**.
  - Panel **Waktu & lokasi** dilengkapi **Kompas Arah Kiblat** SVG presisi tinggi (rumus *Great Circle Bearing* & jarak *Haversine* ke Ka'bah) + dukungan sensor kompas ponsel (`DeviceOrientationEvent`).
- **Akurasi Lokasi Bertingkat**:
  - **Deteksi Otomatis IP** (tanpa popup izin di kunjungan pertama): `ipwho.is` → `BigDataCloud` → `FreeIPAPI`.
  - **GPS Akurat Real-time**: `navigator.geolocation` + *reverse geocoding* `BigDataCloud` → `OpenStreetMap Nominatim`.
  - **Pilih Manual**: 38 Provinsi & 514+ Kab/Kota resmi **Kemenag RI**, plus pencarian kota **seluruh dunia**.
- **Sumber Data API Terpercaya (Fallback Otomatis)**:
  1. **EQuran.id v2 API** (data resmi Bimas Islam **Kemenag RI** — prioritas utama wilayah Indonesia).
  2. **MyQuran v2 API** (mirror resmi Kemenag RI — fallback otomatis).
  3. **Aladhan API** (default `method=20` Kemenag RI; mendukung pilihan MUIS, JAKIM, MWL, Umm Al-Qura, Egyptian, ISNA, Karachi — untuk koordinat presisi GPS maupun kota luar negeri).
  4. **Kalender Hijriah**: `Aladhan gToHCalendar` + fallback offline `Intl.DateTimeFormat('en-u-ca-islamic-umalqura')`.
- **Palet Warna Ergonomis (Mode Siang & Malam)**:
  - **Mode Siang**: kanvas sage-alabaster anti-silau (`#F3F6F2`), aksen hijau zamrud seimbang (`#146C43`), forest deep (`#113226`), dan emas hangat (`#C9972E`).
  - **Mode Malam**: latar forest night nyaman mata (`#0C1511` / `#15231D`) untuk waktu Subuh, Isya, dan Tahajud.
  - Seluruh angka jam dan hitung mundur memakai *tabular numerals* (`JetBrains Mono`) agar tidak bergeser saat detik berjalan.

## Pengembangan Lokal

```bash
npm install
npm run dev
```

## Build & Deploy ke Vercel

```bash
npm run build
```

Project sudah dilengkapi `vercel.json` sehingga dapat langsung di-import ke Vercel tanpa konfigurasi tambahan dan tanpa database.
