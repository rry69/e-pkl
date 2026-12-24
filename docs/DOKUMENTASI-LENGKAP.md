# DOKUMENTASI SISTEM LENGKAP: e-PKL
**Sistem Manajemen Praktik Kerja Lapangan (PKL) Sekolah Menengah Kejuruan (SMK)**
*Versi Dokumen: 1.0 (Komprehensif) — Desember 2026*

---

## DAFTAR ISI
1. [Ringkasan Eksekutif & Identitas Proyek](#1-ringkasan-eksekutif--identitas-proyek)
2. [Arsitektur Sistem & Spesifikasi Teknologi](#2-arsitektur-sistem--spesifikasi-teknologi)
3. [Struktur Direktori & Penjelasan Kode](#3-struktur-direktori--penjelasan-kode)
4. [Instalasi, Konfigurasi Lingkungan, & Seeder](#4-instalasi-konfigurasi-lingkungan--seeder)
5. [Skema Database & Pemodelan Data (Data Model)](#5-skema-database--pemodelan-data)
6. [Autentikasi, Keamanan, & Katalog Hak Akses (RBAC)](#6-autentikasi-keamanan--katalog-hak-akses-rbac)
7. [Fungsionalitas & Modul Sistem End-to-End](#7-fungsionalitas--modul-sistem-end-to-end)
   - 7.1 Modul Manajemen Pengguna & Peran
   - 7.2 Modul Master Data (Tahun Ajaran, Kelas, Jurusan, Siswa & DUDI)
   - 7.3 Modul Penempatan PKL (Placement Lifecycle)
   - 7.4 Modul Presensi & Geolokasi GPS
   - 7.5 Modul Jurnal Harian & Review Pembimbing
   - 7.6 Modul Monitoring & Analisis Perkembangan Siswa
   - 7.7 Modul Penilaian Dua Komponen Berbobot
   - 7.8 Modul Penerbitan Dokumen Resmi & Sertifikat
   - 7.9 Modul Laporan, Ekspor Data, & Filter Tersimpan
   - 7.10 Modul Audit Trail & Notifikasi Sistem
   - 7.11 Modul Pengaturan Sistem (PklSettings)
8. [Kontrak Algoritma & Formula Perhitungan](#8-kontrak-algoritma--formula-perhitungan)
9. [Standar Desain UI/UX & Frontend Architecture](#9-standar-desain-uiux--frontend-architecture)
10. [Panduan Pengujian & Quality Assurance](#10-panduan-pengujian--quality-assurance)
11. [Panduan Deployment & Operasional Server](#11-panduan-deployment--operasional-server)

---

## 1. RINGKASAN EKSEKUTIF & IDENTITAS PROYEK

### 1.1 Deskripsi Produk
**e-PKL** adalah sistem manajemen Praktik Kerja Lapangan (PKL) terpadu berbasis web yang dirancang khusus untuk institusi Sekolah Menengah Kejuruan (SMK). Aplikasi ini mengintegrasikan seluruh tahapan PKL mulai dari pendataan peserta dan mitra DUDI (Dunia Usaha & Dunia Industri), pengajuan penempatan mandiri, presensi harian geofencing berbasis GPS, pencatatan jurnal kegiatan harian bersertakan foto bukti, validasi real-time oleh guru pembimbing dan pembimbing lapangan, pemantauan status kehadiran efektif (activity rings), penilaian berbobot dua komponen (sekolah & lapangan), hingga penerbitan otomatis dokumen legalitas PKL (Surat Pengantar, Surat Keterangan Selesai, dan Sertifikat Berpredikat).

### 1.2 Masalah yang Diselesaikan
Sebelum adanya sistem terpusat e-PKL, pelaksanaan PKL menghadapi berbagai kendala:
1. **Keterlambatan Deteksi Masalah:** Guru pembimbing sering baru mengetahui siswa tidak hadir atau tidak beraktivitas setelah periode PKL berakhir.
2. **Beban Rekapitulasi Manual:** Rekapitulasi kehadiran dan logbook manual via WhatsApp atau kertas memakan waktu berhari-hari dan rawan manipulasi.
3. **Validasi Lokasi Lemah:** Sulit membuktikan keberadaan siswa di lokasi magang yang telah disepakati.
4. **Penilaian Subjektif & Dokumen Lambat:** Penilaian sering tidak memiliki data pendukung harian, serta proses penerbitan sertifikat membutuhkan pengetikan manual berulang kali.

### 1.3 Sasaran & Metrik Kinerja Kunci (KPI)
- **Kepatuhan Presensi:** Target ≥ 90% siswa check-in tepat waktu pada hari kerja efektif.
- **Validasi Jurnal Responsif:** Target ≥ 80% jurnal harian tervalidasi oleh pembimbing dalam rentang 2×24 jam.
- **Efisiensi Rekap:** Pembuatan rekapitulasi akhir periode dipangkas dari hitungan hari menjadi < 10 menit (otomatis via ekspor Excel/PDF).
- **Integritas Data:** Toleransi kehilangan data kehadiran/jurnal adalah 0%.

---

## 2. ARSITEKTUR SISTEM & SPESIFIKASI TEKNOLOGI

Aplikasi e-PKL dibangun menggunakan arsitektur monolit modern **Single Page Application (SPA)** dengan pendekatan server-driven routing melalui Inertia.js.

### 2.1 Backend Stack
- **Framework:** Laravel 13.x (PHP 8.3+)
- **Routing & Adapter:** Inertia.js Laravel Adapter v3.x
- **Autentikasi & Keamanan:**
  - Laravel Fortify v1.37+ (Two-Factor Authentication TOTP, Password Hashing Argon2id/Bcrypt)
  - `@laravel/passkeys` v0.2+ (WebAuthn / FIDO2 Hardware Keys / Biometric Login)
- **Role & Permission Management:** Spatie Laravel Permission v8.5
- **Generator Dokumen:**
  - `spatie/laravel-pdf` v2.14 & `dompdf/dompdf` v3.1 untuk rendering dokumen legal PDF
  - `maatwebsite/excel` v4.0 untuk ekspor workbook Excel multi-sheet
- **Query & Cache:**
  - Database Session & Cache Engine (mendukung Flexible cache locking tanpa Redis)
  - Database Queue Driver

### 2.2 Frontend Stack
- **Library UI:** React 19 (TypeScript 5.7+)
- **Tooling & Build:** Vite 6 / Vite-Plus Core (`@voidzero-dev/vite-plus-core`)
- **Styling:** Tailwind CSS v4.x (`@tailwindcss/vite`)
- **Komponen Primitif:** Radix UI Primitives (Dialog, Popover, Dropdown, Collapsible, Progress, Tooltip, Navigation, dll.)
- **Komponen Interaktif Khusus:**
  - Kokonut UI: Komponen presisi seperti `HoldButton` (hold-to-delete), `LiquidGauge`, `SpendingRing`, `AppleActivityCard`, `StatusBadge`
  - Animata: Mikrointeraksi teks dan tombol
- **Ikonografi:** Lucide React (`lucide-react`) & Iconoir React (`iconoir-react`)
- **Peta & Geofencing:** Leaflet v1.9 + `@types/leaflet`
- **Visualisasi & Grafik:** Recharts v3.11
- **Notifikasi Toast:** Sonner v2.0
- **Animasi:** Motion v14.x (`motion`)

---

## 3. STRUKTUR DIREKTORI & PENJELASAN KODE

```
manajemen-magang-pkl/
├── app/
│   ├── Actions/              # Logika domain terisolasi (misal: Students\CreateStudent)
│   ├── Concerns/             # Trait reusable antar model/controller
│   ├── Console/Commands/     # Artisan commands kustom (misal: daily reminders)
│   ├── Enums/                # PHP 8.1+ Enums tipe-aman untuk seluruh status sistem
│   ├── Exports/              # Kelas Maatwebsite Excel (AttendanceExport, JournalExport, RecapWorkbookExport)
│   ├── Http/
│   │   ├── Controllers/      # Controller pembagi request Inertia & API
│   │   ├── Middleware/       # Middleware autentikasi, verifikasi password, permission
│   │   └── Requests/         # FormRequest terisolasi untuk validasi data input
│   ├── Imports/              # Import Excel/CSV peserta (StudentsImport)
│   ├── Models/               # Eloquent Models & relasi database
│   ├── Notifications/        # Notifikasi sistem via in-app database outbox
│   ├── Providers/            # Service providers Laravel
│   └── Support/              # Utilitas murni & domain engines:
│       ├── ArchiveGuard.php           # Proteksi tahun ajaran terarsip
│       ├── AssessmentCalculator.php  # Formula kalkulasi nilai berbobot
│       ├── AssessmentRubric.php      # Definisi aspek rubrik penilaian
│       ├── AttendanceDay.php         # Penentuan jatuh tempo hari kerja & cuti
│       ├── AttendanceRequestService.php # Validasi pengajuan izin & koreksi
│       ├── DashboardCacheVersion.php # Pengendali invalidasi cache analitik
│       ├── DocumentService.php       # Generator nomor & PDF surat/sertifikat
│       ├── Geo.php                   # Kalkulasi jarak geospasial Haversine
│       ├── JournalProgress.php       # Hitungan progres jurnal terhadap target
│       ├── Notifier.php              # Dispatcher notifikasi peran penerima
│       ├── ParticipantDevelopment.php# Analisis tren mingguan & at-risk
│       ├── ParticipantProgress.php   # Perhitungan persentase kehadiran efektif
│       ├── PklSettings.php           # Singleton konfigurasi operasional dinamis
│       └── RecapExportData.php       # Pengolah dataset laporan komprehensif
├── config/                   # File konfigurasi (pkl.php, fortify.php, permission.php, dll.)
├── database/
│   ├── factories/            # Model factories untuk testing & seeding
│   ├── migrations/           # 52 file migrasi skema database
│   └── seeders/              # Seeder default & simulasi pengujian
├── docs/                     # Dokumentasi arsitektur, PRD, permission, & runbook
├── public/                   # Asset publik & build output
├── resources/
│   ├── css/                  # Entrypoint Tailwind CSS v4
│   ├── js/
│   │   ├── components/       # Komponen UI (animata, dashboard, kokonutui, ui)
│   │   ├── hooks/            # Custom React hooks
│   │   ├── layouts/          # Layout template (AppShell, AuthLayout)
│   │   ├── pages/            # Halaman Inertia (dashboard, attendance, journals, dll.)
│   │   └── types/            # TypeScript interface & type definitions
│   └── views/                # Blade root template (app.blade.php) & PDF template
├── routes/
│   ├── console.php           # CLI & scheduled tasks
│   ├── settings.php          # Rute pengaturan profil, password, 2FA
│   └── web.php               # Seluruh rute aplikasi terlindungi RBAC
└── tests/
    ├── Feature/              # Pengujian integrasi modul (37 file pengujian)
    └── Unit/                 # Pengujian unit fungsi kalkulasi
```

---

## 4. INSTALASI, KONFIGURASI LINGKUNGAN, & SEEDER

### 4.1 Prasyarat Sistem
- PHP ≥ 8.3 dengan ekstensi: `pdo_mysql` / `pdo_sqlite`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `bcmath`, `fileinfo`, `gd`
- Composer ≥ 2.6
- Node.js ≥ 20.x dan npm / pnpm
- Web Server (Apache / Nginx / LiteSpeed) atau PHP CLI bawaan

### 4.2 Langkah Instalasi di Lingkungan Lokal
```bash
# 1. Kloning atau arahkan ke direktori proyek
cd D:/Project/manajemen-magang-pkl

# 2. Instal dependensi PHP
composer install

# 3. Buat file .env dari template
copy .env.example .env

# 4. Generate Application Encryption Key
php artisan key:generate

# 5. Jalankan migrasi database
php artisan migrate

# 6. Jalankan seeder dasar peran dan izin
php artisan db:seed --class=RolePermissionSeeder

# 7. (Opsional) Jalankan data demonstrasi lokal
php artisan db:seed --class=LocalDataSeeder

# 8. Hubungkan storage symlink
php artisan storage:link

# 9. Instal dependensi frontend & build aset
npm install
npm run build

# 10. Jalankan development server
php artisan serve
# Pada terminal terpisah (untuk hot-reload frontend jika perlu dev):
npm run dev
```

### 4.3 Kredensial Pengguna Bawaan (Default Seeder)

#### A. Akun Demonstrasi (`LocalDataSeeder`)
- **Admin Utama:**
  - Username: `harry`
  - Password: `harry123`
  - Role: `admin`

#### B. Akun Skenario Pengujian Standar (`ManualTestSeeder`)
Untuk pengujian komprehensif seluruh alur, jalankan:
`php artisan db:seed --class=ManualTestSeeder`
Semua akun pengujian di bawah menggunakan kata sandi seragam: **`Uji12345!`**

| Username | Nama Lengkap | Peran (Role) | Keterangan Uji |
|---|---|---|---|
| `uji.admin` | Admin Uji | `admin` | Koordinator PKL, akses penuh seluruh modul |
| `uji.guru` | Guru Uji Rina | `guru` | Guru Pembimbing (membina Ayu & Bima) |
| `uji.pembimbing` | Pembimbing Uji Andi | `pembimbing_lapangan` | Mentor DUDI di PT Uji Nusantara (Ayu) |
| `uji.pembimbing2` | Pembimbing Uji Bayu | `pembimbing_lapangan` | Mentor DUDI di CV Uji Kreatif (Bima) |
| `uji.ayu` | Ayu Lestari | `peserta` | Siswa aktif (XI AKL) di PT Uji Nusantara |
| `uji.bima` | Bima Saputra | `peserta` | Siswa aktif (XI TKJ) di CV Uji Kreatif |
| `uji.citra` | Citra Dewi | `peserta` | Siswa tahun lampau (2025/2026 terarsip) |

---

## 5. SKEMA DATABASE & PEMODELAN DATA

Sistem memiliki 52 migrasi terstruktur dengan integritas referensial dan audit trail yang ketat.

### 5.1 Entitas Inti & Relasi Antar-Tabel
1. **`users`:** Menyimpan akun otentikasi (username, password, name, email, phone, is_active, must_change_password, place_id, two_factor, passkeys).
   - Relasi: Memiliki satu `student`, dimiliki oleh satu `place` (khusus pembimbing lapangan), memiliki banyak roles via `model_has_roles`.
2. **`academic_years`:** Tahun ajaran operasional (name, start_date, end_date, is_active, archived_at, archived_by).
3. **`majors` & `classrooms`:** Master data kompetensi keahlian dan rombel kelas.
4. **`students`:** Profil spesifik peserta didik (user_id, academic_year_id, classroom_id, major_id, nisn, nis, name, gender, phone).
5. **`places`:** Master DUDI mitra (name, address, latitude, longitude, radius_m, quota, contact_name, phone, is_active).
6. **`placements`:** Hubungan penempatan peserta pada tempat magang (student_id, place_id, academic_year_id, teacher_id, supervisor_id, status, start_date, end_date).
7. **`attendances`:** Presensi harian per penempatan (placement_id, date, check_in_at, check_in_lat, check_in_lng, check_in_distance, check_in_accuracy, check_in_status, check_out_at, source).
8. **`attendance_corrections`:** Pengajuan koreksi jika presensi terkendala (placement_id, attendance_id, date, requested_status, reason, attachment_path, status, decided_by, decided_at, rejection_note).
9. **`leaves`:** Pengajuan izin / sakit (placement_id, start_date, end_date, type, reason, attachment_path, status, decided_by, decided_at, rejection_note).
10. **`journals`:** Catatan aktivitas harian siswa (placement_id, date, title, description, photos [JSON array], status, review_note, reviewed_by, reviewed_at, rejection_note).
11. **`journal_comments`:** Komentar interaktif antara guru/mentor dan siswa pada jurnal tertentu.
12. **`journal_targets`:** Override target jumlah jurnal untuk penempatan spesifik.
13. **`assessments`:** Penilaian dua komponen (placement_id, component ['sekolah', 'lapangan'], name, weight, score, aspects [JSON], note, status ['draft', 'final'], finalized_at).
14. **`assessment_audits` & `assessment_weight_audits`:** Jejak audit perubahan nilai dan modifikasi bobot penilaian.
15. **`documents`:** Catatan penerbitan dokumen resmi (placement_id, academic_year_id, type ['surat_pengantar', 'surat_selesai', 'sertifikat'], number, sequence, version, reissued_from_id, issued_at, issued_by, file_path, metadata [JSON]).
16. **`document_audits`:** Riwayat pembatalan/penerbitan ulang dokumen resmi.
17. **`settings`:** Key-value store dinamis pengaturan operasional sistem.
18. **`master_data_audits`:** Catatan audit modifikasi entitas master.
19. **`notification_outboxes`:** Antrean dan riwayat notifikasi internal aplikasi.

---

## 6. AUTENTIKASI, KEAMANAN, & KATALOG HAK AKSES (RBAC)

### 6.1 Arsitektur Hak Akses
Sistem menggunakan modul **Spatie Laravel Permission** dengan enum terpusat pada `App\Enums\Permission`. Terdapat 4 peran bawaan yang memiliki boundary wewenang yang tegas:

1. **Admin / Koordinator PKL (`admin`):**
   - Memegang seluruh permission sistem.
   - Mengelola master data, akun pengguna, peran, penerbitan dokumen, pengaturan jam kerja/geofence, serta arsip tahun ajaran.
2. **Guru Pembimbing (`guru`):**
   - Menangani siswa bimbingan (assigned placements).
   - Memvalidasi jurnal, memutuskan pengajuan izin/koreksi absensi, mengisi nilai komponen sekolah, serta memantau perkembangan harian siswa binaan.
3. **Pembimbing Lapangan (`pembimbing_lapangan`):**
   - Terikat pada satu institusi DUDI (`place_id`).
   - Melihat siswa yang magang di perusahaannya, membaca dan mengomentari jurnal, serta mengisi penilaian komponen lapangan.
4. **Peserta / Siswa (`peserta`):**
   - Mengajukan tempat PKL mandiri, melakukan check-in/out GPS, menulis jurnal harian, mengajukan izin dan koreksi, serta melihat capaian progres pribadi.

### 6.2 Katalog Lengkap 37 Permission Sistem
| No | Kode Permission | Grup | Deskripsi Wewenang |
|---|---|---|---|
| 1 | `dashboard.view_all` | Dashboard | Melihat analitik dan ringkasan seluruh sekolah |
| 2 | `dashboard.view_assigned` | Dashboard | Melihat ringkasan siswa binaan pembimbing |
| 3 | `dashboard.view_own` | Dashboard | Melihat ringkasan progres mandiri siswa |
| 4 | `users.view` | Pengguna | Mengakses daftar pengguna sistem |
| 5 | `users.manage` | Pengguna | Menambah, mengedit, menonaktifkan, dan mereset sandi pengguna |
| 6 | `roles.view` | Peran & Hak Akses | Mengakses daftar peran |
| 7 | `roles.manage` | Peran & Hak Akses | Membuat, mengubah, dan menghapus peran serta matriks izin |
| 8 | `security.two_factor` | Keamanan | Mengelola Two-Factor Auth (2FA) dan hardware Passkeys |
| 9 | `academic_years.view` | Tahun Ajaran | Melihat riwayat tahun ajaran |
| 10 | `academic_years.manage` | Tahun Ajaran | Membuat, mengaktifkan, mengarsipkan, dan membuka kembali tahun ajaran |
| 11 | `students.view` | Peserta | Melihat direktori data siswa |
| 12 | `students.manage` | Peserta | Menambah, menyunting, menghapus, serta import data siswa via Excel/CSV |
| 13 | `classes.view` | Data Master | Melihat daftar kelas |
| 14 | `classes.manage` | Data Master | Mengelola (tambah, edit, hapus) data rombel kelas |
| 15 | `majors.view` | Data Master | Melihat daftar kompetensi keahlian/jurusan |
| 16 | `majors.manage` | Data Master | Mengelola data jurusan |
| 17 | `places.view` | Tempat Magang | Melihat daftar mitra DUDI beserta kuota dan lokasinya |
| 18 | `places.manage` | Tempat Magang | Mengelola mitra DUDI, titik koordinat peta, dan radius geofence |
| 19 | `placements.apply` | Penempatan | Siswa mengajukan tempat PKL dan menarik pengajuan mandiri |
| 20 | `placements.view` | Penempatan | Melihat daftar riwayat penempatan |
| 21 | `placements.approve` | Penempatan | Menyetujui atau menolak usulan penempatan dan menandai selesai |
| 22 | `placements.manage` | Penempatan | Menugaskan guru pembimbing dan mentor DUDI pada penempatan |
| 23 | `attendance.check` | Absensi | Melakukan check-in/out GPS, mengajukan izin, dan mengajukan koreksi |
| 24 | `attendance.view` | Absensi | Melihat rekap dan daftar tinjauan absensi |
| 25 | `attendance.decide` | Absensi | Menyetujui atau menolak permohonan izin dan koreksi absensi |
| 26 | `journals.write` | Jurnal | Menulis, memperbarui, dan menghapus draf jurnal kegiatan harian |
| 27 | `journals.review` | Jurnal | Memvalidasi atau menolak jurnal siswa bimbingan |
| 28 | `journals.comment` | Jurnal | Memberikan umpan balik atau bimbingan pada jurnal siswa |
| 29 | `monitoring.view` | Monitoring | Mengakses tabel monitoring kehadiran real-time & matriks risiko |
| 30 | `settings.manage` | Pengaturan | Mengubah konfigurasi operasional (jam kerja, hari libur, toleransi GPS) |
| 31 | `exports.view` | Ekspor & Laporan | Mengunduh file ekspor Excel dan PDF rekap |
| 32 | `reports.view` | Ekspor & Laporan | Mengakses laporan performa komprehensif & arsip tahunan |
| 33 | `journal_targets.manage` | Jurnal | Menentukan kuota target jurnal khusus per penempatan |
| 34 | `assessments.manage` | Penilaian | Mengelola bobot penilaian dan koreksi darurat nilai final |
| 35 | `assessments.field` | Penilaian | Memasukkan nilai aspek lapangan oleh pembimbing DUDI |
| 36 | `assessments.school` | Penilaian | Memasukkan nilai aspek sekolah oleh guru pembimbing |
| 37 | `documents.view` | Dokumen PKL | Mengakses dan mengunduh berkas surat resmi & sertifikat |
| 38 | `documents.manage` | Dokumen PKL | Menerbitkan dan menerbitkan ulang (re-issue) dokumen resmi |
| 39 | `audit_logs.view` | Keamanan | Memeriksa catatan log aktivitas penting sistem |

---

## 7. FUNGSIONALITAS & MODUL SISTEM END-TO-END

### 7.1 Modul Manajemen Pengguna & Peran
- Mengelola kredensial seluruh civitas PKL dengan opsi username unik (bisa berupa NISN/NIP) tanpa ketergantungan email.
- Menyediakan tombol penghapusan aman **Hold-to-Delete** (`HoldButton`) untuk mencegah penghapusan akun atau peran secara tidak sengaja.
- Dilengkapi sistem proteksi bawaan: pengguna tidak dapat menghapus akun miliknya sendiri, dan akun berstatus `admin` terlindungi dari de-aktivasi massal.
- Mendukung fitur reset kata sandi langsung dengan dialog kredensial instan yang menampilkan password sementara secara jelas.

### 7.2 Modul Master Data
- **Tahun Ajaran:** Mendukung status aktif tunggal. Ketika tahun ajaran diarsipkan (`archived_at`), seluruh data penempatan, absensi, jurnal, dan nilai di tahun tersebut terkunci otomatis (`ArchiveGuard`) menjadi mode baca-saja (*read-only*).
- **Import Siswa Massal:** Tersedia fitur import berbasis spreadsheet (Excel / CSV) dengan validasi baris, pendeteksian NISN ganda, pembuatan akun pengguna secara otomatis, serta template standar yang dapat diunduh langsung.
- **Tempat Magang (DUDI):** Pengaturan titik koordinat Latitude/Longitude interaktif menggunakan peta Leaflet OSM, penetapan batas toleransi radius (default: 100 meter), batas kuota peserta, dan penanggung jawab industri.

### 7.3 Modul Penempatan PKL (Placement Lifecycle)
Siklus status penempatan (`PlacementStatus`):
`Diajukan (Pending)` ➔ `Aktif (Active)` ➔ `Selesai (Completed)`
*(Dapat beralih ke `Ditolak` atau `Ditarik` saat masih tahap pengajuan).*
- **Pengajuan Mandiri:** Siswa dapat memilih tempat magang yang masih memiliki sisa kuota, menentukan tanggal mulai dan selesai.
- **Persetujuan & Plotting:** Koordinator menyetujui pengajuan, menugaskan Guru Pembimbing dari daftar staf pengajar sekolah, serta menugaskan Pembimbing Lapangan dari akun mitra DUDI terkait.
- **Penyelesaian Periode:** Koordinator menandai penempatan selesai ketika masa PKL telah tuntas dan evaluasi penilaian telah lengkap.

### 7.4 Modul Presensi & Geolokasi GPS
- **Pencatatan Presensi:** Siswa menekan tombol Check-In / Check-Out di aplikasi browser ponsel. Sistem memanfaatkan API Geolocation HTML5 dengan verifikasi akurasi GPS:
  - Jika akurasi perangkat > `pkl_max_accuracy_m` (default: 100m), sistem menolak presensi demi mencegah pemalsuan lokasi (*mock locations*).
  - Jarak titik siswa ke koordinat kantor dihitung otomatis menggunakan **Formula Haversine**.
- **Klasifikasi Status Harian:**
  - `Hadir`: Check-in di dalam radius dan sebelum batas toleransi keterlambatan (`work_start` + `late_grace_minutes`).
  - `Terlambat`: Check-in di dalam radius namun melewati batas jam toleransi.
  - `Luar Radius`: Check-in terdeteksi berada di luar batas geofence DUDI.
  - `Perlu Koreksi`: Presensi dengan anomali akurasi sinyal satelit.
- **Izin & Sakit (`Leave`):** Siswa dapat mengajukan izin atau sakit dengan mengunggah berkas surat dokter/keterangan resmi (maksimal 5 MB). Pengajuan diverifikasi oleh Guru Pembimbing.
- **Koreksi Presensi (`AttendanceCorrection`):** Fitur pengajuan perbaikan jika siswa lupa check-out atau terkendala kendala teknis jaringan di lokasi magang.

### 7.5 Modul Jurnal Harian & Review Pembimbing
- Siswa mencatat ringkasan pekerjaan harian: judul kegiatan, deskripsi detail, serta mengunggah hingga **3 foto dokumentasi kegiatan** (JPEG/PNG).
- Pembimbing (Guru atau Mentor Lapangan) dapat meninjau jurnal dengan status:
  - `Menunggu`: Baru dikirimkan siswa.
  - `Divalidasi`: Disetujui oleh pembimbing dan masuk ke akumulasi target pemenuhan jurnal.
  - `Ditolak`: Ditolak dengan menyertakan catatan perbaikan (*rejection note*). Siswa dapat merevisi draf jurnal tersebut.
- Fitur kolom komentar interaktif dua arah antara siswa dan pembimbing pada setiap jurnal.

### 7.6 Modul Monitoring & Analisis Perkembangan Siswa
- **Visualisasi Activity Rings:** Cincin progres kehadiran interaktif berbasis SVG (`AppleActivityCard` & `SpendingRing`) yang mengukur persentase hari kehadiran efektif terhadap target hari kerja operasional.
- **Analisis Tren Mingguan:** Menganalisis stabilitas performa siswa selama dua minggu kerja tuntas terakhir:
  - `Naik`: Peningkatan performa > +5 poin persentase.
  - `Stabil`: Perubahan berada dalam rentang toleransi ±5 poin persentase.
  - `Turun`: Penurunan performa > -5 poin persentase (kategori perhatian).
  - `Perlu Perhatian (At-Risk)`: Siswa dengan kehadiran kumulatif < 80% atau memiliki jurnal pending > 7 hari.

### 7.7 Modul Penilaian Dua Komponen Berbobot
Sistem membagi evaluasi akhir menjadi 2 komponen terpisah yang dihitung secara proporsional:
1. **Nilai Lapangan (Bobot Default 60%):** Diinput oleh Pembimbing Lapangan DUDI mencakup aspek teknis kerja, disiplin industri, dan inisiatif.
2. **Nilai Sekolah (Bobot Default 40%):** Diinput oleh Guru Pembimbing mencakup aspek laporan, etika, dan portofolio jurnal.
- **Integritas Penilaian:** Nilai tersimpan dalam nilai murni (*raw float*) untuk mencegah galat pembulatan berantai. Nilai akhir final baru diterbitkan ketika kedua pihak telah mengunci (*finalize*) asesmen.
- **Audit Nilai:** Setiap koreksi nilai setelah tahap finalisasi akan dicatat dalam tabel `assessment_audits` menyertakan alasan koreksi dan identitas pengubah.

### 7.8 Modul Penerbitan Dokumen Resmi & Sertifikat
- **Surat Pengantar PKL:** Diterbitkan saat penempatan disetujui untuk diserahkan ke pihak industri.
- **Surat Keterangan Selesai:** Diterbitkan setelah siswa menuntaskan seluruh periode dan kewajiban jurnal.
- **Sertifikat PKL Berpredikat:** Sertifikat resmi berformat PDF yang mencantumkan nilai akhir gabungan beserta predikat capaian kompetensi (Sangat Baik / Baik / Cukup).
- **Format Penomoran Otomatis:**
  `[Nomor Urut 3 Digit]/PKL-[Kode Dokumen]/[Bulan Angka Romawi]/[Tahun Ajaran]`
  Contoh: `001/PKL-SP/VII/2026`
- **Sistem Versi (Versioning):** Penerbitan ulang dokumen tidak menimpa berkas lama, melainkan membentuk record baru dengan kenaikan nomor versi (`version: 2, 3, ...`) dan referensi `reissued_from_id`.

### 7.9 Modul Laporan, Ekspor Data, & Filter Tersimpan
- **Workbook Excel Komprehensif:** Ekspor data tabular multi-sheet (Sheet 1: Rekapitulasi Umum, Sheet 2: Detail Presensi Harian, Sheet 3: Rekap Validasi Jurnal).
- **Laporan PDF:** Rekapitulasi per siswa atau per rombel kelas yang siap cetak untuk arsip dinas pendidikan.
- **Saved Filters:** Guru atau admin dapat menyimpan konfigurasi filter pencarian yang sering digunakan (misal: filter siswa dengan kehadiran bermasalah di jurusan tertentu).

### 7.10 Modul Audit Trail & Notifikasi Sistem
- **Audit Keamanan:** Mencatat histori perubahan pada data master, pembukaan arsip tahun ajaran lampau, koreksi penilaian, dan penerbitan dokumen legal.
- **Notifikasi Internal:** Pemberitahuan lonceng real-time di antarmuka sistem untuk event krusial: penempatan baru diajukan, jurnal menunggu validasi, izin diajukan, dan penolakan presensi.

### 7.11 Modul Pengaturan Sistem (PklSettings)
Konfigurasi tersimpan dinamis pada database (`settings`) dengan fallback ke `config/pkl.php`:
- `pkl_work_days`: Hari kerja aktif (Default: Senin–Jumat `[1, 2, 3, 4, 5]`).
- `pkl_work_start` & `pkl_work_end`: Jam masuk dan pulang standar (Default: `07:00` s/d `15:00`).
- `pkl_late_grace_minutes`: Toleransi keterlambatan (Default: `15` menit).
- `pkl_max_accuracy_m`: Batas toleransi ketelitian GPS ponsel (Default: `100` meter).
- `pkl_default_radius_m`: Radius standar batas lokasi kantor (Default: `100` meter).
- `pkl_holidays`: Kalender daftar tanggal merah / libur nasional khusus.

---

## 8. KONTRAK ALGORITMA & FORMULA PERHITUNGAN

### 8.1 Formula Jarak Geospasial Haversine (`App\Support\Geo`)
Digunakan untuk menentukan jarak garis lurus permukaan bumi antara posisi GPS ponsel siswa $(lat_1, lng_1)$ dengan koordinat kantor DUDI $(lat_2, lng_2)$:

$$\Delta lat = rad(lat_2 - lat_1), \quad \Delta lng = rad(lng_2 - lng_1)$$
$$a = \sin^2\left(\frac{\Delta lat}{2}\right) + \cos(rad(lat_1)) \cdot \cos(rad(lat_2)) \cdot \sin^2\left(\frac{\Delta lng}{2}\right)$$
$$c = 2 \cdot \text{atan2}(\sqrt{a}, \sqrt{1 - a})$$
$$Distance = \text{round}(6.371.000 \times c) \quad \text{[meter]}$$

### 8.2 Definisi & Kontrak Tiga Metrik Kehadiran

| Nama Metrik | Scope Penggunaan | Pembilang (Numerator) | Penyebut (Denominator) |
|---|---|---|---|
| **Rate Kumulatif** | KPI Ringkasan Dashboard | Hadir + Terlambat + Izin/Sakit Disetujui | Total presensi tercatat + Presensi anomali (Luar Radius / Perlu Koreksi) |
| **Monitoring Rate** | Tabel Monitoring Berjalan | Hadir + Terlambat (dalam rentang PKL) + Izin/Sakit pada hari kerja efektif | Total hari terekam (Hadir, Terlambat, Izin, Sakit, Luar Radius, Perlu Koreksi) |
| **Development Rate** | Analisis Tren Mingguan | Jumlah tanggal kerja efektif jatuh tempo yang terpenuhi hadir/izin | Total hari kerja efektif yang sudah jatuh tempo (tidak termasuk libur/weekend) |

### 8.3 Formula Nilai Akhir Berbobot (`App\Support\AssessmentCalculator`)
Jika komponen Lapangan memiliki nilai $S_L$ dengan bobot $W_L$, dan komponen Sekolah memiliki nilai $S_S$ dengan bobot $W_S$ di mana $W_L + W_S = 100$:

$$\text{Nilai Akhir} = \frac{(S_L \times W_L) + (S_S \times W_S)}{100}$$

Predikat Kompetensi:
- Nilai $\ge 90$: **Sangat Baik (A)**
- $80 \le \text{Nilai} < 90$: **Baik (B)**
- $70 \le \text{Nilai} < 80$: **Cukup (C)**
- Nilai $< 70$: **Kurang (D)**

---

## 9. STANDAR DESAIN UI/UX & FRONTEND ARCHITECTURE

Sistem mengadopsi standar **Anti-Slop Design** yang dirancang khusus untuk konteks pendidikan kejuruan Indonesia:
1. **Tipografi & Spacing:** Menggunakan skala modular Tailwind v4 yang konsisten, tanpa ukuran font arbitrer yang mengganggu kenyamanan membaca di perangkat seluler (*mobile-first*).
2. **Palet Warna Semantik:**
   - **Netral:** Zinc (`zinc-900` untuk teks primer, `zinc-500` untuk teks pendukung, `zinc-100/zinc-800` untuk kontainer permukaan).
   - **Sukses / Aktif:** Emerald (kehadiran tepat waktu, jurnal disetujui, penempatan aktif).
   - **Peringatan:** Amber (terlambat, pengajuan izin pending, jurnal menunggu validasi).
   - **Bahaya / Kritis:** Rose/Red (luar radius, alpha, penolakan izin/jurnal).
   - **Informasi / Aksi:** Violet / Indigo.
3. **Pemberian Umpan Balik (Feedback):** Tidak ada tombol aksi yang pasif. Setiap proses penyimpanan, upload berkas, dan penghapusan data memiliki status loading, disabled state, dan notifikasi konfirmasi Toast via Sonner.

---

## 10. PANDUAN PENGUJIAN & QUALITY ASSURANCE

### 10.1 Suite Pengujian Otomatis
Aplikasi dilengkapi 37 file pengujian fitur (*feature tests*) yang menguji integritas seluruh alur bisnis:
```bash
# Menjalankan seluruh pengujian PHPUnit
php artisan test

# Menjalankan uji analisis statis tipe PHPStan
./vendor/bin/phpstan analyse

# Menjalankan format code style fixer Pint
./vendor/bin/pint --test

# Menjalankan verifikasi tipe TypeScript
npm run types:check
```

### 10.2 Skenario Pengujian Fungsional Utama
Skenario pengujian manual berbasis data `ManualTestSeeder`:
1. **Skenario S1 (Presensi GPS):** Login sebagai `uji.ayu`, check-in dengan koordinat di dalam radius PT Uji Nusantara (hasil: status `hadir`). Coba ubah koordinat menjauh 400 meter (hasil: status `luar_radius`).
2. **Skenario S2 (Jurnal & Foto):** Siswa mengisi jurnal harian dengan 2 foto kegiatan. Guru `uji.guru` memvalidasi jurnal dari panel bimbingan.
3. **Skenario S3 (Izin & Koreksi):** Siswa mengajukan surat izin sakit 2 hari. Guru menerima dan menyetujui pengajuan. Cek apakah status absensi hari tersebut terkonversi menjadi izin.
4. **Skenario S4 (Penilaian):** Pembimbing industri `uji.pembimbing` menginput nilai lapangan (85). Guru `uji.guru` menginput nilai sekolah (88). Verifikasi bahwa nilai akhir terakumulasi (86.2) dan status menjadi `final`.
5. **Skenario S5 (Penerbitan Dokumen):** Admin menerbitkan Sertifikat PKL untuk penempatan Ayu. Unduh berkas PDF dan periksa kebenaran QR/nomor sertifikat.
6. **Skenario S6 (Arsip Tahun Ajaran):** Admin mengarsipkan tahun 2026/2027. Pastikan siswa dan guru tidak lagi dapat mengubah jurnal atau nilai tahun tersebut.

---

## 11. PANDUAN DEPLOYMENT & OPERASIONAL SERVER

Sistem e-PKL dioptimalkan untuk dapat berjalan mulus di server **cPanel / DirectAdmin / VPS Shared Hosting** standar tanpa kewajiban memiliki Redis daemon:

### 11.1 Rekomendasi Konfigurasi Driver Produksi
```dotenv
APP_NAME=e-PKL
APP_ENV=production
APP_DEBUG=false
APP_URL=https://pkl.smkindonesia.sch.id

# Driver Database-Only (Hemat Memori & Handal di Shared Hosting)
SESSION_DRIVER=database
CACHE_STORE=database
QUEUE_CONNECTION=database

# Tidak memerlukan Redis
REDIS_CLIENT=predis
```

### 11.2 Pemeliharaan & Jadwal Cron (Scheduler)
Tambahkan satu baris cron pada kontrol panel hosting untuk mengeksekusi scheduler Laravel setiap menit:
```bash
* * * * * cd /home/username/public_html && php artisan schedule:run >> /dev/null 2>&1
```

### 11.3 Checklist Go-Live Produksi
- [ ] Buat database produksi dan jalankan `php artisan migrate --force`.
- [ ] Jalankan seeder hak akses wajib: `php artisan db:seed --class=RolePermissionSeeder --force`.
- [ ] Buat user admin perdana dengan kredensial kuat.
- [ ] Pastikan folder `storage/` dan `bootstrap/cache/` memiliki izin tulis (CHMOD 775 / 755).
- [ ] Eksekusi `php artisan storage:link` untuk akses avatar profil.
- [ ] Lakukan optimasi cache rute dan konfigurasi:
  ```bash
  php artisan config:cache
  php artisan route:cache
  php artisan view:cache
  ```

---
*Dokumentasi ini disusun secara komprehensif sebagai acuan operasional, pengembangan lanjutan, audit tata kelola perangkat lunak, dan panduan pengguna e-PKL.*