# e-PKL

Sistem manajemen Praktik Kerja Lapangan (PKL) untuk satu SMK. Requirement lengkap ada di [docs/PRD-e-PKL.md](docs/PRD-e-PKL.md).

Web responsif (mobile-first), Laravel 13 + Inertia 3 + React 19 + TypeScript + Tailwind CSS v4, MySQL.

## Status Pengembangan

- [x] **Fase 1.1 — Fondasi Autentikasi & RBAC**: Selesai & Terverifikasi (login username, peran dinamis, Kokonut UI hold-to-delete user & role, banner emerald password sementara, CLI `php artisan pkl:admin`, 52 test lulus).
- [x] **Fase 1.2 — Data Master Peserta & Tahun Ajaran**: Selesai & Terverifikasi (Tahun ajaran aktif/riwayat, master kelas & jurusan terpisah, CRUD peserta dengan akun otomatis, import spreadsheet Excel per baris atomik & laporan kegagalan, Kokonut UI StatusBadge & SmoothSwitch, 97 test lulus).
- [x] **Fase 1.3a — Master Tempat Magang**: Selesai & Terverifikasi (CRUD DUDI, kuota, koordinat, radius absensi, status aktif, peta Leaflet, pencarian lokasi, permission, dan validasi; verifikasi browser 4 Desember 2026).
- [x] **Fase 1.3b — Penempatan**: Selesai & Terverifikasi (pengajuan peserta/staf, kuota otoritatif, approval/reject guru, pembimbing lapangan per tempat, withdraw, penyelesaian, koreksi admin, histori, dan UI `/placements` serta `/my-placement`; 130 test lulus, verifikasi browser 4 Desember 2026 dengan konsol bersih).
- [x] **Fase 1.4 - Absensi GPS & Jurnal Harian**: Check-in/out radius, izin & koreksi, validasi jurnal harian, dashboard monitoring, pengaturan operasional, notifikasi in-app, ekspor rekap `.xlsx`, dan target jurnal per penempatan: selesai & terverifikasi otomatis.
- [x] **Fase 1.5 / 2A - Penilaian, Laporan & Arsip**: Penilaian dua komponen berbobot 60/40 dengan audit, laporan lanjutan, arsip tahun ajaran read-only ber-audit, dan permission terkait.
- [ ] **Fase 2B - Dokumen PDF**: Surat, keterangan selesai, dan sertifikat menunggu template resmi sekolah (lihat `docs/superpowers/specs/2026-12-05-document-template-contract.md`).

## Prasyarat

- PHP 8.4 (lokal: Laragon `C:\laragon\bin\php\php-8.4.28-Win32-vs17-x64`)
- Composer 2
- Node.js + npm (hanya untuk membangun aset di lokal)
- MySQL 8 / MariaDB, database `e_pkl`

## Setup lokal

```powershell
composer install
npm install
copy .env.example .env
php artisan key:generate
php artisan migrate --seed
```

Pastikan `.env` mengarah ke MySQL (`DB_DATABASE=e_pkl`). Buat database bila belum ada:

```sql
CREATE DATABASE e_pkl CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## Menjalankan

```powershell
start.bat        # build aset lalu jalankan server di http://127.0.0.1:8000
start.bat serve  # lewati build (aset tidak berubah)
```

Mode pengembangan dengan hot reload:

```powershell
php artisan serve
npm run dev
```

`start.bat` sudah menambahkan PHP 8.4 Laragon ke PATH. Di terminal biasa, awali perintah `php`/`composer` dengan PATH tersebut bila tidak dikenali.

Pada environment `local`, `migrate --seed` juga membuat data awal: admin `harry` / `harry123`,
tahun ajaran aktif, 3 jurusan, 9 kelas, dan 3 tempat magang demo. Data demo ini tidak dibuat di
production. Untuk production, buat admin pertama secara interaktif:

```powershell
php artisan pkl:admin
```

Perintah ini meminta nama, username, email opsional, dan password, lalu memberi peran `admin`.
Admin dapat menambah akun staf lain dari menu Pengguna dan mengatur peran dari menu Peran & Hak
Akses. Detail katalog permission ada di [docs/PERMISSIONS.md](docs/PERMISSIONS.md).
Panduan langkah demi langkah untuk menguji seluruh alur autentikasi dan hak akses ada di [docs/PANDUAN-PENGUJIAN.md](docs/PANDUAN-PENGUJIAN.md).

## Build aset

```powershell
npm run build
```

Hasilnya di `public/build` dan **wajib di-commit**: hosting cPanel tidak menjalankan Node.

## Deploy cPanel (ringkas)

1. Build aset di lokal, commit `public/build`.
2. Upload repo, arahkan document root ke `public/`.
3. Salin `.env`, set `APP_ENV=production`, `APP_DEBUG=false`, kredensial DB, `APP_URL` HTTPS.
4. `php artisan migrate --force` lalu `php artisan config:cache`.
5. Aktifkan cron untuk `php artisan schedule:run` tiap menit.
6. HTTPS wajib aktif — geolocation browser hanya berjalan di HTTPS.
