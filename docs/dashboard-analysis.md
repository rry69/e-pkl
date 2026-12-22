# Dokumentasi Fungsional — Halaman Dashboard (`/dashboard`)

## 1. Executive Summary

Halaman Dashboard PKL adalah halaman ringkasan operasional yang menampilkan status kehadiran, progres jurnal, penilaian, dan analitik penempatan PKL berdasarkan hak akses pengguna. Halaman ini bersifat **read-only/monitoring** (tidak ada form input data bisnis), dengan interaksi utama berupa navigasi dan penggantian mode tampilan data.

**Fakta terverifikasi (kode):**

- Route: `GET /dashboard` → `DashboardController` (invokable), middleware `auth`, nama route `dashboard` (`routes/web.php`).
- Render Inertia: `Inertia::render('dashboard', $data)` (`app/Http/Controllers/DashboardController.php`).
- Komponen frontend: `resources/js/pages/dashboard.tsx`.
- Scope data ditentukan permission: `dashboard.view_all` → `all`, `dashboard.view_assigned` → `assigned`, `dashboard.view_own` → `own`, selain itu `null`.
- Tes fitur tersedia: `tests/Feature/DashboardTest.php` (redirect guest, scope by role, empty scope, akun nonaktif logout, ringkasan assigned/all, own aktif/selesai).

**Observasi runtime:**

- `GET http://127.0.0.1:8000/dashboard` tanpa sesi mengembalikan HTTP `302` (redirect, konsisten dengan middleware auth ke login). Konten UI terautentikasi tidak bisa diverifikasi via HTTP anonim; analisis UI berbasis implementasi React + controller.

**Yang tidak bisa diverifikasi penuh:** tampilan visual final di browser (screenshot/state nyata), layout global yang membungkus page, isi DB aktual, perilaku data kosong/edge pada data produksi. Ditandai _Requires Investigation_ bila relevan.

---

## 2. Page Overview

| Aspek                      | Detail (Fakta Kode)                                                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| URL/Route                  | `/dashboard` (`dashboard`)                                                                                                                                                                                   |
| Tujuan halaman             | Menyediakan ringkasan harian dan kumulatif kegiatan PKL (presensi, jurnal, penilaian, distribusi penempatan, kepatuhan DUDI) sesuai cakupan akses user.                                                      |
| Fungsi bisnis              | Monitoring operasional PKL harian, pemantauan progres binaan/pribadi, deteksi awal anomali kehadiran/kepatuhan mitra.                                                                                        |
| Target pengguna            | Admin/sekolah, Guru Pembimbing, Pembimbing Lapangan, Peserta. User tanpa permission dashboard tetap bisa buka halaman (scope `null`) dengan pesan akses kosong.                                              |
| User roles (seeder)        | `admin`: punya semua permission termasuk `dashboard.view_all`. `guru`: `dashboard.view_assigned` (+ izin terkait binaan). `pembimbing_lapangan`: `dashboard.view_assigned`. `peserta`: `dashboard.view_own`. |
| Prasyarat akses            | Harus login (`auth`). Akun nonaktif akan di-logout pada request berikutnya (dibuktikan test).                                                                                                                |
| Zona waktu data "hari ini" | `Asia/Jakarta` (`Carbon::today('Asia/Jakarta')`).                                                                                                                                                            |

---

## 3. UI Component Inventory

| #   | Komponen UI (kode)                                              | Lokasi/Bagian              | Fungsi                             | Interaksi User                                                                              | Input                                               | Output/Behavior                                                                                                                                                                                       |
| --- | --------------------------------------------------------------- | -------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Header judul "Dashboard PKL"                                    | Top section                | Identitas halaman                  | -                                                                                           | -                                                   | Teks statis.                                                                                                                                                                                          |
| 2   | Badge hari (Akhir Pekan / Hari Kerja Efektif)                   | Header                     | Menandai konteks hari              | -                                                                                           | -                                                   | Jika `today_meta.is_weekend=true`: badge amber "Akhir Pekan (Libur)" + ikon Clock. Jika tidak: badge hijau "Hari Kerja Efektif" + dot pulse.                                                          |
| 3   | Teks tanggal & deskripsi                                        | Header                     | Konteks periode harian             | -                                                                                           | -                                                   | Menampilkan `today_meta.formatted` (fallback format `DD/MM/YYYY` dari `date`) + teks "Monitoring dan analitik kegiatan praktik kerja lapangan."                                                       |
| 4   | View Switcher (3 tombol)                                        | Header kanan               | Mengatur mode tampilan data        | Klik tombol                                                                                 | State lokal `viewMode` (`all`/`today`/`cumulative`) | Mengubah section yang dirender. Default `all`. Tombol aktif diberi style `bg-background shadow-sm`.                                                                                                   |
| 5   | Tombol "Semua Tampilan"                                         | Switcher                   | Tampilkan gabungan                 | Klik                                                                                        | `setViewMode('all')`                                | Menampilkan section hari ini + kumulatif (sesuai scope).                                                                                                                                              |
| 6   | Tombol "Hari Ini"                                               | Switcher                   | Fokus data harian                  | Klik                                                                                        | `setViewMode('today')`                              | Menampilkan section harian saja.                                                                                                                                                                      |
| 7   | Tombol "Kumulatif"                                              | Switcher                   | Fokus data kumulatif               | Klik                                                                                        | `setViewMode('cumulative')`                         | Menampilkan section kumulatif saja.                                                                                                                                                                   |
| 8   | **Scope `own`** Card "Kehadiran Hari Ini"                       | Grid 3 kolom               | Status absensi hari ini peserta    | Klik link                                                                                   | -                                                   | Jika ada `own`: tampil `StatusBadge` (label/variant dari backend) + tombol "Buka Menu Absensi" ke `/attendance`. Jika `own` null: pesan "Anda belum memiliki penempatan PKL aktif."                   |
| 9   | **Scope `own`** Card "Jurnal Kegiatan Hari Ini"                 | Grid 3 kolom               | Jumlah jurnal hari ini & progres   | Klik link                                                                                   | -                                                   | Tampil jumlah entri jurnal hari ini; jika `journal_progress.target > 0` tampil `validated/target (%)`; tombol "Tulis Jurnal Harian" ke `/journals`. Jika tidak ada placement: pesan menu belum aktif. |
| 10  | **Scope `own`** Card "Nilai Akhir PKL"                          | Grid 3 kolom               | Nilai akhir peserta                | -                                                                                           | -                                                   | Jika `own.assessment` ada: tampil nilai `display`. Jika tidak: pesan "Nilai akhir tampil setelah kedua komponen penilaian difinalkan."                                                                |
| 11  | **Scope `own`** Section "Akumulasi Capaian PKL Anda"            | Bawah (all/cumulative)     | Visual progres kumulatif peserta   | -                                                                                           | -                                                   | Render `AppleActivityCard` (jika activities ada) + `MetricCard` tren kehadiran (jika trend ada).                                                                                                      |
| 12  | `AppleActivityCard`                                             | Own/Assigned/All kumulatif | Ring progres capaian               | Interaksi internal komponen (_Requires Investigation_)                                      | Props `activities`                                  | Menampilkan 3 aktivitas: Kehadiran Efektif, Jurnal Valid, Penilaian Selesai (dari backend).                                                                                                           |
| 13  | `MetricCard`                                                    | Own/Assigned/All kumulatif | Tren kehadiran harian              | Pilih periode (7/14/30) — disediakan via props; perilaku UI detail _Requires Investigation_ | Props `data`, `periods`, `defaultPeriod`            | Own default 14 hari; assigned/all default 30 hari. Segmen: "Hadir Tepat", "Terlambat", "Izin & Sakit".                                                                                                |
| 14  | **Scope `assigned`** "Ringkasan Hari Ini" + `AttendanceSummary` | Today section              | Ringkasan presensi binaan hari ini | -                                                                                           | -                                                   | Tabel ringkasan 6 metrik: total, hadir, terlambat, izin, sakit, present. Menampilkan badge tanggal; saat weekend tampil catatan libur.                                                                |
| 15  | **Scope `assigned`** Card "Siswa Binaan Terbaru"                | Today section              | Daftar cepat binaan aktif          | Klik "Rekap"                                                                                | -                                                   | List maksimal 5 siswa (`assigned.students`). Tiap item: nama siswa, nama DUDI, link ke `/monitoring/{placement_id}`. Jika kosong: "Belum ada siswa binaan aktif."                                     |
| 16  | **Scope `assigned`** Card "Tautan Aksi Cepat"                   | Today section              | Navigasi tugas pembimbing          | Klik link                                                                                   | -                                                   | 3 link: `/monitoring` (Monitoring Harian Siswa), `/attendance/review` (Review Pengajuan Koreksi & Izin), `/journals/review` (Review & Validasi Jurnal).                                               |
| 17  | **Scope `assigned/all`** `WidgetGrid` (Bento)                   | Kumulatif section          | KPI ringkas kumulatif              | Interaksi internal komponen (_Requires Investigation_)                                      | Props `items`, `rowHeight`                          | 3 widget: "Presensi Hari Ini", "Tingkat Kehadiran", "Jurnal & Penilaian".                                                                                                                             |
| 18  | Widget "Presensi Hari Ini"                                      | Bento                      | Hadir hari ini vs total            | -                                                                                           | -                                                   | Menampilkan `summary.present / summary.total`, catatan weekend/kerja, breakdown hadir/telat/izin+sakit.                                                                                               |
| 19  | Widget "Tingkat Kehadiran"                                      | Bento                      | Rasio kehadiran kumulatif          | -                                                                                           | -                                                   | `cumulative.attendance_rate%`, total presensi tercatat, breakdown tepat/terlambat/izin.                                                                                                               |
| 20  | Widget "Jurnal & Penilaian"                                     | Bento                      | Progres jurnal/nilai kumulatif     | -                                                                                           | -                                                   | `validated_journals / total_journals`, pending jurnal, nilai masuk (finalized assessments), peserta aktif.                                                                                            |
| 21  | `SpendingRing`                                                  | Assigned/All kumulatif     | Distribusi status penempatan       | Interaksi internal (_Requires Investigation_)                                               | Props `categories`                                  | 4 kategori: Aktif Magang, Selesai PKL, Pengajuan, Ditolak/Batal.                                                                                                                                      |
| 22  | `UptimeCard`                                                    | Assigned/All kumulatif     | Kepatuhan presensi DUDI 30 hari    | Interaksi internal (_Requires Investigation_)                                               | Props `services`, `days`, `endDate`                 | Menampilkan insiden per DUDI (anomali/lambat) berbasis data 30 hari.                                                                                                                                  |
| 23  | **Scope `all`** mode "today"                                    | Main                       | Ringkas harian admin               | -                                                                                           | -                                                   | Hanya render `WidgetGrid` dengan item pertama (`bentoItems[0]`) — bukan tabel `AttendanceSummary` lengkap.                                                                                            |
| 24  | **Scope `all`** section kumulatif                               | Main                       | Analitik sekolah                   | -                                                                                           | -                                                   | Judul "Data Kumulatif & Analitik Sekolah", bento + activity + spending ring + metric + uptime.                                                                                                        |
| 25  | **Scope `null`** Card akses kosong                              | Main                       | Fallback tanpa permission          | -                                                                                           | -                                                   | Card "Belum ada akses dashboard" + pesan hubungi admin sekolah.                                                                                                                                       |
| 26  | Link navigasi (Inertia `<Link>`)                                | Berbagai card              | Navigasi ke modul terkait          | Klik                                                                                        | URL tujuan                                          | Navigasi client-side Inertia ke `/attendance`, `/journals`, `/monitoring`, `/monitoring/{id}`, `/attendance/review`, `/journals/review`.                                                              |

**Catatan komponen:** `StatusBadge`, `WidgetGrid`, `AppleActivityCard`, `MetricCard`, `SpendingRing`, `UptimeCard` adalah komponen KokonutUI/custom; perilaku internal detail (tooltip, animasi, interaksi legend) _Requires Investigation_ (file komponen tidak dibaca mendalam).

---

## 4. Feature & Subfeature Specification

| ID    | Fitur                                         | Subfitur                    | Deskripsi                                                       | Fungsi                                                                         | Business Purpose                                  | Dependensi                                                                       |
| ----- | --------------------------------------------- | --------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------- | -------------------------------------------------------------------------------- |
| F-01  | Penentuan scope dashboard                     | Resolusi permission         | Menentukan payload berdasarkan permission tertinggi yang cocok. | Memilih `all/assigned/own/null`.                                               | Menjamin user hanya melihat data sesuai otoritas. | Permission enum, Spatie permission/role user.                                    |
| F-02  | Konteks hari ini                              | Metadata hari               | Hitung tanggal hari ini zona Asia/Jakarta.                      | Menghasilkan `date`, `today_meta` (is_weekend, day_name, formatted).           | Menyamakan acuan "hari ini" operasional sekolah.  | Carbon, timezone app/config.                                                     |
| F-03  | Ringkasan harian (assigned/all)               | Hitung status hari ini      | Agregasi status kehadiran penempatan aktif hari ini.            | `resolveTodaySummary()`: hadir, terlambat, izin, sakit, present, total.        | Monitoring kehadiran harian cepat.                | Placement aktif, Attendance hari ini, Leave disetujui hari ini, `AttendanceDay`. |
| F-04  | Dashboard assigned (guru/pembimbing lapangan) | Daftar binaan terbaru       | Tampilkan maks 5 penempatan aktif binaan.                       | Ambil active placements visibleTo(user), map id/nama siswa/nama DUDI.          | Akses cepat ke siswa binaan.                      | `Placement::visibleTo()`, relasi student/place.                                  |
| F-04b | Dashboard assigned                            | Tautan aksi cepat           | Shortcut ke modul review/monitoring.                            | Link ke monitoring, review absensi, review jurnal.                             | Mempercepat workflow pembimbing.                  | Route tujuan & permission halaman tujuan.                                        |
| F-05  | Dashboard own (peserta)                       | Status hari ini             | Tampilkan status kehadiran & jumlah jurnal hari ini.            | Ambil placement aktif/selesai terbaru; resolve status; hitung jurnal hari ini. | Peserta memantau kewajiban harian.                | Student->placements, AttendanceDay, Journal.                                     |
| F-05b | Dashboard own                                 | Progres jurnal              | Tampilkan progres jurnal tervalidasi.                           | `JournalProgress::forPlacement()`.                                             | Mendorong pemenuhan target jurnal.                | JournalTarget, Journal status `divalidasi`.                                      |
| F-05c | Dashboard own                                 | Nilai akhir                 | Tampilkan nilai akhir bila final.                               | `AssessmentCalculator::forPlacement()`.                                        | Transparansi hasil PKL.                           | Assessment (2 komponen, final, skor ada).                                        |
| F-05d | Dashboard own                                 | Mode read-only histori      | Jika placement selesai, tampil histori read-only.               | `isReadOnly=true` saat status bukan aktif.                                     | Peserta tetap bisa lihat riwayat setelah selesai. | Placement status.                                                                |
| F-06  | Analitik kumulatif                            | KPI kumulatif               | Hitung metrik agregat lintas penempatan scope.                  | `buildAnalytics()`.                                                            | Evaluasi performa periode PKL.                    | Placement/Attendance/Leave/Journal/Assessment/Place.                             |
| F-06a | Analitik kumulatif                            | Activity rings              | 3 target/capaian.                                               | Kehadiran efektif, jurnal valid, penilaian selesai.                            | Visualisasi capaian terhadap target.              | Data kumulatif.                                                                  |
| F-06b | Analitik kumulatif                            | Distribusi penempatan       | Ring distribusi status.                                         | Aktif/Selesai/Diajukan/Ditolak+Batal.                                          | Melihat komposisi status penempatan.              | Placement status.                                                                |
| F-06c | Analitik kumulatif                            | Tren kehadiran 60 hari      | Seri harian 60 hari.                                            | Group attendance by date+status; 3 segmen.                                     | Melihat pola kehadiran dari waktu ke waktu.       | Attendance 60 hari.                                                              |
| F-06d | Analitik kumulatif                            | Kepatuhan DUDI 30 hari      | Insiden kepatuhan per DUDI.                                     | Top 4 place, cek weekday + record; anomali/lambat.                             | Memantau kepatuhan mitra/lokasi.                  | Place, Placement, Attendance 30 hari.                                            |
| F-07  | Mode tampilan                                 | Toggle all/today/cumulative | Filter section yang ditampilkan.                                | State lokal React.                                                             | User fokus ke data relevan.                       | Frontend state saja.                                                             |
| F-08  | Empty/no-access state                         | Scope null / own null       | Tampilkan pesan kondisi kosong.                                 | Render card pesan.                                                             | Mencegah kebingungan user tanpa data/akses.       | Scope/placement.                                                                 |
| F-09  | Navigasi ke modul terkait                     | Link aksi                   | Arahkan ke halaman operasional.                                 | Inertia Link.                                                                  | Dashboard jadi pintu masuk workflow.              | Route modul tujuan.                                                              |

---

## 5. Business Rules & Logic

### 5.1 Aturan Akses & Scope

| Rule ID | Aturan                                                                                                                                                                                                        | Sumber                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| BR-01   | Halaman hanya untuk user terautentikasi.                                                                                                                                                                      | `Route::middleware('auth')` (`routes/web.php`).                                                                            |
| BR-02   | Scope dipilih berdasarkan permission tertinggi pada urutan: `dashboard.view_all` > `dashboard.view_assigned` > `dashboard.view_own` > null.                                                                   | `DashboardController::__invoke`.                                                                                           |
| BR-03   | User tanpa permission dashboard mendapat `scope=null` dan UI pesan "Belum ada akses dashboard".                                                                                                               | Controller + `dashboard.tsx`.                                                                                              |
| BR-04   | Scope `assigned` hanya memuat placement yang _visible_ ke user: `placements.manage` = semua; role `guru` = `teacher_id = user.id`; role `pembimbing_lapangan` = `supervisor_id = user.id`; selain itu kosong. | `Placement::scopeVisibleTo()`.                                                                                             |
| BR-05   | Scope `all` memakai seluruh placement (tanpa filter user) untuk analytics; ringkasan hari ini hanya placement `status=aktif`.                                                                                 | Controller `scope==='all'`.                                                                                                |
| BR-06   | Akun nonaktif di-logout pada request berikutnya.                                                                                                                                                              | Test `test_disabled_accounts_are_logged_out_on_their_next_request` (mekanisme middleware/global _Requires Investigation_). |

### 5.2 Aturan Waktu & Hari

| Rule ID | Aturan                                                                                                                                              | Sumber                                     |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| BR-07   | "Hari ini" menggunakan timezone `Asia/Jakarta`.                                                                                                     | `Carbon::today('Asia/Jakarta')`.           |
| BR-08   | Badge weekend berdasarkan `today->isWeekend()`.                                                                                                     | Controller + UI.                           |
| BR-09   | Hari libur operasional: di luar hari kerja (`PklSettings::workDays()`, default config) atau tanggal masuk daftar libur (`PklSettings::holidays()`). | `AttendanceDay::resolve()`, `PklSettings`. |
| BR-10   | Status `Di Luar Periode` jika tanggal < start_date atau > end_date placement.                                                                       | `AttendanceDay`.                           |

### 5.3 Aturan Status Kehadiran Harian (resolve)

Prioritas (sesuai urutan kode `AttendanceDay::resolve`):

1. Di luar periode placement → `di_luar_periode`.
2. Bukan hari kerja / hari libur → `libur`.
3. Ada leave disetujui yang mencakup tanggal → `sakit` (jika tipe Sakit) atau `izin`.
4. Ada record attendance → map dari `check_in_status`: Hadir/Terlambat/LuarRadius/PerluKoreksi.
5. Tidak ada record: tanggal < hari ini → `alpha`; selain itu → `belum_checkin`.

| Rule ID | Aturan                                                                              | Sumber                                                                    |
| ------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| BR-11   | Leave yang dihitung hanya `status=Disetujui` dan rentang tanggal mencakup hari ini. | Controller query + `AttendanceDay`.                                       |
| BR-12   | `countsAsPresent()` = Hadir, Terlambat, Izin, Sakit.                                | `DailyStatus`.                                                            |
| BR-13   | `countsAsAlpha()` = Alpha, LuarRadius, PerluKoreksi.                                | `DailyStatus` (tidak dipakai langsung di dashboard, tapi relevan domain). |

### 5.4 Aturan Ringkasan & Analitik

| Rule ID | Aturan                                                                                                                                                                                                          | Sumber                                                                                                                                          |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-14   | Ringkasan harian (`summary`) dihitung dari penempatan aktif (`status=aktif`) dalam scope.                                                                                                                       | Controller.                                                                                                                                     |
| BR-15   | "Dihitung hadir" (`present`) = jumlah status harian yang `countsAsPresent()`.                                                                                                                                   | Controller `resolveTodaySummary()`.                                                                                                             |
| BR-16   | Daftar siswa binaan assigned dibatasi `take(5)`, tetapi metrik/analytics memakai semua placement binaan.                                                                                                        | Controller.                                                                                                                                     |
| BR-17   | Analytics kumulatif dihitung dari semua placement ID dalam scope (semua status).                                                                                                                                | `buildAnalytics()`.                                                                                                                             |
| BR-18   | `attendance_rate` = `round((hadir+terlambat) / (hadir+terlambat+izin_approved+sakit_approved+luar_radius) * 100, 1)`, atau 0 jika denominator 0.                                                                | Controller. Catatan: `perlu_koreksi` tidak masuk denominator; izin/sakit dihitung dari leave disetujui (bukan status harian resolved).          |
| BR-19   | Target "Kehadiran Efektif" = `max(presentCumulative, (activePlacements+completedPlacements)*24)`. Unit: presensi.                                                                                               | Controller. Angka 24 adalah konstanta target hari kerja per penempatan (_asumsi bisnis: target hari kerja; tidak ada label konstanta di kode_). |
| BR-20   | Target "Jurnal Valid" = `max(1, totalJournals)`.                                                                                                                                                                | Controller.                                                                                                                                     |
| BR-21   | Target "Penilaian Selesai" = `max(1, totalPlacements)`.                                                                                                                                                         | Controller.                                                                                                                                     |
| BR-22   | Distribusi penempatan: Aktif, Selesai, Pengajuan (`diajukan`), Ditolak/Batal (gabungan `ditolak` + `ditarik`, min 0).                                                                                           | Controller.                                                                                                                                     |
| BR-23   | Tren kehadiran: 60 hari terakhir sampai hari ini, per hari 3 segmen: `[hadir+luar_radius, terlambat, lainnya]`. "Lainnya" berasal dari status check-in selain hadir/luar_radius/terlambat (mis. perlu_koreksi). | Controller. Catatan: izin/sakit approved leave **tidak** dimasukkan ke tren ini (tren hanya dari tabel Attendance).                             |
| BR-24   | Kepatuhan DUDI: ambil maksimal 4 Place yang punya placement dalam scope; periode 30 hari terakhir. Insiden hanya dievaluasi pada hari kerja (bukan weekend) dan hanya jika ada record attendance hari itu.      | Controller.                                                                                                                                     |
| BR-25   | Insiden DUDI: jika ada status `luar_radius` atau `perlu_koreksi` → incident `down` "Anomali Lokasi/Radius GPS" (45 menit). Else jika ada `terlambat` → `degraded` "Keterlambatan Peserta" (20 menit).           | Controller.                                                                                                                                     |
| BR-26   | Progres jurnal: hanya jurnal berstatus `Divalidasi` yang dihitung; target diambil dari `JournalTarget` placement, default 0 jika belum ada. Persentase `floor(validated/target*100)`, max 100.                  | `JournalProgress`.                                                                                                                              |
| BR-27   | Nilai akhir tampil hanya jika placement punya tepat 2 assessment, keduanya `Final`, dan score tidak null; dihitung dari bobot.                                                                                  | `AssessmentCalculator::forPlacement()`.                                                                                                         |
| BR-28   | Dashboard own memilih placement terbaru (`latest()`) dengan status `aktif` atau `selesai`.                                                                                                                      | Controller.                                                                                                                                     |
| BR-29   | `isReadOnly` own = true saat status placement bukan `aktif` (mis. selesai).                                                                                                                                     | Controller.                                                                                                                                     |
| BR-30   | Mode tampilan (`all/today/cumulative`) hanya state frontend; tidak mengubah query/data backend.                                                                                                                 | `dashboard.tsx`.                                                                                                                                |

### 5.5 Catatan Inkonsistensi/Nuansa (fakta kode)

- "Hadir" pada tren dihitung sebagai `hadir + luar_radius` (segmen 1), sementara ringkasan harian memisahkan `luar_radius` sebagai status sendiri (dan tidak menambah counter hadir/terlambat/izin/sakit; juga bukan present karena `countsAsPresent()` false untuk luar_radius). Ini berpotensi membingungkan pembaca data. (_Fakta kode; dampak bisnis: Requires Investigation/validasi dengan product owner_).
- Widget "Tingkat Kehadiran" menampilkan "Izin: {cumulative.izin}" saja (tidak termasuk sakit) walau denominator rate memasukkan izin+sakit.
- Scope `all` mode `today` hanya menampilkan 1 widget bento (present/total), tanpa tabel ringkasan detail seperti assigned.

---

## 6. User Stories

| ID    | Priority | Role                     | User Story                                                                                                                                           | Dependencies                                                     |
| ----- | -------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| US-01 | High     | Admin/Sekolah            | As an admin, I want to see school-wide daily and cumulative PKL attendance/placement analytics, so that I can monitor overall program health.        | F-01,F-02,F-03,F-06,F-07; permission `dashboard.view_all`.       |
| US-02 | High     | Guru Pembimbing          | As a guru pembimbing, I want to see today's attendance summary of my assigned students, so that I can quickly detect absence/late issues.            | F-01,F-03,F-04; `dashboard.view_assigned`; placement visibility. |
| US-03 | High     | Guru/Pembimbing Lapangan | As a pembimbing, I want quick links to monitoring and review pages, so that I can act on issues without searching menus.                             | F-04b.                                                           |
| US-04 | Medium   | Guru/Pembimbing Lapangan | As a pembimbing, I want to see cumulative analytics (trend, compliance, distribution), so that I can evaluate student/partner performance over time. | F-06.                                                            |
| US-05 | High     | Peserta                  | As a peserta, I want to see my today's attendance status and journal count, so that I know whether I have fulfilled today's obligations.             | F-01,F-05; `dashboard.view_own`; student+placement.              |
| US-06 | Medium   | Peserta                  | As a peserta, I want to see my validated journal progress and final score, so that I can track my PKL completion.                                    | F-05b,F-05c.                                                     |
| US-07 | Medium   | Peserta (selesai)        | As a peserta with completed placement, I want to view my PKL history in read-only mode, so that I can still review my results.                       | F-05d.                                                           |
| US-08 | Low      | User tanpa akses         | As a user without dashboard permission, I want a clear message, so that I know I must contact admin.                                                 | F-08.                                                            |
| US-09 | Medium   | Semua role dashboard     | As a dashboard user, I want to switch between today/cumulative/all views, so that I can focus on relevant information.                               | F-07.                                                            |
| US-10 | Medium   | Guru/Pembimbing          | As a pembimbing, I want to open a student's monitoring recap from dashboard, so that I can inspect detail quickly.                                   | F-04, route `monitoring.show`.                                   |

---

## 7. Acceptance Criteria

### AC-US-01 (Admin melihat dashboard seluruh sekolah)

- **Given** user login dengan permission `dashboard.view_all`
- **When** membuka `/dashboard`
- **Then** sistem menampilkan `scope=all`, metadata tanggal hari ini (Asia/Jakarta), dan section analitik kumulatif sekolah.
- **And** data ringkasan harian dihitung dari placement aktif seluruh sekolah.

### AC-US-02 (Guru melihat ringkasan binaan)

- **Given** user login dengan permission `dashboard.view_assigned` dan role guru
- **When** membuka `/dashboard`
- **Then** sistem menampilkan `scope=assigned`, ringkasan hari ini, daftar maksimal 5 siswa binaan aktif, dan tautan aksi cepat.
- **And** siswa yang ditampilkan hanya placement yang visible ke guru (teacher_id sesuai).

### AC-US-03 (Pembatasan data assigned)

- **Given** ada placement aktif milik guru lain
- **When** guru membuka dashboard
- **Then** placement guru lain tidak masuk summary/daftar/analytics.

### AC-US-04 (Peserta melihat status hari ini)

- **Given** user peserta punya placement aktif
- **When** membuka `/dashboard`
- **Then** sistem menampilkan status kehadiran hari ini, jumlah jurnal hari ini, progres jurnal tervalidasi, dan nilai akhir (jika ada).
- **And** tombol navigasi ke `/attendance` dan `/journals` tersedia.

### AC-US-05 (Peserta tanpa placement)

- **Given** user peserta tidak punya placement aktif/selesai
- **When** membuka `/dashboard`
- **Then** sistem menampilkan pesan "Anda belum memiliki penempatan PKL aktif." dan jurnal/nilai tidak ditampilkan sebagai data aktif.

### AC-US-06 (Placement selesai read-only)

- **Given** peserta memiliki placement terbaru berstatus `selesai`
- **When** membuka `/dashboard`
- **Then** `isReadOnly` berlaku, status placement tampil selesai, dan status harian mengikuti resolusi tanggal (mis. di luar periode).

### AC-US-07 (Resolusi status harian)

- **Given** tanggal berada di luar periode placement
- **When** status harian dihitung
- **Then** hasil `di_luar_periode`.
- **Given** tanggal hari libur/hari non-kerja
- **Then** hasil `libur`.
- **Given** ada leave disetujui mencakup tanggal
- **Then** hasil `izin` atau `sakit` sesuai tipe.
- **Given** ada attendance
- **Then** hasil mengikuti `check_in_status`.
- **Given** tidak ada attendance dan tanggal sudah lewat
- **Then** hasil `alpha`.
- **Given** tidak ada attendance dan tanggal hari ini/belum lewat
- **Then** hasil `belum_checkin`.

### AC-US-08 (Rate/analytics)

- **Given** ada data presensi kumulatif
- **When** dashboard dihitung
- **Then** `attendance_rate` = present/(present+izin+sakit+luar_radius)*100 dibulatkan 1 desimal; 0 jika denominator 0.
- **And** tren 60 hari berisi entri harian berurutan dari H-59 sampai hari ini.

### AC-US-09 (Toggle view mode)

- **Given** user berada di dashboard
- **When** user klik "Hari Ini" / "Kumulatif" / "Semua Tampilan"
- **Then** UI menampilkan/menyembunyikan section sesuai mode tanpa reload data server (state lokal).

### AC-US-10 (Akses/keamanan)

- **Given** user belum login
- **When** akses `/dashboard`
- **Then** sistem redirect ke login.
- **Given** akun dinonaktifkan
- **When** user melakukan request berikutnya
- **Then** sesi berakhir dan user diarahkan ke login.

### AC-US-11 (Empty/error states)

- **Given** scope null
- **Then** tampil card "Belum ada akses dashboard".
- **Given** tidak ada siswa binaan aktif
- **Then** tampil "Belum ada siswa binaan aktif."
- **Given** data analitik kosong
- **Then** komponen visual terkait tidak dirender (kondisional `length > 0` / data ada).

**Edge cases (perlu verifikasi lanjutan):** placement tanpa student/place name (fallback "Siswa"/"DUDI" ada), placement aktif tanpa attendance/leave hari ini, pembagian nol saat target 0, data tanggal invalid pada trend (_Requires Investigation_), user dengan multiple roles/permissions overlap (urutan scope all>assigned>own).

---

## 8. User Flows & Use Cases

### 8.1 Main Flow

```mermaid
flowchart TD
    A[User buka /dashboard] --> B{Sudah login?}
    B -- Tidak --> C[Redirect ke login]
    B -- Ya --> D[Controller hitung scope by permission]
    D --> E{Scope}
    E -- all --> F[Load active placements + summary hari ini + analytics semua placement]
    E -- assigned --> G[Load placement visibleTo user + summary hari ini + max 5 siswa + analytics]
    E -- own --> H[Load placement aktif/selesai terbaru milik siswa + status hari ini + jurnal/nilai + analytics]
    E -- null --> I[Render dashboard dengan scope null]
    F --> J[Render Inertia dashboard.tsx]
    G --> J
    H --> J
    I --> J
    J --> K[User toggle view mode / klik link modul]
```

### 8.2 Use Case Detail

| Use Case                           | UC-01 Lihat Dashboard                                                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aktor                              | Admin/Guru/Pembimbing Lapangan/Peserta (login)                                                                                                                                      |
| Preconditions                      | User terautentikasi; session aktif; permission menentukan scope.                                                                                                                    |
| Main Flow                          | 1) User membuka `/dashboard`. 2) Sistem validasi auth. 3) Sistem tentukan scope. 4) Sistem ambil data sesuai scope. 5) Sistem render dashboard. 6) User melihat ringkasan/analitik. |
| Alternative Flow A (mode tampilan) | User klik `Hari Ini`/`Kumulatif`/`Semua Tampilan`; UI memfilter section secara lokal.                                                                                               |
| Alternative Flow B (navigasi)      | User klik link ke absensi/jurnal/monitoring/review; sistem pindah ke modul tujuan.                                                                                                  |
| Alternative Flow C (assigned)      | User klik "Rekap" siswa; sistem buka `/monitoring/{placement}`.                                                                                                                     |
| Exception Flow E1                  | Belum login → redirect login.                                                                                                                                                       |
| Exception Flow E2                  | Tidak punya permission dashboard → scope null, tampil pesan akses.                                                                                                                  |
| Exception Flow E3                  | Peserta tanpa placement aktif/selesai → `own=null`, tampil pesan kosong.                                                                                                            |
| Exception Flow E4                  | Data analytics kosong → chart/card kumulatif tertentu tidak dirender.                                                                                                               |
| Postconditions                     | Tidak ada perubahan data bisnis; user mendapat tampilan monitoring sesuai scope.                                                                                                    |

---

## 9. API & Database Mapping

### 9.1 Endpoint/Halaman

| Tipe             | Method | URL/Route Name             | Auth/Permission                                                 | Request                                  | Response/Perilaku                                                                                                  |
| ---------------- | ------ | -------------------------- | --------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Inertia Page     | GET    | `/dashboard` (`dashboard`) | `auth` (permission dipakai untuk scope, bukan middleware route) | Tidak ada body/query khusus (dari kode). | Render komponen Inertia `dashboard` dengan props `scope`, `date`, `today_meta`, dan salah satu `all/assigned/own`. |
| Link keluar (UI) | GET    | `/attendance`              | `permission:attendance.check` (route tujuan)                    | -                                        | Halaman absensi peserta.                                                                                           |
| Link keluar (UI) | GET    | `/journals`                | `permission:journals.write`                                     | -                                        | Halaman jurnal peserta.                                                                                            |
| Link keluar (UI) | GET    | `/monitoring`              | `permission:monitoring.view`                                    | -                                        | Daftar monitoring.                                                                                                 |
| Link keluar (UI) | GET    | `/monitoring/{placement}`  | `permission:monitoring.view`                                    | placement id                             | Rekap monitoring placement.                                                                                        |
| Link keluar (UI) | GET    | `/attendance/review`       | `permission:attendance.decide                                   | attendance.view`                         | -                                                                                                                  | Review absensi/koreksi/izin. |
| Link keluar (UI) | GET    | `/journals/review`         | `permission:journals.review                                     | journals.comment`                        | -                                                                                                                  | Review jurnal.               |

**Catatan:** Dashboard tidak mengekspos endpoint API JSON terpisah; data diberikan sebagai props Inertia.

### 9.2 Data Source / Model Mapping

| Data UI               | Sumber Data (Kode)                           | Field/Kondisi yang dipakai                                             | Catatan                      |
| --------------------- | -------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------- |
| Scope                 | `User` permission                            | `dashboard.view_all/assigned/own`                                      | Spatie permission.           |
| Today meta            | `Carbon::today('Asia/Jakarta')`              | date, isWeekend, isoFormat                                             | -                            |
| Summary harian        | `Placement` + relasi `attendances`, `leaves` | `status='aktif'`; attendance by date; leave disetujui mencakup date    | Eager loaded untuk hari ini. |
| Assigned students     | `Placement` (aktif, visibleTo)               | `student.name`, `place.name`, `id`                                     | Maks 5.                      |
| Own placement         | `Student::placements()`                      | status in aktif/selesai, latest                                        | `student` dari user.         |
| Own today status      | `AttendanceDay::resolve()`                   | placement period, workdays/holidays, leave, attendance.check_in_status | -                            |
| Own journal_count     | `Journal`                                    | placement_id, date                                                     | Count.                       |
| Journal progress      | `JournalProgress`                            | `journal_targets.target`, journals status `Divalidasi`                 | -                            |
| Assessment            | `AssessmentCalculator`                       | 2 assessments, status Final, score, weight                             | -                            |
| Cumulative placements | `Placement`                                  | count by status (aktif/selesai/diajukan/ditolak/ditarik)               | Scope by placement IDs.      |
| Cumulative attendance | `Attendance`                                 | `check_in_status`, count, date range                                   | 60 hari untuk tren.          |
| Cumulative leaves     | `Leave`                                      | status Disetujui, type Izin/Sakit                                      | -                            |
| Cumulative journals   | `Journal`                                    | status Divalidasi/Menunggu/total                                       | -                            |
| Finalized assessments | `Assessment`                                 | status Final                                                           | -                            |
| DUDI compliance       | `Place` + `placements` + `Attendance`        | place name, placement IDs, 30 hari status                              | Top 4 places.                |

### 9.3 Entitas/Skema DB (yang terlihat dari model/controller)

| Entitas/Model     | Atribut yang terlihat di kode                                                                                                                    | Relasi relevan                                                                                                                                               | Verifikasi skema                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `users` (User)    | id, role/permission (Spatie), relasi student                                                                                                     | hasOne Student (dipakai `user->student`)                                                                                                                     | _Requires Investigation_ (migration). |
| `students`        | id, name, user_id, academic_year_id (terlihat)                                                                                                   | belongsTo User; hasMany placements; belongsTo classroom/major                                                                                                | _Requires Investigation_.             |
| `placements`      | id, student_id, place_id, academic_year_id, teacher_id, supervisor_id, status, start_date, end_date, note, decision_note, decided_by, decided_at | belongsTo student/place/teacher/supervisor/decider/academicYear; hasMany attendances/leaves/journals/assessments/documents/corrections; hasOne journalTarget | _Requires Investigation_.             |
| `attendances`     | placement_id, date, check_in_status                                                                                                              | belongsTo placement                                                                                                                                          | _Requires Investigation_.             |
| `leaves`          | placement_id, type, start_date, end_date, status                                                                                                 | belongsTo placement                                                                                                                                          | _Requires Investigation_.             |
| `journals`        | placement_id, date, status                                                                                                                       | belongsTo placement                                                                                                                                          | _Requires Investigation_.             |
| `journal_targets` | placement_id, target                                                                                                                             | belongsTo placement                                                                                                                                          | _Requires Investigation_.             |
| `assessments`     | placement_id, status, score, weight                                                                                                              | belongsTo placement                                                                                                                                          | _Requires Investigation_.             |
| `places`          | name, relasi placements                                                                                                                          | hasMany placements                                                                                                                                           | _Requires Investigation_.             |
| `settings`        | key/value via `Setting::get()`                                                                                                                   | dipakai PklSettings                                                                                                                                          | _Requires Investigation_.             |

_Tidak ada API request/response JSON khusus dashboard; payload adalah props Inertia._

---

## 10. Role & Permission Matrix

| Fitur/Aksi di Dashboard           |                                        Admin |                Guru Pembimbing |            Pembimbing Lapangan |                   Peserta | User tanpa permission dashboard |
| --------------------------------- | -------------------------------------------: | -----------------------------: | -----------------------------: | ------------------------: | ------------------------------: |
| Akses `/dashboard` (auth)         |                                           ✅ |                             ✅ |                             ✅ |                        ✅ |            ✅ (tapi scope null) |
| Scope `all` (seluruh sekolah)     |                    ✅ (`dashboard.view_all`) |                             ❌ |                             ❌ |                        ❌ |                              ❌ |
| Scope `assigned` (binaan)         |            ❌ (admin dapat `all` lebih dulu) | ✅ (`dashboard.view_assigned`) | ✅ (`dashboard.view_assigned`) |                        ❌ |                              ❌ |
| Scope `own` (pribadi)             |                       ❌ (admin dapat `all`) |                             ❌ |                             ❌ | ✅ (`dashboard.view_own`) |                              ❌ |
| Lihat ringkasan harian sekolah    |                                           ✅ |                             ❌ |                             ❌ |                        ❌ |                              ❌ |
| Lihat ringkasan harian binaan     |                                           ❌ |      ✅ (hanya binaan visible) |      ✅ (hanya binaan visible) |                        ❌ |                              ❌ |
| Lihat daftar siswa binaan (max 5) |                                           ❌ |                             ✅ |                             ✅ |                        ❌ |                              ❌ |
| Lihat status/jurnal/nilai pribadi |                                           ❌ |                             ❌ |                             ❌ |                        ✅ |                              ❌ |
| Klik link `/monitoring*`          | ✅ (via akses lain; link tampil di assigned) |                             ✅ |                             ✅ |    Link tidak ditampilkan |               Tidak ditampilkan |
| Klik link `/attendance/review`    |              Tampil di section assigned saja |                             ✅ |                             ✅ |         Tidak ditampilkan |               Tidak ditampilkan |
| Klik link `/journals/review`      |              Tampil di section assigned saja |                             ✅ |                             ✅ |         Tidak ditampilkan |               Tidak ditampilkan |
| Klik `/attendance`, `/journals`   |                   Tidak ditampilkan (UI own) |              Tidak ditampilkan |              Tidak ditampilkan |                        ✅ |               Tidak ditampilkan |

**Catatan penting:** UI menampilkan link berdasarkan scope/section, tetapi otorisasi sebenarnya tetap ada di route tujuan. Contoh: `/attendance/review` butuh `attendance.decide|attendance.view`, `/journals/review` butuh `journals.review|journals.comment`. Admin punya scope `all` di dashboard (bukan section assigned), sehingga tautan cepat assigned tidak muncul di UI admin meskipun admin bisa akses route tujuan lewat menu lain (_Requires Investigation pada navigasi global_).

---

## 11. QA Test Scenarios

| ID    | Scenario                | Preconditions                                                                                        | Steps                                                           | Expected Result                                                                                                                 | Priority |
| ----- | ----------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------- |
| TC-01 | Guest redirect          | User belum login                                                                                     | 1. Buka `/dashboard`                                            | Redirect ke halaman login (HTTP 302/route login).                                                                               | High     |
| TC-02 | Scope admin             | User role admin                                                                                      | 1. Login 2. Buka `/dashboard`                                   | Props `scope='all'`; tampil analitik sekolah.                                                                                   | High     |
| TC-03 | Scope guru              | User role guru                                                                                       | 1. Login 2. Buka `/dashboard`                                   | `scope='assigned'`; tampil ringkasan binaan.                                                                                    | High     |
| TC-04 | Scope peserta           | User role peserta                                                                                    | 1. Login 2. Buka `/dashboard`                                   | `scope='own'`; tampil kartu pribadi.                                                                                            | High     |
| TC-05 | Scope null              | User login tanpa permission dashboard                                                                | 1. Login 2. Buka `/dashboard`                                   | Halaman 200, tampil pesan "Belum ada akses dashboard".                                                                          | High     |
| TC-06 | Akun nonaktif           | User nonaktif                                                                                        | 1. Login/session aktif 2. Request `/dashboard`                  | User di-logout dan redirect ke login.                                                                                           | High     |
| TC-07 | Summary assigned        | Guru dengan 6 placement aktif; 2 attendance hari ini (hadir, terlambat); 1 placement aktif guru lain | 1. Buka dashboard                                               | `assigned.summary.total=6`, hadir=1, terlambat=1, present=2, list siswa 5 item. Placement guru lain tidak terhitung.            | High     |
| TC-08 | Own aktif               | Peserta dengan placement aktif, 1 attendance terlambat hari ini, 2 jurnal hari ini, 1 jurnal kemarin | 1. Buka dashboard                                               | `status=terlambat`, `journal_count=2`, placement aktif, `isReadOnly=false`.                                                     | High     |
| TC-09 | Own selesai             | Peserta dengan placement selesai                                                                     | 1. Buka dashboard                                               | `isReadOnly=true`, `placement.status=selesai`, status harian sesuai resolusi (kasus test: `di_luar_periode`).                   | High     |
| TC-10 | Summary all             | Admin; 2 placement aktif; 1 hadir hari ini; 1 izin disetujui hari ini                                | 1. Buka dashboard                                               | `all.summary.hadir=1`, `izin=1`, `present=2`, `total=2`, key cumulative/activities/distribution/trend/dudi_compliance ada.      | High     |
| TC-11 | Toggle view mode        | User dashboard scope all/assigned                                                                    | 1. Klik "Hari Ini" 2. Klik "Kumulatif" 3. Klik "Semua Tampilan" | Section tampil sesuai mode; tanpa error; state tombol aktif berubah.                                                            | Medium   |
| TC-12 | Empty students          | Guru tanpa placement binaan aktif                                                                    | 1. Buka dashboard                                               | Tampil "Belum ada siswa binaan aktif."                                                                                          | Medium   |
| TC-13 | Own tanpa placement     | Peserta tanpa placement aktif/selesai                                                                | 1. Buka dashboard                                               | Tampil pesan belum ada penempatan PKL aktif; kartu jurnal/nilai tidak menampilkan data aktif.                                   | Medium   |
| TC-14 | Weekend badge           | Buka dashboard saat weekend (Asia/Jakarta)                                                           | 1. Buka dashboard                                               | Badge "Akhir Pekan (Libur)" tampil; catatan libur di section assigned tampil.                                                   | Medium   |
| TC-15 | Link navigasi           | User sesuai scope                                                                                    | 1. Klik tiap link aksi                                          | Navigasi ke route tujuan yang benar (`/attendance`, `/journals`, `/monitoring/{id}`, `/attendance/review`, `/journals/review`). | High     |
| TC-16 | Trend 60 hari           | Placement punya attendance dalam 60 hari                                                             | 1. Buka dashboard kumulatif                                     | Grafik/metric menampilkan data 60 hari (backend menghasilkan 60 poin).                                                          | Medium   |
| TC-17 | DUDI compliance         | Place dengan attendance luar_radius/perlu_koreksi/terlambat                                          | 1. Buka dashboard assigned/all                                  | Uptime card menampilkan incident sesuai aturan (anomali=down, terlambat=degraded) hanya pada weekday dengan record.             | Medium   |
| TC-18 | No analytics render     | Scope data tanpa activities/trend/distribution                                                       | 1. Buka dashboard                                               | Komponen visual tidak dirender (tidak crash).                                                                                   | Medium   |
| TC-19 | Permission route tujuan | Peserta coba akses `/attendance/review` langsung                                                     | 1. Buka URL review                                              | Ditolak oleh permission middleware route tujuan (_Requires Investigation hasil aktual 403/redirect_).                           | High     |
| TC-20 | Nilai akhir belum final | Placement dengan assessment belum final / kurang dari 2                                              | 1. Buka dashboard own                                           | Tampil pesan nilai belum tampil.                                                                                                | Medium   |

---

## 12. Issues & Improvement Recommendations

| Tipe                   | Temuan                                                                                                                                                                                                                                                                                | Dampak                                                                                   | Severity   | Rekomendasi                                                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business logic clarity | Tren kehadiran memasukkan `luar_radius` ke segmen "Hadir Tepat" (`parts[0]`), tetapi ringkasan harian memisahkan `luar_radius` sebagai status sendiri (dan tidak menambah counter hadir/terlambat/izin/sakit; juga bukan present karena `countsAsPresent()` false untuk luar_radius). | Data bisa tampak tidak konsisten antar widget.                                           | Medium     | Samakan definisi: pisahkan "luar radius" sebagai segmen sendiri atau sesuaikan label/rumus; dokumentasikan definisi KPI.                                       |
| Business logic clarity | `attendance_rate` denominator memakai `izin/sakit` dari Leave disetujui dan `luar_radius` dari Attendance, tetapi tidak memasukkan `perlu_koreksi` dan tidak berbasis status harian resolved.                                                                                         | Rate bisa bias pada kasus koreksi/anomali.                                               | Medium     | Definisikan formula resmi (mis. berbasis DailyStatus present/working days) dan uji dengan kasus edge.                                                          |
| UX                     | Scope `all` mode "Hari Ini" hanya menampilkan 1 widget bento, tanpa tabel ringkasan 6 metrik seperti assigned.                                                                                                                                                                        | Admin kehilangan detail cepat saat mode "Hari Ini".                                      | Low        | Tampilkan `AttendanceSummary` juga untuk scope all pada mode today.                                                                                            |
| UX                     | Widget "Tingkat Kehadiran" menampilkan "Izin" saja, padahal sakit juga memengaruhi konteks kehadiran.                                                                                                                                                                                 | Informasi parsial.                                                                       | Low        | Tampilkan "Izin/Sakit" atau pecah keduanya.                                                                                                                    |
| UX/A11y                | Tombol switcher view mode belum terlihat memiliki `aria-pressed`/`aria-current`/`role="tablist"` (berdasarkan kode).                                                                                                                                                                  | Screen reader kurang konteks state.                                                      | Low        | Tambahkan atribut ARIA tab/toggle yang sesuai. _Requires Investigation_ untuk standar internal proyek.                                                         |
| Performance            | `buildAnalytics()` menjalankan banyak query aggregate terpisah (placements count, attendance count beberapa kali, leaves, journals, assessments, trend group, place+attendance loop).                                                                                                 | Beban DB naik pada data besar.                                                           | Medium     | Gabungkan agregasi (conditional aggregation) dan batasi query N+1; evaluasi index pada `placement_id`, `date`, `status`, `check_in_status`. _Butuh profiling_. |
| Performance            | DUDI compliance memuat record attendance 30 hari lalu diproses di PHP per place/hari.                                                                                                                                                                                                 | Bisa lambat saat banyak DUDI/placement.                                                  | Low-Medium | Pre-aggregate per place/day di SQL.                                                                                                                            |
| Data correctness       | `dudi_compliance` memilih `take(4)` place tanpa urutan (`orderBy`) eksplisit.                                                                                                                                                                                                         | Hasil "top places" tidak deterministik.                                                  | Low        | Tambahkan urutan bisnis (mis. jumlah siswa aktif terbanyak) atau ganti label dari "top".                                                                       |
| Security               | Route dashboard hanya `auth`, tidak `permission:dashboard.*`.                                                                                                                                                                                                                         | User tanpa permission tetap bisa akses halaman (walau data null). Ini mungkin disengaja. | Low        | Konfirmasi kebutuhan bisnis; jika tidak perlu, tambahkan middleware permission.                                                                                |
| Product gap            | Tidak ada filter tanggal/periode pada dashboard (fixed "hari ini" dan 30/60 hari).                                                                                                                                                                                                    | Analisis historis terbatas.                                                              | Low        | Tambah filter periode untuk admin/guru (future).                                                                                                               |
| Product gap            | Tidak ada indikator "data terakhir diperbarui" / auto-refresh.                                                                                                                                                                                                                        | Monitoring real-time terbatas.                                                           | Low        | Tambah timestamp refresh/polling opsional.                                                                                                                     |
| Testing gap            | Test tidak mencakup mode `today` khusus scope all, kasus `luar_radius/perlu_koreksi` pada trend/rate, atau DUDI compliance.                                                                                                                                                           | Regresi logika analitik bisa lolos.                                                      | Medium     | Tambah test untuk formula rate, trend bucketing, dan incident compliance.                                                                                      |
| Requires Investigation | Layout global page dashboard (sidebar/header app shell) tidak terlihat di file page.                                                                                                                                                                                                  | Dokumentasi UI shell belum lengkap.                                                      | Info       | Cek layout Inertia global/default layout.                                                                                                                      |
| Requires Investigation | Skema migration/index DB untuk kolom yang dipakai dashboard.                                                                                                                                                                                                                          | Klaim performa/index belum bisa dipastikan.                                              | Info       | Cek `database/migrations/*placements*attendances*leaves*journals*assessments*places*settings*`.                                                                |

**Fakta vs asumsi/rekomendasi:** Poin yang bersumber dari kode dirujuk ke file terkait; rekomendasi bersifat usulan perbaikan, bukan perilaku sistem saat ini. Item bertanda _Requires Investigation_ belum diverifikasi dari source/runtime.
