<p align="center">
  <img src="public/favicon.svg" alt="Logo e-PKL" width="84" height="84" />
</p>

<h1 align="center">e-PKL</h1>

<p align="center">
  <strong>Sistem manajemen Praktik Kerja Lapangan (PKL) untuk SMK.</strong><br />
  Kelola peserta, tempat magang, penempatan, absensi berbasis lokasi, jurnal harian, penilaian rubrik, hingga penerbitan dokumen resmi dalam satu aplikasi.<br />
  Laravel 13 + Inertia + React 19 — gratis dan open source.
</p>

<p align="center">
  <a href="README.en.md"><strong>English</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/DOKUMENTASI-LENGKAP.md"><strong>Dokumentasi Lengkap</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/PRD-e-PKL.md">PRD</a>
  &nbsp;·&nbsp;
  <a href="docs/PERMISSIONS.md">Katalog Permission</a>
  &nbsp;·&nbsp;
  <a href="docs/PANDUAN-PENGUJIAN.md">Panduan Pengujian</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/rry69/e-pkl/issues">Laporkan Bug</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&amp;logoColor=white" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/Inertia-3-9553E9?logo=inertia&amp;logoColor=white" alt="Inertia 3" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&amp;logoColor=white" alt="MySQL 8" />
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="Lisensi: MIT" />
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dashboard e-PKL menampilkan presensi hari ini, tingkat kehadiran, jurnal dan penilaian, serta distribusi penempatan siswa" width="100%" />
</p>

---

## Yang bisa dilakukan

### Kelola penempatan PKL

Ajukan penempatan peserta, setujui sebagai guru pembimbing, jaga kuota tempat magang secara otoritatif, tetapkan pembimbing lapangan, tarik atau selesaikan penempatan, dan lakukan koreksi admin — semua tercatat.

<p align="center">
  <img src="docs/screenshots/penempatan.png" alt="Halaman Penempatan PKL dengan ringkasan status, filter, dan daftar penempatan peserta" width="100%" />
</p>

### Review absensi GPS & pengajuan izin

Pantau check-in/check-out dalam radius lokasi, review pengajuan koreksi absensi, dan putuskan permohonan izin/sakit peserta dengan alur persetujuan yang jelas.

<p align="center">
  <img src="docs/screenshots/absensi.png" alt="Halaman Review Absensi & Izin PKL berisi ringkasan pengajuan dan daftar koreksi absensi" width="100%" />
</p>

### Penilaian rubrik terpadu

Dua komponen berbobot 60/40 (pembimbing lapangan dan guru) dengan empat aspek: kedisiplinan, keterampilan, tanggung jawab, dan sikap. Koreksi resmi admin tercatat di audit log.

<p align="center">
  <img src="docs/screenshots/penilaian.png" alt="Halaman Penilaian PKL dengan ringkasan status penilaian dan daftar peserta" width="100%" />
</p>

### Terbitkan dokumen resmi & sertifikat

Terbitkan surat pengantar, surat keterangan selesai, dan sertifikat dengan snapshot nilai final. Penerbitan ulang membuat nomor dan versi baru tanpa menghapus dokumen lama.

<p align="center">
  <img src="docs/screenshots/dokumen.png" alt="Halaman Dokumen PKL berisi filter penempatan dan status penerbitan dokumen per peserta" width="100%" />
</p>

### Pantau log aktivitas & audit keamanan

Setiap aktivitas penting tercatat di audit log, lengkap dengan ringkasan perubahan. Notifikasi in-app tersedia, dan pengiriman notifikasi gagal dapat dikirim ulang.

<p align="center">
  <img src="docs/screenshots/audit-logs.png" alt="Halaman Log Aktivitas menampilkan catatan audit keamanan dan riwayat perubahan data" width="100%" />
</p>

---

## Fitur lainnya

- **Autentikasi & Hak Akses:** login berbasis username, passkey, verifikasi dua faktor, rate limiting dua lapis, security headers, dan manajemen peran dinamis dengan Spatie Permission.
- **Dashboard Analitik:** ringkasan metrik, Action Center, dan monitoring peserta per peran.
- **Data Master:** tahun ajaran aktif/arsip, jurusan, kelas, peserta didik dengan akun otomatis, serta import Excel per baris dengan laporan kegagalan.
- **Tempat Magang (DUDI):** CRUD, kuota, koordinat, radius absensi, peta Leaflet, dan pencarian lokasi.
- **Jurnal Harian:** pencatatan dengan foto, target jurnal, validasi/penolakan, dan komentar pembimbing.
- **Laporan & Ekspor:** filter tersimpan, rekap Excel/PDF, arsip tahun ajaran read-only, dan ekspor data.
- **Notifikasi:** notifikasi in-app dan pengiriman ulang notifikasi yang gagal.
- **Halaman Error Khusus:** 403, 404, 419, 429, 500, dan 503 dengan panduan pemulihan.
- **UI Responsif:** mobile-first, mode terang/gelap, dan komponen aksesibel.

---

## Peran Pengguna

| Peran | Tanggung Jawab Utama |
| --- | --- |
| **Admin** | Kelola pengguna, peran, data master, penempatan, penilaian, dokumen, dan audit log |
| **Guru** | Setujui penempatan, monitoring, review absensi & jurnal, penilaian sekolah, terbitkan dokumen |
| **Pembimbing Lapangan** | Monitoring peserta, komentar jurnal, penilaian lapangan |
| **Peserta** | Ajukan penempatan, absensi GPS, ajukan izin, isi jurnal harian |

---

## Instalasi

### Kebutuhan Sistem

- PHP 8.3+ dengan ekstensi standar Laravel (termasuk `gd`, `intl`, `zip`, `pdo_mysql`)
- Composer 2
- Node.js 20+ dan npm
- MySQL 8 atau MariaDB
- HTTPS pada lingkungan produksi (diperlukan untuk geolocation absensi)

### Kloning & pasang dependensi

```bash
git clone https://github.com/rry69/e-pkl.git
cd e-pkl

composer install
npm install
cp .env.example .env
php artisan key:generate
```

Sesuaikan koneksi database di `.env`, lalu buat database:

```sql
CREATE DATABASE e_pkl CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Jalankan migrasi dan seed:

```bash
php artisan migrate --seed
```

Pada lingkungan `local`, seeder membuat data awal: admin `harry` / `harry123`, tahun ajaran aktif, jurusan, kelas, dan tempat magang demo. Data demo tidak dibuat di lingkungan produksi.

Untuk produksi, buat admin pertama secara interaktif:

```bash
php artisan pkl:admin
```

### Menjalankan aplikasi

Mode pengembangan:

```bash
composer dev
```

Atau jalankan terpisah:

```bash
php artisan serve
npm run dev
```

Build aset produksi:

```bash
npm run build
```

---

## Teknologi

- **Backend:** Laravel 13, Inertia Laravel 3, Laravel Fortify, Spatie Permission, Laravel Excel, DomPDF
- **Frontend:** React 19, Inertia React 3, TypeScript, Tailwind CSS v4, Radix UI, Recharts, Leaflet
- **Database:** MySQL 8 / MariaDB
- **Build:** Vite+ (`vp`), Wayfinder

---

## Pengujian & Pemeriksaan Kode

```bash
php artisan test      # test suite PHP
npx tsc --noEmit      # type check TypeScript
./vendor/bin/pint     # format PHP
npm run build         # build aset produksi
```

---

## Deployment

1. Build aset di lingkungan build: `npm ci && npm run build`.
2. Arahkan document root web server ke direktori `public/`.
3. Salin `.env`, atur `APP_ENV=production`, `APP_DEBUG=false`, kredensial database, dan `APP_URL` HTTPS.
4. Jalankan:

```bash
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

5. Aktifkan scheduler setiap menit:

```cron
* * * * * cd /path/to/e-pkl && php artisan schedule:run >> /dev/null 2>&1
```

Scheduler menjalankan pengiriman ulang notifikasi gagal setiap 15 menit (`pkl:retry-failed-notifications`). Pastikan HTTPS aktif untuk absensi berbasis lokasi.

---

## Struktur Proyek

```text
app/                # Controller, model, request, middleware, provider
bootstrap/          # Konfigurasi aplikasi & penanganan exception
config/             # Konfigurasi Laravel
database/           # Migrasi, seeder, factory
docs/               # PRD, katalog permission, panduan pengujian
lang/               # Pesan terjemahan
public/build/       # Aset hasil build
resources/js/       # Halaman & komponen React/Inertia
resources/views/    # Template Blade & PDF
routes/             # Definisi route web, console, settings
tests/              # Feature & unit test
```

---

## Dokumentasi

- [Dokumentasi Lengkap Sistem](docs/DOKUMENTASI-LENGKAP.md) — panduan komprehensif arsitektur, 52 migrasi database, katalog 37 permission, fungsionalitas end-to-end, formula kalkulasi (Haversine & metrik), seeder, dan deployment
- [PRD e-PKL](docs/PRD-e-PKL.md) — kebutuhan produk dan ruang lingkup
- [Katalog Permission](docs/PERMISSIONS.md) — daftar permission per peran
- [Panduan Pengujian](docs/PANDUAN-PENGUJIAN.md) — skenario pengujian alur autentikasi dan hak akses
- [Kontrak Template Dokumen](docs/superpowers/specs/2026-12-05-document-template-contract.md) — format dokumen PDF
- [Runbook Staging Deployment](docs/staging-deployment.md) — panduan hosting tanpa Redis

---

## Kontribusi

Kontribusi kode, perbaikan dokumentasi, dan pelaporan masalah sangat disambut! Silakan baca [Panduan Kontribusi](CONTRIBUTING.md) untuk mempelajari alur branching, standar kode, dan checklist pengujian sebelum mengajukan Pull Request.

---

## Keamanan

- Login dilindungi rate limiting per akun+IP dan per IP, security headers, serta pencatatan audit autentikasi.
- Otorisasi diperiksa di server melalui permission Spatie; validasi input dilakukan di Form Request.
- Kredensial dan konfigurasi sensitif disimpan di `.env` dan tidak di-commit.
- Laporkan celah keamanan secara privat melalui fitur Security Advisory di GitHub.

---

## Lisensi

Dirilis di bawah lisensi [MIT](https://opensource.org/licenses/MIT).
