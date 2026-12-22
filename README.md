# e-PKL

**Bahasa Indonesia** | [English](README.en.md)

Sistem manajemen **Praktik Kerja Lapangan (PKL)** untuk SMK — mengelola peserta, tempat magang, penempatan, absensi berbasis lokasi, jurnal harian, penilaian, hingga penerbitan dokumen resmi dalam satu aplikasi.

![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![Inertia](https://img.shields.io/badge/Inertia-3-9553E9?logo=inertia&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)

## Tampilan Antarmuka

|         Dashboard Analitik & Monitoring          |              Manajemen Penempatan PKL              |
| :----------------------------------------------: | :------------------------------------------------: |
| ![Dashboard PKL](docs/screenshots/dashboard.png) | ![Penempatan PKL](docs/screenshots/penempatan.png) |
|       **Review Absensi & Pengajuan Izin**        |            **Penilaian Rubrik Terpadu**            |
| ![Review Absensi](docs/screenshots/absensi.png)  |  ![Penilaian PKL](docs/screenshots/penilaian.png)  |
|    **Penerbitan Dokumen Resmi & Sertifikat**     |         **Log Aktivitas & Audit Keamanan**         |
|   ![Dokumen PKL](docs/screenshots/dokumen.png)   |   ![Audit Log](docs/screenshots/audit-logs.png)    |

## Fitur

- **Autentikasi & Hak Akses** — login berbasis username, passkey, verifikasi dua faktor, rate limiting dua lapis, security headers, dan manajemen peran dinamis dengan Spatie Permission.
- **Dashboard Analitik** — ringkasan metrik, Action Center, dan monitoring peserta per peran.
- **Data Master** — tahun ajaran aktif/arsip, jurusan, kelas, peserta didik dengan akun otomatis, serta import Excel per baris dengan laporan kegagalan.
- **Tempat Magang (DUDI)** — CRUD, kuota, koordinat, radius absensi, peta Leaflet, dan pencarian lokasi.
- **Penempatan PKL** — pengajuan peserta, persetujuan guru, kuota otoritatif, pembimbing lapangan, penarikan, penyelesaian, dan koreksi admin.
- **Absensi GPS & Izin** — check-in/check-out dalam radius, pengajuan izin, koreksi absensi, dan alur persetujuan.
- **Jurnal Harian** — pencatatan dengan foto, target jurnal, validasi/penolakan, dan komentar pembimbing.
- **Penilaian Rubrik** — dua komponen berbobot 60/40 (pembimbing lapangan dan guru) dengan empat aspek: kedisiplinan, keterampilan, tanggung jawab, dan sikap; koreksi resmi admin tercatat di audit.
- **Laporan & Ekspor** — filter tersimpan, rekap Excel/PDF, arsip tahun ajaran read-only, dan ekspor data.
- **Dokumen PDF** — surat pengantar, keterangan selesai, dan sertifikat dengan snapshot nilai final serta penerbitan ulang.
- **Audit Log & Notifikasi** — pencatatan aktivitas penting, notifikasi in-app, dan pengiriman ulang notifikasi yang gagal.
- **Halaman Error Khusus** — 403, 404, 419, 429, 500, dan 503 dengan panduan pemulihan.
- **UI Responsif** — mobile-first, mode terang/gelap, dan komponen aksesibel.

## Peran Pengguna

| Peran                   | Tanggung Jawab Utama                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| **Admin**               | Kelola pengguna, peran, data master, penempatan, penilaian, dokumen, dan audit log            |
| **Guru**                | Setujui penempatan, monitoring, review absensi & jurnal, penilaian sekolah, terbitkan dokumen |
| **Pembimbing Lapangan** | Monitoring peserta, komentar jurnal, penilaian lapangan                                       |
| **Peserta**             | Ajukan penempatan, absensi GPS, ajukan izin, isi jurnal harian                                |

## Teknologi

- **Backend:** Laravel 13, Inertia Laravel 3, Laravel Fortify, Spatie Permission, Laravel Excel, DomPDF
- **Frontend:** React 19, Inertia React 3, TypeScript, Tailwind CSS v4, Radix UI, Recharts, Leaflet
- **Database:** MySQL 8 / MariaDB
- **Build:** Vite+ (`vp`), Wayfinder

## Kebutuhan Sistem

- PHP 8.3+ dengan ekstensi standar Laravel (termasuk `gd`, `intl`, `zip`, `pdo_mysql`)
- Composer 2
- Node.js 20+ dan npm
- MySQL 8 atau MariaDB
- HTTPS pada lingkungan produksi (diperlukan untuk geolocation absensi)

## Instalasi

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

## Menjalankan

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

## Pengujian & Pemeriksaan Kode

```bash
php artisan test      # test suite PHP
npx tsc --noEmit      # type check TypeScript
./vendor/bin/pint     # format PHP
npm run build         # build aset produksi
```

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

## Dokumentasi

- [PRD e-PKL](docs/PRD-e-PKL.md) — kebutuhan produk dan ruang lingkup
- [Katalog Permission](docs/PERMISSIONS.md) — daftar permission per peran
- [Panduan Pengujian](docs/PANDUAN-PENGUJIAN.md) — skenario pengujian alur autentikasi dan hak akses
- [Kontrak Template Dokumen](docs/superpowers/specs/2026-12-05-document-template-contract.md) — format dokumen PDF

## Kontribusi

Kontribusi kode, perbaikan dokumentasi, dan pelaporan masalah sangat disambut! Silakan baca [Panduan Kontribusi](CONTRIBUTING.md) untuk mempelajari alur branching, standar kode, dan checklist pengujian sebelum mengajukan Pull Request.

## Keamanan

- Login dilindungi rate limiting per akun+IP dan per IP, security headers, serta pencatatan audit autentikasi.
- Otorisasi diperiksa di server melalui permission Spatie; validasi input dilakukan di Form Request.
- Kredensial dan konfigurasi sensitif disimpan di `.env` dan tidak di-commit.
- Laporkan celah keamanan secara privat melalui fitur Security Advisory di GitHub.

## Lisensi

Dirilis di bawah lisensi [MIT](https://opensource.org/licenses/MIT).
