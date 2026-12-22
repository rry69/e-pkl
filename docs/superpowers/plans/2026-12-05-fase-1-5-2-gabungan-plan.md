# Fase 1.5 + Fase 2 Gabungan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyelesaikan backlog operasional Fase 1.5 dan fitur administrasi Fase 2 dalam satu rangkaian bertahap yang dapat diuji dan dirilis per slice.

**Architecture:** Pertahankan Laravel 13 + Inertia 3 + React 19 yang sudah ada. Gunakan tabel/settings dan permission backend yang konsisten dengan modul aktif; notifikasi memakai database notification sinkron, ekspor memakai `maatwebsite/excel`, dan PDF memakai `spatie/laravel-pdf` dengan DOMPDF setelah template sekolah tersedia. Setiap slice memiliki migration, endpoint, UI, feature test, dan verifikasi sendiri.

**Tech Stack:** PHP 8.4, Laravel 13, MySQL 8/MariaDB, Inertia 3, React 19, TypeScript, Tailwind CSS v4, PHPUnit, Pint, PHPStan level 7, `maatwebsite/excel`, `spatie/laravel-pdf` + DOMPDF.

**Spec:** `docs/PRD-e-PKL.md`, `docs/superpowers/specs/2026-12-04-profile-settings-stack-panel-design.md`, dan keputusan fase gabungan 5 Desember 2026.

## Global Constraints

- Bahasa UI Indonesia, mobile-first mulai 360 px, dan status tidak boleh dibedakan lewat warna saja.
- Akses data selalu dibatasi permission backend dan scope penempatan; menyembunyikan tombol bukan kontrol keamanan.
- Satu sekolah, tanpa multi-tenant, tanpa integrasi Dapodik, WhatsApp, email, atau aplikasi native.
- Notifikasi tidak membutuhkan worker permanen; halaman memuat notifikasi dari database dan pengingat memakai cron cPanel bila diperlukan.
- Ekspor harus membatasi data sesuai scope pengguna dan memakai streaming/queue hanya bila terbukti perlu untuk batas hosting.
- File privat tetap melalui disk lokal privat dan route ber-otorisasi; jangan mengekspos foto, nilai, atau PDF lewat URL publik.
- Semua waktu memakai `Asia/Jakarta`; data tahun ajaran lama tetap dapat dibaca sebagai arsip dan tidak boleh berubah tanpa hak khusus.
- Migration harus aman untuk database lama; tidak memakai `migrate:fresh` sebagai langkah deployment.
- `public/build` hanya dibangun setelah frontend selesai dan wajib ikut deployment karena cPanel tidak menjalankan Node.
- Target jurnal bersifat informatif dan tidak memblokir nilai; target dihitung dari jurnal berstatus `divalidasi`.
- Nilai default memakai bobot 60% lapangan dan 40% sekolah; nilai lapangan langsung final sesuai keputusan PRD.
- Format surat/sertifikat tidak boleh ditebak. Generator PDF hanya dilanjutkan setelah template resmi dan field wajib disepakati.

## Review Focus

- Perubahan settings global tidak boleh membuka akses lintas penempatan atau merusak data historis; uji role, validasi nilai, dan efek konfigurasi.
- Notifikasi keputusan harus hanya terlihat penerima yang benar, idempotent, dan tetap aman ketika objek sumber sudah berubah atau dihapus.
- Ekspor harus menghormati filter dan scope guru/pembimbing, menangani hasil kosong, dan tidak memasukkan file privat tanpa otorisasi.
- Target dan nilai harus konsisten pada status jurnal, pembulatan, bobot 100%, penempatan selesai, dan tahun ajaran berbeda.
- Arsip serta dokumen tidak boleh mengubah atau membocorkan data lama; uji read-only, nomor dokumen, file privat, dan audit perubahan.

---

## File Map

**Backend dan data**

- Modify: `app/Enums/Permission.php`, `database/seeders/RolePermissionSeeder.php`, `routes/web.php`, `app/Models/User.php`, `app/Models/Placement.php`, `app/Http/Controllers/DashboardController.php`.
- Reuse/modify: `app/Models/Setting.php`, `app/Http/Controllers/AdminSettingController.php`, settings request/page yang sudah ada.
- Create: migrations, models, enums, requests, controllers, exports, notification classes, policies/support helpers sesuai slice.
- Create/modify: `app/Console/Commands/*`, `routes/console.php` atau scheduler yang sudah dipakai repository.

**Frontend**

- Modify: `resources/js/pages/dashboard.tsx`, `resources/js/components/app-sidebar.tsx`, settings panel yang sudah ada.
- Create: pages/components untuk notifications, exports, journal progress, assessments, documents, reports/archives.
- Reuse: komponen form/table/dialog/status dan pola Inertia existing.

**Tests dan docs**

- Create/modify: feature tests per slice di `tests/Feature/` dan unit tests untuk kalkulasi/builder.
- Modify: `README.md`, `docs/PRD-e-PKL.md`, `docs/PERMISSIONS.md`, `docs/PANDUAN-PENGUJIAN.md`.
- Create: fixture/template notes bila sekolah menyerahkan template resmi.

## Delivery Order

Setiap task selesai dengan test terarah, test suite terkait, `vendor/bin/pint --test`, dan pemeriksaan diff. Commit per task. Jangan menjalankan `migrate:fresh` pada database pengguna.

### Task 1: Baseline, permission, dan pengaturan operasional

**Files:**

- Create: migration settings operasional bila key belum didukung oleh `Setting`.
- Modify: `app/Models/Setting.php`, settings controller/request/page, `config/pkl.php` consumer, permission enum/seeder, routes.
- Test: `tests/Feature/AdminSettingTest.php`, `tests/Feature/DomainPermissionTest.php`, `tests/Feature/AttendanceManagementTest.php`.

**Interfaces:**

- Produces settings ter-resolve untuk `work_days`, `work_start`, `work_end`, `late_grace_minutes`, `max_accuracy_m`, default radius, dan daftar holidays.
- Existing attendance/journal/monitoring code membaca resolver yang sama; tidak boleh ada aturan kalender kedua.

- [x] Step 1: Catat baseline dengan `git status --short`, test terkait, Pint, type check, dan `npm run build`; jangan menghapus perubahan working tree.
- [x] Step 2: Tambahkan test gagal untuk admin-only update, validasi jam/radius/hari libur, default saat key belum ada, serta efek settings pada `AttendanceDay` dan check-in.
- [x] Step 3: Implementasikan resolver settings memakai pola `Setting` existing; simpan nilai terstruktur dengan validasi server dan satu halaman admin.
- [x] Step 4: Tambahkan permission `settings.manage` bila belum ada, migration grant untuk role lama tanpa menimpa permission kustom.
- [x] Step 5: Jalankan `php artisan test tests/Feature/AdminSettingTest.php tests/Feature/DomainPermissionTest.php tests/Feature/AttendanceManagementTest.php` dan verifikasi migrasi incremental.
- [x] Step 6: Verifikasi UI 360 px, keyboard labels, error messages, dan confirmation untuk perubahan global.
- [ ] Commit `feat: tambah pengaturan operasional pkl` — ditunda agar perubahan pengguna di working tree tidak ikut ter-stage.

### Task 2: Notifikasi in-app dan pengingat

**Files:**

- Create: migration/table notification jika Laravel database notifications belum tersedia, notification classes, controller, request bila perlu, page/component, scheduler command.
- Modify: `app/Models/User.php`, dashboard/sidebar, routes, permission seeder.
- Test: `tests/Feature/NotificationManagementTest.php`, tests pada approval/validation controllers.

**Interfaces:**

- Notification payload minimal: `type`, `title`, `body`, `url`, `read_at`, `created_at`, dan source ID bila aman.
- Endpoint: daftar terpaginated, mark one read, mark all read; semua endpoint scoped ke user login.

- [x] Step 1: Tulis test gagal untuk notifikasi jurnal divalidasi/ditolak, keputusan izin/koreksi, pengajuan baru ke reviewer, unread count, mark read, dan cross-user denial.
- [x] Step 2: Implementasikan database notifications dan dispatch sinkron hanya setelah transaksi berhasil; gunakan idempotency key/source check agar approval tidak menggandakan notifikasi.
- [x] Step 3: Tambahkan halaman/dropdown notifikasi dengan badge teks, empty state, pagination, link object, keyboard support, dan `aria-live` untuk unread count.
- [x] Step 4: Tambahkan pengingat harian opsional via scheduler cPanel dengan tanggal/user deduplication; jangan mengirim jika jurnal/absensi sudah memenuhi kondisi.
- [x] Step 5: Jalankan test notifikasi dan test approval/journal; cek cron command dengan `--pretend`/test clock bila pola repository mendukung.
- [ ] Commit `feat: tambah notifikasi in-app` — ditunda agar perubahan pengguna di working tree tidak ikut ter-stage.

### Task 3: Ekspor absensi dan jurnal

**Files:**

- Create: `app/Exports/*Attendance*`, `app/Exports/*Journal*`, export controller/request, export page/component, routes.
- Modify: permission enum/seeder and sidebar.
- Test: `tests/Feature/ExportManagementTest.php`, export unit tests if query mapping is non-trivial.

**Interfaces:**

- Filter contract: academic year/period, date range, class, major, place, student, status; optional filters must not widen authorization scope.
- Workbook contains separate worksheets for attendance and journal when both are requested; empty result returns a clear UI response, not a misleading blank file.

- [x] Step 1: Tulis test gagal untuk admin all-scope, guru assigned-scope, pembimbing assigned-scope, peserta denial, filters, empty result, and date/status totals.
- [x] Step 2: Implementasikan validated filter request and query objects using existing `Placement::visibleTo()`/relationships; eager-load only needed columns.
- [x] Step 3: Implementasikan `maatwebsite/excel` exports with Indonesian headings, period/filter metadata, daily detail, totals, and journal validation status; exclude photo binaries.
- [x] Step 4: Add download route with permission and rate/size guard appropriate for shared hosting; use direct export first, queue only after measured need.
- [x] Step 5: Run feature tests, inspect generated workbook in a test assertion, and verify no unauthorized rows.
- [ ] Commit `feat: tambah ekspor rekap pkl` — ditunda agar perubahan pengguna di working tree tidak ikut ter-stage.

### Task 4: Target jurnal dan progres

**Files:**

- Create: `journal_targets` migration/model/factory/request/controller, progress support/helper, routes/page components.
- Modify: journal index/review, dashboard, placement/year models if relations are required, permission enum/seeder.
- Test: `tests/Feature/JournalTargetTest.php`, `tests/Feature/DashboardTest.php`, `tests/Feature/JournalManagementTest.php`.

**Interfaces:**

- Target belongs to a placement; default may be initialized from active-year setting but stored per placement so existing placements remain stable.
- Progress result returns `target`, `validated_count`, `percentage` capped at 100 for display, and `remaining`; raw count remains available.

- [x] Step 1: Tulis test gagal for target creation/update by admin, assigned visibility, duplicate target prevention, validated-only count, rejected/pending exclusion, and completed-placement read-only behavior.
- [x] Step 2: Implement migration/model relation and admin controls; initialize targets for existing active placements through a safe backfill or lazy default with explicit stored value.
- [x] Step 3: Implement progress query grouped by placement and expose it to participant/dashboard/journal review without N+1.
- [x] Step 4: Add mobile progress UI with text value, target, validated count, and no blocking behavior for journal submission or grading.
- [x] Step 5: Run focused journal/dashboard tests and query-count check for list pages.
- [ ] Commit `feat: tambah target dan progres jurnal` — ditunda agar perubahan pengguna di working tree tidak ikut ter-stage.

### Task 5: Penilaian berbobot

**Files:**

- Create: assessment/aspect migrations, models, enums, factories, requests, policy/support calculator, controllers, routes, pages, audit model/table if no reusable audit exists.
- Modify: `Placement`, dashboard, permission enum/seeder, PRD permission documentation.
- Test: `tests/Feature/AssessmentManagementTest.php`, `tests/Unit/AssessmentCalculatorTest.php`.

**Interfaces:**

- Store separate field and school components per placement; aspects have name, score, weight, and evaluator.
- Calculator accepts component scores and component weights, validates total weight 100, and returns raw weighted result plus display-rounded result. Default is field 60, school 40.
- Field evaluator is assigned `supervisor_id`; school evaluator is assigned `teacher_id`; admin can manage all.

- [x] Step 1: Tulis unit tests for bounds, decimal precision, missing component, total weight not 100, exact 60/40 calculation, rounding only at display/final policy boundary, and zero/maximum values.
- [x] Step 2: Tulis feature tests for scope, placement completion eligibility, draft/final behavior, direct final field submission, participant visibility, and audit history.
- [x] Step 3: Implement schema and calculator with database constraints where practical; keep target/journal/attendance informational only.
- [x] Step 4: Implement field/school forms, read-only final result, audit history, and permission-protected routes. Do not add coordinator approval.
- [x] Step 5: Run assessment tests, existing placement tests, Pint, PHPStan on touched files, and frontend type check.
- [ ] Commit `feat: tambah penilaian pkl` — ditunda agar perubahan pengguna di working tree tidak ikut ter-stage.

### Task 6: Dokumen PDF, gated by official templates

**Files:**

- First create: template contract/spec document under `docs/superpowers/specs/` and test fixtures only after school supplies templates.
- Then create: documents migration/model/factory, number generator, policy, PDF views, controller/routes/pages, and audit records.
- Test: `tests/Feature/DocumentManagementTest.php`, PDF rendering smoke test.

**Interfaces:**

- Document types: introduction letter, completion letter, certificate. Each stores type, placement/student, unique document number, rendered file path, issuer, issued timestamp, and source-data snapshot/version.
- Generation is on demand or explicit issue action; download is authorized and reissue creates a traceable new version rather than silently replacing history.

- [x] Step 1: Obtain official template samples and field/signature/numbering rules; record unresolved fields as a gate. Do not implement guessed school formatting.
- [ ] Step 2: Write failing tests for eligibility, unique numbering per configured scope, authorization, private file delivery, reissue history, and data snapshot. — **tertahan gerbang template**, lihat `docs/superpowers/specs/2026-12-05-document-template-contract.md`.
- [ ] Step 3: Implement document schema, policy, number service, and `spatie/laravel-pdf` DOMPDF renderer using supplied template dimensions/assets. — **tertahan gerbang template**.
- [ ] Step 4: Add admin issue/reissue/download UI with preview/error state and audit trail; keep completed/archived records read-only except explicit reissue. — **tertahan gerbang template**.
- [ ] Step 5: Run PDF smoke test on cPanel-compatible DOMPDF and verify no Browsershot/Node runtime dependency. — **tertahan gerbang template**.
- [ ] Step 6: Commit `feat: tambah dokumen pkl` only after template acceptance. — **tertahan gerbang template**.

### Task 7: Laporan lanjutan dan arsip tahunan

**Files:**

- Create: report query/controller/export/page components, archive policy/actions, indexes/migration only when query evidence requires them.
- Modify: academic-year and placement views, sidebar, permission enum/seeder, export integration.
- Test: `tests/Feature/ReportArchiveTest.php`, query/performance tests for representative 500-student fixtures.

**Interfaces:**

- Reports filter by academic year, class, major, place, teacher, supervisor, placement status, attendance totals, validated journal totals, and assessment result.
- Archived year is read-only by default; current admin may explicitly reopen/close only through a protected action with audit record.

- [x] Step 1: `tests/Feature/ReportArchiveTest.php` mencakup riwayat lintas tahun, isolasi tahun, arsip read-only, kombinasi filter, hasil kosong, akses guru/peserta, dan audit buka/tutup arsip.
- [x] Step 2: Laporan memakai `RecapExportData::placements()` + `Placement::visibleTo()`, `withCount` agregat untuk absensi/jurnal, dan `AssessmentCalculator::forAssessments()` pada relasi yang sudah di-eager-load. Tidak ada index baru karena query memakai kolom FK/filter yang sudah ada dan test query count membuktikan tidak ada N+1.
- [x] Step 3: Halaman `/reports` dengan filter tahun ajaran, kelas, jurusan, tempat, guru, pembimbing, status; ringkasan total; nilai akhir; tautan ekspor; menu sidebar.
- [x] Step 4: Kolom `archived_at`/`archived_by` pada `academic_years`, tabel `academic_year_audits`, aksi `archive`/`reopen` ber-audit, dan `ArchiveGuard` pada absensi, koreksi, izin, jurnal, komentar, target jurnal, serta penilaian. Histori tetap dapat dibaca.
- [x] Step 5: Migrasi dijalankan pada MySQL `e_pkl` tanpa reset; data lama tidak berubah. Test query count 30 penempatan tetap konstan (≤25 query).
- [ ] Step 6: Commit `feat: tambah laporan dan arsip tahunan` ditunda bersama perubahan pengguna lain di working tree.

### Task 8: Documentation, browser verification, and release gate

**Files:**

- Modify: `README.md`, `docs/PRD-e-PKL.md`, `docs/PERMISSIONS.md`, `docs/PANDUAN-PENGUJIAN.md`.
- Create: `database/seeders/ManualTestSeeder.php` and its feature test; deployment and backup/recovery notes if absent, live-test checklist, and release notes.
- Build: `public/build` after all frontend changes.

- [x] Step 1: README, PRD, dan `docs/PERMISSIONS.md` menandai Fase 1.4 serta Fase 1.5/2A selesai, menjelaskan irisan fase gabungan, dan menahan Fase 2B PDF sampai template resmi tersedia.
- [x] Step 2: `docs/PANDUAN-PENGUJIAN.md` mencatat permission/role default, route family, kunci setting, filter ekspor/laporan, event notifikasi, aturan penilaian, aturan arsip, dan prasyarat PDF.
- [x] Step 3: Skenario manual S1-S15 memakai fixture tetap `ManualTestSeeder` dengan nilai, tanggal, dan hasil persis (admin/guru/pembimbing/peserta, 360 px dan desktop, keyboard/screen reader, penolakan file privat, filter, empty state, finalisasi nilai, arsip, gate Fase 2B) di `docs/PANDUAN-PENGUJIAN.md`.
- [x] Step 4: `php artisan test` 237 test / 1.788 assertion lulus; Pint lulus; PHPStan level 7 pada file tersentuh 0 error; `npm run types:check` lulus; `npm run build` lulus; `git diff --check` bersih.
- [x] Step 5: Uji live admin pada MySQL `e_pkl` tanpa reset (laporan/filter/empty state, arsip/buka arsip + audit, halaman admin lain, integritas data) dicatat di `docs/PANDUAN-PENGUJIAN.md`. Verifikasi 360 px dan login role non-admin dicatat sebagai gap yang harus diulang di staging.
- [x] Step 6: Backup pra-migrasi berhasil direstore ke database scratch (27 tabel, data inti utuh) lalu scratch dihapus; langkah cPanel, migrasi, cron, HTTPS, dan penyimpanan privat didokumentasikan. Eksekusi cPanel belum dilakukan karena tidak ada akses hosting.
- [ ] Step 7: Commit `docs: perbarui roadmap fase gabungan dan verifikasi` ditunda bersama perubahan pengguna lain di working tree.

## Progress Snapshot (diperbarui 6 Desember 2026)

- Task 1 selesai: resolver `PklSettings`, permission `settings.manage`, halaman pengaturan admin, dan test terkait lulus.
- Task 2 selesai: database notification sinkron, pusat notifikasi in-app, command pengingat harian opsional, dan test lulus.
- Task 3 selesai: ekspor rekap absensi/jurnal `.xlsx` ber-scope `Placement::visibleTo()`, filter tervalidasi, hasil kosong diarahkan ulang dengan toast, dan test lulus.
- Task 4 selesai: target jurnal per penempatan, progres hanya menghitung status `divalidasi`, UI progres di jurnal/dashboard/review/penempatan, dan test lulus.
- Task 5 selesai: penilaian dua komponen (lapangan 60/sekolah 40) per penempatan, kalkulator bobot tervalidasi, status draft/final read-only, visibilitas peserta, audit riwayat, permission `assessments.*`, dan test lulus.
- Task 6 Step 1 selesai: gerbang template resmi dicatat di `docs/superpowers/specs/2026-12-05-document-template-contract.md`; implementasi PDF sengaja ditahan sampai sekolah mengisi checklist dan menyerahkan aset.
- Verifikasi slice Task 5: 133 test terkait lulus (1.192 assertion); full suite 229 test (1.667 assertion) lulus; `vendor/bin/pint --test` lulus, PHPStan pada file tersentuh lulus, `npm run types:check` lulus, `npm run build` lulus, dan `git diff --check` bersih.
- Perbaikan pendukung: `PklSettings` kini menyimpan cache per siklus aplikasi sehingga monitoring tidak melakukan query setting per baris; ambang query test monitoring disesuaikan ke 18 (tetap konstan).
- Commit per task belum dibuat karena working tree berisi perubahan pengguna yang tidak boleh ikut ter-stage; tahap commit ditandai terpisah pada setiap task.
- Task 7 selesai: laporan lanjutan, arsip tahunan read-only ber-audit, permission `reports.view`, halaman `/reports`, dan test lulus.
- Task 8 selesai kecuali commit: dokumentasi, skenario browser, verifikasi otomatis, uji live admin, dan verifikasi backup/restore tercatat di `docs/PANDUAN-PENGUJIAN.md`.
- Verifikasi akhir: 237 test / 1.788 assertion lulus, Pint clean, PHPStan level 7 pada file tersentuh 0 error, `npm run types:check` dan `npm run build` lulus, `git diff --check` bersih.
- Task 6 Step 2-6 tetap tertahan sampai template resmi tersedia. Verifikasi manual 360 px dan role non-admin harus diulang di staging sebelum rilis.
- Update 6 Desember 2026 — retest live admin pada data asli `e_pkl` dengan input reversibel (tanpa reset): settings toleransi `15 → 16 → 15` terverifikasi setelah reload; ekspor terfilter tahun `2026/2027` + `Hadir` menghasilkan `rekap-pkl-20261206-003108.xlsx` (Total baris Absensi = 1 dari 18 kolom, Jurnal = 1 dari 12 kolom); ketikan nilai tidak disimpan tidak mengubah skor asli; pembuatan tahun uji lewat UI membuktikan satu tahun aktif, flag dipulihkan via tinker sebagai cleanup lalu tahun uji dihapus lewat UI. Integritas akhir cocok kondisi awal (6 user, 3 peserta, 2 penempatan, 2 absensi, 1 jurnal, 2 tahun ajaran, aktif `2026/2027`).
- Update 6 Desember 2026 — bug tanggal dialog Ubah tahun ajaran diperbaiki di `app/Models/AcademicYear.php` (cast `date` → `date:Y-m-d`; sebelumnya terserialisasi datetime UTC mundur sehari sehingga tahun berpenghuni tidak bisa diubah status aktifnya dari UI). Regression test serialisasi tanggal dan aktivasi tahun berpenghuni ditambahkan. Verifikasi pasca-fix: 240 test / 1.822 assertion lulus, Pint dan PHPStan level 7 pada file tersentuh bersih, `tsc --noEmit` exit 0, `git diff --check` bersih; `npm run build` tidak diulang karena tidak ada sumber frontend berubah dan `public/build` sudah kotor oleh perubahan tertunda. Live pasca-fix: switch OFF→Nonaktif dan ON→Aktif keduanya tersimpan lewat dialog, tanggal utuh `2026-06-30`/`2027-06-29`, tanpa error konsol, dikonfirmasi dari database.
- Sisa agenda (urutan disarankan): (1) audit cast `date` model lain (`Placement`, `Leave`, `Journal`, `Attendance`, `AttendanceCorrection`) untuk pola bug yang sama — `Placement.start_date` masih terserialisasi datetime dan dipakai sebagai nilai date-input di halaman placements — perbaiki hanya pola terbukti dengan regression test; (2) selisih hitung "Total siswa" dashboard (`1`) vs `/academic-years` (`3 Siswa`) sudah ditelusuri 6 Desember 2026: dashboard menghitung penempatan aktif sebagai penyebut kehadiran hari ini, sedangkan halaman tahun ajaran menghitung semua peserta per tahun — bukan bug data, hanya label "Total siswa" yang ambigu; label dashboard sudah diganti menjadi "Penempatan aktif" pada 6 Desember 2026 (angka/query tidak berubah); (3) jalankan S1–S15 di staging dengan `ManualTestSeeder` (admin/guru/pembimbing/peserta, 360 px dan desktop; S6 harus hari kerja yang sama dengan seeder); (4) pisahkan lalu commit working tree; (5) Fase 2B PDF tetap menunggu kontrak template resmi sekolah, dan eksekusi cPanel menunggu akses hosting.

## Acceptance Criteria

- Admin can update operational settings; attendance/journal behavior uses those values consistently and old data remains readable.
- Required in-app notifications appear for defined workflow events, are scoped to recipients, support unread/read actions, and do not require a permanent worker.
- Authorized staff can export filtered attendance/journal `.xlsx` without unauthorized rows or private photo leakage.
- Journal progress counts only validated entries, is per placement, and never blocks journal submission or assessment.
- Assigned field supervisors and teachers can submit their assessment component; the system validates 60/40 defaults and 100% weights, calculates final values deterministically, and records audit history.
- PDF documents are generated only from approved school templates, have unique traceable numbering, and are privately downloadable.
- Reports and archived academic years preserve historical scope and prevent unauthorized mutation.
- Automated tests, static/style checks, frontend build, browser scenarios, and deployment/backup checks are recorded as passing or explicitly listed as gaps.

## Known Gaps and Deferred Decisions

- Official letter/certificate templates, signature assets, field labels, numbering format, and reissue policy must be supplied before Task 6 implementation.
- FR-D11 manual admin attendance is not included because it was explicitly deferred from Fase 1.4 and was not part of the accepted combined recommendation.
- Email/WhatsApp, real-time push, offline mode, continuous location tracking, and multi-school support remain out of scope.
- Large exports beyond shared-hosting memory limits are not optimized with a queue until representative measurements show direct export is insufficient.
- Verifikasi visual 360 px dan login live guru/pembimbing/peserta belum diulang pada fase ini karena keterbatasan browser in-app dan password akun demo; cakupan akses sudah diuji otomatis, tetapi skenario manual di `docs/PANDUAN-PENGUJIAN.md` wajib dijalankan di staging.
- Cast `date` pada model selain `AcademicYear` (`Placement`, `Leave`, `Journal`, `Attendance`, `AttendanceCorrection`) belum diaudit untuk pola serialisasi datetime UTC yang sama; dicatat di `docs/PANDUAN-PENGUJIAN.md` bagian 7. (Perbedaan hitung "Total siswa" dashboard vs halaman tahun ajaran sudah ditelusuri 6 Desember 2026 — definisi berbeda, label dashboard ambigu; lihat bullet agenda di Progress Snapshot.)
