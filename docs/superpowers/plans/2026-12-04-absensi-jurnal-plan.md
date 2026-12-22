# Absensi GPS & Jurnal Harian (Fase 1.4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun absensi harian peserta PKL berbasis GPS (check-in/out, radius, izin, koreksi), jurnal harian dengan validasi guru, serta monitoring harian dan rekap 30 hari per siswa.

**Architecture:** Satu baris `attendances` per penempatan per tanggal, dengan status hasil check-in. Izin (`leaves`) dan koreksi (`attendance_corrections`) disimpan terpisah sebagai pengajuan yang diputuskan guru/admin; koreksi yang disetujui menulis ulang status absensi hari itu. Jurnal (`journals`) boleh banyak per hari, divalidasi guru, dan dapat dikomentari pembimbing lapangan. Status check-in memakai `App\Enums\AttendanceStatus`; status harian untuk monitoring memakai `App\Enums\DailyStatus` dan dihitung satu tempat di `App\Support\AttendanceDay` agar dashboard, monitoring, dan rekap tidak berbeda. Semua akses data dibatasi lewat `Placement::visibleTo()` dan permission backend.

**Tech Stack:** Laravel 13, PHP 8.4, MySQL 8.4, Eloquent, Inertia 3, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Kokonut UI, PHPUnit, Larastan/PHPStan level 7, Pint.

**Spec:** `docs/PRD-e-PKL.md` (FR-D1–D11, FR-E1–E8, FR-F1/F2, BR-03–BR-10/BR-12/BR-14, Lampiran A).

**Baseline (4 Desember 2026):** 130 test lulus (702 assertion), Pint bersih, PHPStan level 7 masih 31 temuan. Fase ini tidak boleh menambah temuan PHPStan baru; temuan pada file yang disentuh ikut diperbaiki.

**Keputusan produk (5 Desember 2026):** check-in 06.00–15.00; check-out bebas setelah check-in sampai 23.59; prioritas status akurasi → radius → terlambat; `terlambat` dihitung hadir sedangkan `luar_radius`/`perlu_koreksi` alpha sampai dikoreksi; izin disetujui memblokir check-in; izin boleh mundur 7 hari; koreksi hanya status harian; lampiran opsional; foto jurnal hanya saat membuat; rekap 30 hari per siswa; monitoring mengikuti periode penempatan; pembimbing hanya membaca review absensi; peserta memakai `/attendance` sebagai monitoring pribadi; penempatan selesai tetap read-only; hari libur dari config; status harian memakai enum.

## Global Constraints

- Satu sekolah; tidak ada multi-tenant.
- Bahasa UI Indonesia, mobile-first 360 px, status memakai teks/ikon dan bukan warna saja.
- Permission backend adalah kontrol keamanan; menyembunyikan tombol bukan pengamanan.
- Absensi hanya untuk penempatan berstatus `aktif`; penempatan `selesai` tetap bisa dibaca sebagai histori, tetapi tidak menerima check-in, izin, koreksi, atau jurnal baru.
- Tanggal check-in harus berada di dalam `placements.start_date..end_date`; penempatan aktif yang periodenya belum mulai atau sudah lewat tidak boleh check-in.
- Check-in hanya pada hari kerja `config('pkl.work_days')`, dari `work_start - checkin_open_minutes_before` sampai `work_end`. Di luar jendela itu ditolak dan peserta diarahkan ke koreksi.
- Check-out bebas setelah check-in pada hari yang sama sampai 23.59; pulang cepat atau lembur hanya dicatat, tidak mengubah status. Check-out setelah tengah malam ditolak dan memakai koreksi.
- Satu check-in per penempatan per tanggal (unique index). Check-out hanya setelah check-in pada hari yang sama dan belum pernah check-out.
- Jarak memakai Haversine antara koordinat check-in/out dan koordinat tempat magang; radius diambil dari `places.radius_m`. Jarak ≤ radius dianggap di dalam; akurasi ≤ `max_accuracy_m` dianggap layak.
- Prioritas status check-in: akurasi buruk → `perlu_koreksi`; selain itu di luar radius → `luar_radius`; selain itu lewat `work_start + late_grace_minutes` → `terlambat`; selain itu `hadir`. Tepat pada batas toleransi belum dihitung terlambat.
- `terlambat` dihitung hadir pada rekap; `luar_radius` dan `perlu_koreksi` dihitung alpha sampai koreksi disetujui. Izin/sakit disetujui dihitung hadir, dengan label aslinya.
- Izin/sakit yang sudah disetujui dan mencakup hari ini memblokir check-in. Izin yang masih `diajukan` tidak memblokir, tetapi approval-nya ditolak jika tanggal itu sudah punya absensi.
- Hari kerja, jam masuk/pulang, toleransi terlambat, batas akurasi GPS, batas mundur izin, dan daftar hari libur memakai `config/pkl.php`. Pengaturan lewat UI ditunda.
- Hari libur nasional/sekolah berasal dari `config('pkl.holidays')` (daftar `Y-m-d`) dan tidak dihitung alpha; hari yang tidak ada di `config('pkl.work_days')` juga libur.
- GPS hanya diambil saat check-in/check-out; tidak ada pelacakan berkelanjutan.
- File lampiran/foto disimpan di disk privat (`local`) dan hanya disajikan lewat route ber-otorisasi; nama file diacak.
- Lampiran izin/koreksi opsional: pdf/jpg/jpeg/png maksimal 5 MB.
- Koreksi/izin yang disetujui menyimpan `decided_by`, `decided_at`, dan `decision_note`; approval memakai `lockForUpdate` dan memeriksa ulang konflik.
- Koreksi hanya mengubah status harian menjadi `hadir`; jam masuk/pulang lama dipertahankan, tidak diisi baru.
- Jurnal tidak mensyaratkan absensi hadir pada hari itu; jurnal hanya dibatasi periode penempatan dan tidak boleh tanggal masa depan.
- Foto jurnal hanya diunggah saat membuat entri; edit hanya mengubah teks. Menghapus entri menghapus fotonya.
- Jurnal `divalidasi` tidak dapat diubah/dihapus peserta. Jurnal `ditolak` dapat diperbaiki dan kembali `menunggu`. Komentar tetap boleh setelah validasi.
- Komentar pembimbing lapangan terlihat oleh peserta pemilik jurnal sebagai umpan balik read-only.
- Pembimbing lapangan boleh membuka review absensi read-only lewat `attendance.view`; tombol keputusan hanya untuk `attendance.decide`.
- Monitoring dan rekap hanya untuk staf; peserta memakai `/attendance` sebagai monitoring pribadi.
- Monitoring tanggal lampau menyertakan penempatan `aktif` dan `selesai` yang periodenya mencakup tanggal tersebut; tanggal terpilih tidak boleh melewati hari ini.
- Rekap per siswa menampilkan 30 hari terakhir dan total per status, memakai `AttendanceDay` yang sama dengan monitoring.
- Tidak ada hard delete absensi. Jurnal boleh dihapus peserta selama status `menunggu`/`ditolak`.
- Semua waktu memakai zona `Asia/Jakarta`; format tampilan `dd/mm/yyyy`.
- `public/build` di-rebuild hanya setelah perubahan frontend selesai.

## Review Focus

- Dua check-in bersamaan pada hari yang sama: hanya satu baris tersimpan. Test di Task 3 memakai unique index dan transaksi.
- Check-in di luar jendela 06.00–15.00, di luar periode penempatan, atau saat izin disetujui ditolak. Test di Task 3.
- Check-in di luar radius atau akurasi GPS buruk tidak dihitung hadir sampai koreksi disetujui. Test di Task 3 dan Task 4.
- Prioritas status: akurasi buruk menang atas luar radius, dan luar radius menang atas terlambat. Test di Task 3.
- `terlambat` dihitung hadir; `luar_radius`/`perlu_koreksi` dihitung alpha pada rekap sampai koreksi disetujui; izin/sakit dihitung hadir. Test di Task 2, 4, dan 7.
- Dua koreksi/izin berjalan untuk tanggal yang sama: pengajuan kedua ditolak. Test di Task 4.
- Izin disetujui yang bertabrakan dengan absensi: approval ditolak, bukan menimpa data. Test di Task 4.
- Koreksi hanya untuk hari tanpa absensi, `luar_radius`, atau `perlu_koreksi`; koreksi pada `hadir`/`terlambat` ditolak. Test di Task 4.
- Guru hanya memutuskan/memvalidasi penempatan binaannya; pembimbing lapangan hanya membaca dan berkomentar. Test di Task 3, 4, 5, 6, dan 7.
- Jurnal yang sudah divalidasi tidak boleh diubah peserta; jurnal ditolak dapat diperbaiki dan kembali `menunggu`. Test di Task 5.
- Foto jurnal hanya dibuat saat store; update dengan foto baru ditolak; komentar terlihat peserta. Test di Task 5 dan 6.
- Rekap 30 hari per siswa dan monitoring tanggal lampau menyertakan penempatan `selesai` yang periodenya cocok. Test di Task 7.
- Penempatan selesai tetap bisa dibuka peserta sebagai histori read-only; form check-in/jurnal disembunyikan. Test di Task 3, 5, dan 7.
- File privat tidak bisa diakses pengguna di luar relasi penempatan. Test di Task 4, 5, dan 6.
- Tidak ada N+1 pada monitoring: absensi dan izin tanggal terpilih diambil sekali, lalu diteruskan ke `AttendanceDay`. Test di Task 7 memakai query count atau `preventLazyLoading`.

---

## Keputusan Produk

### Termasuk

- Skema `attendances`, `attendance_corrections`, `leaves`, `journals`, `journal_comments`, enum status, model, dan factory.
- Permission absensi, jurnal, dan monitoring; default role; migration untuk deployment lama.
- Check-in/check-out GPS dengan validasi hari kerja, jam, radius, akurasi, keterlambatan, dan anti-duplikasi.
- Pengajuan izin/sakit dan koreksi absensi oleh peserta; keputusan guru/admin dengan catatan.
- Jurnal harian multi-entri, foto privat maksimal 3, validasi/penolakan guru, perbaikan jurnal ditolak.
- Komentar pembimbing lapangan (tanpa hak validasi).
- Halaman peserta `/attendance` dan `/journals`, halaman staf `/attendance/review`, `/journals/review`, `/monitoring`.
- Ringkasan status harian pada dashboard guru/pembimbing/peserta/admin.
- Test feature, dokumentasi permission, panduan pengujian, dan verifikasi browser.

### Tidak termasuk (ditunda)

- Notifikasi in-app (fase 1.5).
- Ekspor rekap absensi/jurnal ke Excel (fase 1.5).
- Target minimal jurnal dan progres target (fase 1.5).
- Pengaturan hari kerja/jam/radius/hari libur lewat UI; fase ini memakai config.
- Absensi manual oleh admin (FR-D11).
- Mode offline, background location, atau pelacakan lokasi berkelanjutan.
- Penilaian dan dokumen (fase 2).

### Keputusan default

| Topik              | Keputusan                                                                               | Alasan                                                                |
| ------------------ | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Status check-in    | `hadir`, `terlambat`, `luar_radius`, `perlu_koreksi`                                    | Empat hasil nyata check-in; izin/sakit/alpha dihitung saat monitoring |
| Jendela check-in   | `work_start - 60` sampai `work_end` (06.00–15.00)                                       | Config `checkin_open_minutes_before`; di luar jendela memakai koreksi |
| Check-out          | Bebas setelah check-in sampai 23.59 hari yang sama                                      | Pulang cepat/lembur dicatat, tidak mengubah status                    |
| Prioritas status   | Akurasi → radius → terlambat                                                            | Satu status per baris; sinyal buruk tidak boleh lolos sebagai hadir   |
| Terlambat          | Check-in setelah `work_start + late_grace_minutes`                                      | Toleransi dapat diubah di config tanpa migrasi                        |
| Luar radius        | Tetap disimpan sebagai `luar_radius`, bukan ditolak                                     | Histori percobaan check-in jadi bukti untuk koreksi                   |
| Akurasi GPS        | Di atas `max_accuracy_m` menjadi `perlu_koreksi`                                        | Sinyal buruk tidak otomatis dianggap hadir                            |
| Rekap status       | `terlambat` hadir; `luar_radius`/`perlu_koreksi` alpha sampai koreksi; izin/sakit hadir | Sesuai BR-06 dan BR-08                                                |
| Koreksi disetujui  | Status hari itu menjadi `hadir`, `source = correction`; jam lama dipertahankan          | Guru memutuskan, bukan peserta                                        |
| Koreksi yang boleh | Hanya tanpa absensi, `luar_radius`, atau `perlu_koreksi`                                | `hadir`/`terlambat` tidak perlu diubah                                |
| Izin disetujui     | Dihitung hadir di rekap dengan label `izin`/`sakit`                                     | Sesuai BR-08                                                          |
| Izin vs check-in   | Izin disetujui memblokir check-in hari itu                                              | Mencegah data kontradiktif                                            |
| Mundur izin        | Maksimal 7 hari ke belakang                                                             | Config `max_leave_backdate_days`; sakit bisa dilaporkan terlambat     |
| Lampiran           | Opsional, pdf/jpg/jpeg/png maksimal 5 MB                                                | Tidak membebani pengajuan yang tidak punya surat                      |
| Alpha              | Dihitung untuk hari kerja yang sudah lewat (bukan hari ini) tanpa absensi/izin          | Tidak perlu cron penanda alpha                                        |
| Hari libur         | Hari non-kerja (`work_days`) dan `pkl.holidays` tidak dihitung alpha                    | Menghindari alpha palsu pada libur nasional                           |
| Jurnal per hari    | Boleh lebih dari satu entri                                                             | Sesuai FR-E2                                                          |
| Foto jurnal        | Maksimal 3, jpg/jpeg/png, maksimal 5 MB per file; hanya saat create                     | Sesuai FR-E1; edit teks saja agar sederhana                           |
| Validasi jurnal    | Guru binaan atau admin; pembimbing lapangan hanya komentar                              | Sesuai FR-E3/E7                                                       |
| Komentar           | Terlihat peserta pemilik jurnal sebagai read-only                                       | Umpan balik pembimbing harus sampai ke peserta                        |
| Penghapusan jurnal | Hanya pemilik dan status `menunggu`/`ditolak`                                           | Histori validasi tidak boleh hilang                                   |
| Penempatan selesai | Halaman peserta read-only; tidak ada check-in/jurnal baru                               | Histori tetap dapat diakses                                           |
| Monitoring         | Staf saja; tanggal lampau mengikuti periode penempatan                                  | Peserta memakai `/attendance`; rekap historis tetap benar             |
| Review absensi     | Guru/admin memutuskan; pembimbing read-only lewat `attendance.view`                     | Permission tetap dipakai dan scope tetap ketat                        |
| Status harian      | Enum `DailyStatus`, bukan string lepas                                                  | Menghindari drift antara helper, controller, dan UI                   |
| File               | Disk `local`, route ber-otorisasi                                                       | File tidak dapat diakses langsung                                     |

---

## File Map

**Backend**

- Create: `database/migrations/2026_12_04_000009_create_attendances_table.php`
- Create: `database/migrations/2026_12_04_000010_create_attendance_corrections_table.php`
- Create: `database/migrations/2026_12_04_000011_create_leaves_table.php`
- Create: `database/migrations/2026_12_04_000012_create_journals_table.php`
- Create: `database/migrations/2026_12_04_000013_create_journal_comments_table.php`
- Create: `database/migrations/2026_12_04_000014_grant_attendance_journal_permissions_to_default_roles.php`
- Create: `app/Enums/AttendanceStatus.php`
- Create: `app/Enums/DailyStatus.php`
- Create: `app/Enums/ApprovalStatus.php`
- Create: `app/Enums/LeaveType.php`
- Create: `app/Enums/JournalStatus.php`
- Create: `app/Models/Attendance.php`
- Create: `app/Models/AttendanceCorrection.php`
- Create: `app/Models/Leave.php`
- Create: `app/Models/Journal.php`
- Create: `app/Models/JournalComment.php`
- Create: `database/factories/AttendanceFactory.php`
- Create: `database/factories/AttendanceCorrectionFactory.php`
- Create: `database/factories/LeaveFactory.php`
- Create: `database/factories/JournalFactory.php`
- Create: `database/factories/JournalCommentFactory.php`
- Create: `app/Support/Geo.php`
- Create: `app/Support/AttendanceDay.php`
- Create: `config/pkl.php`
- Create: `app/Http/Controllers/AttendanceController.php`
- Create: `app/Http/Controllers/AttendanceCorrectionController.php`
- Create: `app/Http/Controllers/LeaveController.php`
- Create: `app/Http/Controllers/JournalController.php`
- Create: `app/Http/Controllers/JournalCommentController.php`
- Create: `app/Http/Controllers/MonitoringController.php`
- Create: `app/Http/Requests/Attendance/CheckInRequest.php`
- Create: `app/Http/Requests/Attendance/CheckOutRequest.php`
- Create: `app/Http/Requests/Attendance/StoreCorrectionRequest.php`
- Create: `app/Http/Requests/Attendance/DecideCorrectionRequest.php`
- Create: `app/Http/Requests/Attendance/StoreLeaveRequest.php`
- Create: `app/Http/Requests/Attendance/DecideLeaveRequest.php`
- Create: `app/Http/Requests/Journals/StoreJournalRequest.php`
- Create: `app/Http/Requests/Journals/UpdateJournalRequest.php`
- Create: `app/Http/Requests/Journals/RejectJournalRequest.php`
- Create: `app/Http/Requests/Journals/StoreJournalCommentRequest.php`
- Modify: `app/Enums/Permission.php`
- Modify: `database/seeders/RolePermissionSeeder.php`
- Modify: `app/Models/Placement.php`
- Modify: `app/Http/Controllers/DashboardController.php`
- Modify: `routes/web.php`

**Frontend**

- Create: `resources/js/pages/attendance/index.tsx`
- Create: `resources/js/pages/attendance/review.tsx`
- Create: `resources/js/pages/journals/index.tsx`
- Create: `resources/js/pages/journals/review.tsx`
- Create: `resources/js/pages/monitoring/index.tsx`
- Create: `resources/js/pages/monitoring/show.tsx`
- Modify: `resources/js/pages/dashboard.tsx`
- Modify: `resources/js/components/app-sidebar.tsx`
- Reuse: `StatusBadge`, `SmoothSwitch`, `Dialog`, `Input`, `Textarea`, `Select`, `Table`, `Button`, `InputError`, `useForm`.

**Tests dan dokumentasi**

- Create: `tests/Feature/AttendanceManagementTest.php`
- Create: `tests/Feature/JournalManagementTest.php`
- Create: `tests/Feature/MonitoringTest.php`
- Modify: `tests/Feature/DashboardTest.php`
- Modify: `docs/PRD-e-PKL.md`
- Modify: `docs/PERMISSIONS.md`
- Modify: `docs/PANDUAN-PENGUJIAN.md`
- Modify: `README.md`

## Interfaces

### Enum

```php
enum AttendanceStatus: string
{
    case Hadir = 'hadir';
    case Terlambat = 'terlambat';
    case LuarRadius = 'luar_radius';
    case PerluKoreksi = 'perlu_koreksi';

    public function label(): string;
    public function badgeVariant(): string; // active|warning|inactive
}

enum DailyStatus: string
{
    case Hadir = 'hadir';
    case Terlambat = 'terlambat';
    case Izin = 'izin';
    case Sakit = 'sakit';
    case LuarRadius = 'luar_radius';
    case PerluKoreksi = 'perlu_koreksi';
    case Alpha = 'alpha';
    case BelumCheckIn = 'belum_checkin';
    case Libur = 'libur';
    case DiLuarPeriode = 'di_luar_periode';

    public function label(): string;
    public function badgeVariant(): string; // active|warning|inactive
    public function countsAsPresent(): bool; // hadir, terlambat, izin, sakit
    public function countsAsAlpha(): bool;   // alpha, luar_radius, perlu_koreksi
}

enum ApprovalStatus: string
{
    case Diajukan = 'diajukan';
    case Disetujui = 'disetujui';
    case Ditolak = 'ditolak';
}

enum LeaveType: string
{
    case Izin = 'izin';
    case Sakit = 'sakit';
}

enum JournalStatus: string
{
    case Menunggu = 'menunggu';
    case Divalidasi = 'divalidasi';
    case Ditolak = 'ditolak';
}
```

`AttendanceStatus` hanya menyimpan hasil check-in; izin/sakit/alpha/libur/belum check-in adalah `DailyStatus` untuk monitoring dan rekap.

### Model dan helper

- `Attendance` fillable/cast: `placement_id`, `date`, `check_in_at`, `check_in_lat`, `check_in_lng`, `check_in_distance`, `check_in_accuracy`, `check_in_status`, `check_out_at`, `check_out_lat`, `check_out_lng`, `check_out_distance`, `check_out_accuracy`, `source`, `note`.
- `AttendanceCorrection` fillable/cast: `placement_id`, `attendance_id`, `date`, `reason`, `attachment_path`, `status`, `decided_by`, `decided_at`, `decision_note`.
- `Leave` fillable/cast: `placement_id`, `type`, `start_date`, `end_date`, `reason`, `attachment_path`, `status`, `decided_by`, `decided_at`, `decision_note`.
- `Journal` fillable/cast: `placement_id`, `date`, `title`, `description`, `photos`, `status`, `review_note`, `reviewed_by`, `reviewed_at`.
- `JournalComment` fillable: `journal_id`, `user_id`, `body`.
- `Placement` menambah relasi `attendances()`, `corrections()`, `leaves()`, `journals()` dan scope `visibleTo(Builder $query, User $user)`; admin (`placements.manage`) melihat semua, guru dengan `teacher_id` miliknya, pembimbing lapangan dengan `supervisor_id` miliknya, selain itu tidak ada.
- `Geo::distanceMeters(float $lat1, float $lng1, float $lat2, float $lng2): float` memakai Haversine (radius bumi 6.371.000 m); jarak dan akurasi dibulatkan ke meter terdekat sebelum disimpan.
- `AttendanceDay::resolve(Placement $placement, Carbon $date, ?Attendance $attendance = null, ?Leave $leave = null): DailyStatus` dengan urutan: di luar periode → libur (termasuk `pkl.holidays`) → izin/sakit disetujui → absensi (status check-in) → alpha bila hari kerja sudah lewat → belum check-in. Pemanggil wajib mengirim baris hasil eager load; helper tidak query sendiri agar monitoring tidak N+1.
- `AttendanceDay` dipakai dashboard, monitoring, dan rekap; total rekap dihitung dari `DailyStatus::countsAsPresent()` dan `countsAsAlpha()` agar definisi “hadir” dan “alpha” tidak berbeda antar halaman.
- `AttendanceController@index` memakai penempatan terbaru berstatus `aktif` atau `selesai` untuk read-only; hanya check-in/out/izin/koreksi yang memakai penempatan aktif.

### Controller

```php
final class AttendanceController extends Controller
{
    public function index(Request $request): Response;                  // peserta; read-only jika penempatan selesai
    public function review(Request $request): Response;                // guru/admin; pembimbing read-only
    public function checkIn(CheckInRequest $request): RedirectResponse;
    public function checkOut(CheckOutRequest $request): RedirectResponse;
}

final class AttendanceCorrectionController extends Controller
{
    public function store(StoreCorrectionRequest $request): RedirectResponse;
    public function approve(DecideCorrectionRequest $request, AttendanceCorrection $correction): RedirectResponse;
    public function reject(DecideCorrectionRequest $request, AttendanceCorrection $correction): RedirectResponse;
    public function attachment(Request $request, AttendanceCorrection $correction): StreamedResponse;
}

final class LeaveController extends Controller
{
    public function store(StoreLeaveRequest $request): RedirectResponse;
    public function approve(DecideLeaveRequest $request, Leave $leave): RedirectResponse;
    public function reject(DecideLeaveRequest $request, Leave $leave): RedirectResponse;
    public function attachment(Request $request, Leave $leave): StreamedResponse;
}

final class JournalController extends Controller
{
    public function index(Request $request): Response;                 // peserta; read-only jika penempatan selesai
    public function reviewIndex(Request $request): Response;           // guru/admin/pembimbing
    public function store(StoreJournalRequest $request): RedirectResponse;
    public function update(UpdateJournalRequest $request, Journal $journal): RedirectResponse;
    public function destroy(Request $request, Journal $journal): RedirectResponse;
    public function validateJournal(Request $request, Journal $journal): RedirectResponse;
    public function reject(RejectJournalRequest $request, Journal $journal): RedirectResponse;
    public function photo(Request $request, Journal $journal, int $index): StreamedResponse;
}

final class JournalCommentController extends Controller
{
    public function store(StoreJournalCommentRequest $request, Journal $journal): RedirectResponse;
}

final class MonitoringController extends Controller
{
    public function index(Request $request): Response;                 // staf; filter tanggal/kelas/tempat/status
    public function show(Request $request, Placement $placement): Response; // rekap 30 hari per siswa, staf
}
```

### Route

```php
// Seluruh route di bawah berada di dalam Route::middleware('auth')->group(...).
Route::middleware('permission:attendance.check')->group(function () {
    Route::get('attendance', [AttendanceController::class, 'index'])->name('attendance.index');
    Route::post('attendance/check-in', [AttendanceController::class, 'checkIn'])->name('attendance.check-in');
    Route::post('attendance/check-out', [AttendanceController::class, 'checkOut'])->name('attendance.check-out');
    Route::post('attendance/corrections', [AttendanceCorrectionController::class, 'store'])->name('attendance.corrections.store');
    Route::post('leaves', [LeaveController::class, 'store'])->name('leaves.store');
});

Route::get('attendance/review', [AttendanceController::class, 'review'])
    ->middleware('permission:attendance.decide|attendance.view')
    ->name('attendance.review');

Route::middleware('permission:attendance.decide')->group(function () {
    Route::patch('attendance/corrections/{correction}/approve', [AttendanceCorrectionController::class, 'approve'])->name('attendance.corrections.approve');
    Route::patch('attendance/corrections/{correction}/reject', [AttendanceCorrectionController::class, 'reject'])->name('attendance.corrections.reject');
    Route::patch('leaves/{leave}/approve', [LeaveController::class, 'approve'])->name('leaves.approve');
    Route::patch('leaves/{leave}/reject', [LeaveController::class, 'reject'])->name('leaves.reject');
});

Route::middleware('permission:journals.write')->group(function () {
    Route::get('journals', [JournalController::class, 'index'])->name('journals.index');
    Route::post('journals', [JournalController::class, 'store'])->name('journals.store');
    Route::patch('journals/{journal}', [JournalController::class, 'update'])->name('journals.update');
    Route::delete('journals/{journal}', [JournalController::class, 'destroy'])->name('journals.destroy');
});

Route::get('journals/review', [JournalController::class, 'reviewIndex'])
    ->middleware('permission:journals.review|journals.comment')->name('journals.review.index');
Route::patch('journals/{journal}/validate', [JournalController::class, 'validateJournal'])
    ->middleware('permission:journals.review')->name('journals.validate');
Route::patch('journals/{journal}/reject', [JournalController::class, 'reject'])
    ->middleware('permission:journals.review')->name('journals.reject');
Route::post('journals/{journal}/comments', [JournalCommentController::class, 'store'])
    ->middleware('permission:journals.comment')->name('journals.comments.store');
Route::get('journals/{journal}/photos/{index}', [JournalController::class, 'photo'])
    ->whereNumber('index')->name('journals.photo');

Route::get('attendance/corrections/{correction}/attachment', [AttendanceCorrectionController::class, 'attachment'])->name('attendance.corrections.attachment');
Route::get('leaves/{leave}/attachment', [LeaveController::class, 'attachment'])->name('leaves.attachment');
Route::get('monitoring', [MonitoringController::class, 'index'])
    ->middleware('permission:monitoring.view')->name('monitoring.index');
Route::get('monitoring/{placement}', [MonitoringController::class, 'show'])
    ->middleware('permission:monitoring.view')->name('monitoring.show');
```

### Permission baru

| Permission          | Default role              | Arti                                                          |
| ------------------- | ------------------------- | ------------------------------------------------------------- |
| `attendance.check`  | Peserta                   | Check-in/out, ajukan izin dan koreksi milik sendiri           |
| `attendance.view`   | Guru, Pembimbing Lapangan | Buka review absensi binaan read-only (tanpa tombol keputusan) |
| `attendance.decide` | Guru                      | Putuskan izin/koreksi                                         |
| `journals.write`    | Peserta                   | Tulis, ubah, hapus jurnal sendiri                             |
| `journals.review`   | Guru                      | Validasi/tolak jurnal binaan                                  |
| `journals.comment`  | Pembimbing Lapangan       | Baca dan komentari jurnal binaan                              |
| `monitoring.view`   | Guru, Pembimbing Lapangan | Buka dashboard monitoring harian                              |

Admin selalu menerima seluruh katalog. Migration `000014` memberi permission baru ke role yang sudah ada tanpa menimpa permission kustom.

### Aturan bisnis yang diuji

- Check-in hanya pada hari kerja, dari `work_start - 60` sampai `work_end` (06.00–15.00), untuk penempatan `aktif` yang periodenya mencakup hari ini, satu kali per tanggal.
- Check-in ditolak bila izin/sakit disetujui mencakup hari ini; izin `diajukan` tidak memblokir.
- Prioritas status: akurasi > `max_accuracy_m` → `perlu_koreksi`; selain itu jarak > `places.radius_m` → `luar_radius`; selain itu check-in > `work_start + late_grace_minutes` → `terlambat`; selain itu `hadir`.
- Jarak tepat sama dengan radius dianggap di dalam; akurasi tepat sama dengan batas dianggap layak; check-in tepat pada batas toleransi belum `terlambat`.
- Check-out membutuhkan check-in hari itu, belum check-out, dan masih tanggal yang sama; bebas sebelum/sesudah `work_end`.
- Hari ini tanpa check-in berstatus `belum_checkin`, bukan alpha; alpha baru dihitung untuk hari kerja yang sudah lewat.
- `terlambat` dihitung hadir; `luar_radius` dan `perlu_koreksi` dihitung alpha sampai koreksi disetujui; izin/sakit disetujui dihitung hadir.
- Koreksi hanya untuk tanggal dalam periode penempatan, tidak di masa depan, satu pengajuan berjalan per tanggal, dan hanya untuk hari tanpa absensi/`luar_radius`/`perlu_koreksi`. Koreksi dan izin tidak boleh berjalan bersamaan untuk tanggal yang sama.
- Koreksi disetujui membuat/mengubah absensi hari itu menjadi `hadir` dengan `source = correction`; jam masuk/pulang lama tidak dihapus.
- Izin/sakit harus berada dalam periode penempatan, maksimal 30 hari, mulai paling lambat 7 hari lalu, tidak bertabrakan dengan absensi atau izin `diajukan`/`disetujui` lain.
- Izin disetujui dihitung hadir pada rekap; approval ditolak bila ada absensi di rentang itu.
- Jurnal hanya untuk tanggal dalam periode penempatan dan tidak di masa depan; maksimal 3 foto; foto hanya saat create.
- Jurnal `divalidasi` tidak dapat diubah/dihapus peserta; jurnal `ditolak` dapat diperbaiki dan kembali `menunggu`; komentar tetap boleh setelah validasi.
- Guru hanya memutuskan/memvalidasi penempatan dengan `teacher_id` miliknya; admin semua. Pembimbing lapangan hanya membaca/mengomentari penempatan dengan `supervisor_id` miliknya.
- Pembimbing lapangan boleh membuka `/attendance/review` read-only; tombol setujui/tolak hanya untuk `attendance.decide`.
- `/monitoring` dan rekap hanya staf; peserta memakai `/attendance`. Monitoring tanggal lampau memakai penempatan `aktif`/`selesai` yang periodenya cocok dan tidak menerima tanggal masa depan.
- Penempatan `selesai` menampilkan histori read-only pada `/attendance` dan `/journals`; tidak menerima check-in, izin, koreksi, atau jurnal baru.
- Hari yang tidak ada di `pkl.work_days` dan tanggal di `pkl.holidays` tidak dihitung alpha.
- Semua route file memeriksa relasi penempatan sebelum menyajikan file.

---

### Task 1: Skema, Enum, Model, dan Factory

**Files:**

- Create: `database/migrations/2026_12_04_000009_create_attendances_table.php`
- Create: `database/migrations/2026_12_04_000010_create_attendance_corrections_table.php`
- Create: `database/migrations/2026_12_04_000011_create_leaves_table.php`
- Create: `database/migrations/2026_12_04_000012_create_journals_table.php`
- Create: `database/migrations/2026_12_04_000013_create_journal_comments_table.php`
- Create: `app/Enums/AttendanceStatus.php`, `DailyStatus.php`, `ApprovalStatus.php`, `LeaveType.php`, `JournalStatus.php`
- Create: `app/Models/Attendance.php`, `AttendanceCorrection.php`, `Leave.php`, `Journal.php`, `JournalComment.php`
- Create: `database/factories/AttendanceFactory.php`, `AttendanceCorrectionFactory.php`, `LeaveFactory.php`, `JournalFactory.php`, `JournalCommentFactory.php`
- Modify: `app/Models/Placement.php`
- Test: `tests/Feature/AttendanceManagementTest.php`, `tests/Feature/JournalManagementTest.php`

**Interfaces:**

- `attendances` unique `(placement_id, date)`; index `(date, check_in_status)`.
- `attendance_corrections` dan `leaves` menyimpan status pengajuan serta jejak keputusan.
- `journals.photos` berupa JSON array path; `journal_comments` many-to-one ke jurnal.
- Semua FK penempatan `restrictOnDelete`; FK user keputusan `nullOnDelete`.

- [ ] **Step 1: Tulis test skema yang gagal**

Di `AttendanceManagementTest.php`, buat `test_attendance_schema_casts_and_relationships` dan `test_attendance_unique_per_placement_per_day`. Assert tabel/kolom, cast enum, relasi `placement`, unique index menolak baris kedua. Di `JournalManagementTest.php`, buat `test_journal_schema_casts_photos_and_relationships` (termasuk `journal_comments`).

- [ ] **Step 2: Jalankan test skema**

Run: `php artisan test tests/Feature/AttendanceManagementTest.php --filter=schema` dan `php artisan test tests/Feature/JournalManagementTest.php --filter=schema`
Expected: FAIL karena tabel/model belum ada.

- [ ] **Step 3: Buat migrasi**

`attendances`: `placement_id`, `date`, `check_in_at`, `check_in_lat` decimal(10,7), `check_in_lng` decimal(10,7), `check_in_distance` unsigned int nullable, `check_in_accuracy` unsigned int nullable, `check_in_status` string(20), `check_out_*` nullable, `source` string(20) default `gps`, `note` text nullable, timestamps. `unique(['placement_id', 'date'])`.

`attendance_corrections`: `placement_id`, `attendance_id` nullable, `date`, `reason` text, `attachment_path` nullable, `status` string(20) default `diajukan`, `decided_by` nullable, `decided_at` nullable, `decision_note` text nullable, timestamps; index `(placement_id, date)`, `(status)`.

`leaves`: `placement_id`, `type` string(10), `start_date`, `end_date`, `reason` text, `attachment_path` nullable, `status` string(20) default `diajukan`, `decided_by` nullable, `decided_at` nullable, `decision_note` text nullable, timestamps; index `(placement_id, status)`.

`journals`: `placement_id`, `date`, `title` string(150), `description` text, `photos` json nullable, `status` string(20) default `menunggu`, `review_note` text nullable, `reviewed_by` nullable, `reviewed_at` nullable, timestamps; index `(placement_id, date)`, `(status)`.

`journal_comments`: `journal_id`, `user_id` nullable, `body` text, timestamps; index `journal_id`.

- [ ] **Step 4: Buat enum dan model**

Buat lima enum dengan `label()`/`badgeVariant()`. `AttendanceStatus` hanya 4 hasil check-in; `DailyStatus` berisi 10 status harian dan method `countsAsPresent()`/`countsAsAlpha()`. Model memakai `#[Fillable]` dan `casts()`. `Attendance` meng-cast `date`, `check_in_at`, `check_out_at`, `check_in_status`; `Leave` meng-cast `start_date`, `end_date`, `type`, `status`, `decided_at`; `Journal` meng-cast `date`, `photos` array, `status`, `reviewed_at`.

- [ ] **Step 5: Tambah relasi dan scope placement**

`Placement::attendances()`, `corrections()`, `leaves()`, `journals()`, dan `scopeVisibleTo(Builder $query, User $user)`. `Journal::comments()` dan `commenter()`.

- [ ] **Step 6: Buat factory**

Gunakan relasi factory existing (`PlacementFactory`, `StudentFactory`, `UserFactory`). Default absensi: hari ini, status `hadir`, source `gps`.

- [ ] **Step 7: Jalankan test skema dan migrasi bersih**

Run: `php artisan test tests/Feature/AttendanceManagementTest.php --filter=schema`, `php artisan test tests/Feature/JournalManagementTest.php --filter=schema`, `php artisan migrate:fresh --seed`
Expected: PASS dan migrasi/seeder sukses.

- [ ] **Step 8: Commit**

```bash
git add app database tests/Feature/AttendanceManagementTest.php tests/Feature/JournalManagementTest.php
git commit -m "feat: tambah skema absensi dan jurnal"
```

### Task 2: Permission, Konfigurasi, dan Helper Jarak/Status

**Files:**

- Modify: `app/Enums/Permission.php`, `database/seeders/RolePermissionSeeder.php`
- Create: `database/migrations/2026_12_04_000014_grant_attendance_journal_permissions_to_default_roles.php`
- Create: `config/pkl.php`, `app/Support/Geo.php`, `app/Support/AttendanceDay.php`
- Test: `tests/Feature/DomainPermissionTest.php`, `tests/Feature/AttendanceManagementTest.php`

**Interfaces:**

- Tujuh permission baru dengan grup `Absensi`, `Jurnal`, dan `Monitoring`.
- Config `pkl`: `work_days` (default `[1,2,3,4,5]`), `work_start` `07:00`, `work_end` `15:00`, `late_grace_minutes` `15`, `checkin_open_minutes_before` `60`, `max_accuracy_m` `100`, `max_leave_days` `30`, `max_leave_backdate_days` `7`, `journal_photo_limit` `3`, `attachment_max_kb` `5120`, `holidays` `[]`.
- `Geo::distanceMeters()` dan `AttendanceDay::resolve(..., ?Attendance, ?Leave)` dipakai Task 3–7.

- [ ] **Step 1: Tulis test permission dan helper yang gagal**

Di `DomainPermissionTest.php`, tambahkan test katalog permission dan default role (guru/pembimbing/peserta), termasuk `attendance.view` read-only untuk pembimbing. Di `AttendanceManagementTest.php`, test Haversine dengan dua titik berjarak ±111 m, batas inklusif radius/akurasi/toleransi, dan `AttendanceDay` untuk hadir, terlambat, izin, sakit, alpha, libur (hari non-kerja + `pkl.holidays`), belum check-in hari ini, dan di luar periode memakai `Carbon::setTestNow()`. Assert `DailyStatus::countsAsPresent()` dan `countsAsAlpha()`.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/DomainPermissionTest.php` dan `php artisan test tests/Feature/AttendanceManagementTest.php --filter=helper`
Expected: FAIL.

- [ ] **Step 3: Tambah permission dan default role**

Tambahkan case baru, `label()`, dan `group()`. Update `RolePermissionSeeder::ROLES`: guru mendapat `attendance.view`, `attendance.decide`, `journals.review`, `monitoring.view`; pembimbing lapangan mendapat `attendance.view`, `journals.comment`, `monitoring.view`; peserta mendapat `attendance.check`, `journals.write`.

- [ ] **Step 4: Buat migration grant permission**

Ikuti pola `000008`: `Schema::hasTable('roles')`, `Permission::findOrCreate()` untuk tujuh permission, lalu `givePermissionTo()` hanya untuk role yang ada. Sertakan role `admin` agar deployment lama langsung mendapat katalog baru.

- [ ] **Step 5: Buat config dan helper**

`config/pkl.php` berisi nilai default di atas. `Geo::distanceMeters()` memakai rumus Haversine dengan radius bumi 6.371.000 m. `AttendanceDay::resolve()` menerima `Placement`, `Carbon`, dan baris `Attendance`/`Leave` yang sudah di-eager-load; mengembalikan `DailyStatus`. Urutan pengecekan: tanggal di luar periode → `DiLuarPeriode`; hari non-kerja (`work_days`) atau `pkl.holidays` → `Libur`; izin/sakit `disetujui` → `Izin`/`Sakit`; absensi hari itu → status check-in; hari kerja yang sudah lewat (tanggal < hari ini) → `Alpha`; selain itu `BelumCheckIn`. Hari ini tidak pernah `Alpha`. Helper tidak melakukan query sendiri.

- [ ] **Step 6: Jalankan test**

Run: `php artisan test tests/Feature/DomainPermissionTest.php`, `php artisan test tests/Feature/AttendanceManagementTest.php --filter=helper`, `php artisan migrate:fresh --seed`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add app config database tests
git commit -m "feat: tambah permission dan helper absensi"
```

### Task 3: Check-in dan Check-out GPS

**Files:**

- Create: `app/Http/Controllers/AttendanceController.php`
- Create: `app/Http/Requests/Attendance/CheckInRequest.php`, `CheckOutRequest.php`
- Create: `resources/js/pages/attendance/index.tsx`
- Modify: `routes/web.php`
- Test: `tests/Feature/AttendanceManagementTest.php`

**Interfaces:**

- `index()` mengirim `placement`, `today`, `attendance`, `leaveToday`, `history` (30 hari terakhir sampai `min(hari ini, end_date)`, beririsan dengan periode penempatan), `requests`, `workdays`, `window`, `config`, `canCorrect`, `isReadOnly`.
- `checkIn()` menerima `latitude`, `longitude`, `accuracy`; `checkOut()` menerima tiga field yang sama.
- Error key: `latitude`, `longitude`, `accuracy`, `attendance`.

- [ ] **Step 1: Tulis test check-in/out yang gagal**

Test: check-in tepat waktu → `hadir`; setelah toleransi → `terlambat`; jarak > radius → `luar_radius`; akurasi > batas → `perlu_koreksi`; akurasi buruk + luar radius + telat → `perlu_koreksi`; luar radius + telat → `luar_radius`; tepat di radius/akurasi/toleransi tidak dianggap melanggar; check-in sebelum 06.00 dan setelah 15.00 ditolak; check-in sebelum `start_date`/setelah `end_date` ditolak; hari non-kerja dan `pkl.holidays` ditolak; penempatan nonaktif ditolak; izin/sakit disetujui memblokir check-in; izin `diajukan` tidak memblokir; check-in kedua ditolak; check-out tanpa check-in ditolak; check-out kedua ditolak; check-out sebelum `work_end` tetap boleh; check-out setelah tengah malam ditolak; check-out sukses mengisi waktu dan jarak; peserta tanpa penempatan mendapat 403; penempatan `selesai` bisa membuka halaman read-only tetapi tidak bisa check-in; peserta tanpa penempatan aktif tetapi punya penempatan selesai tetap melihat histori.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/AttendanceManagementTest.php --filter=check`
Expected: FAIL.

- [ ] **Step 3: Implementasi controller**

Helper privat `activePlacement(Request $request): Placement` mengambil `auth()->user()->student` lalu penempatan `aktif` terbaru; abort 403 jika tidak ada. `index()` memakai penempatan terbaru berstatus `aktif` atau `selesai` dan mengirim `isReadOnly = status !== aktif`. `checkIn()` memakai `DB::transaction`, validasi hari kerja, jendela `work_start - checkin_open_minutes_before` sampai `work_end`, periode penempatan, dan izin disetujui; hitung jarak, tentukan status dengan prioritas akurasi → radius → terlambat, lalu `Attendance::create()`. Tangkap `QueryException` unique dan ubah menjadi error validasi "Absensi hari ini sudah tercatat." `checkOut()` mengunci baris absensi hari itu, memastikan `check_in_at` ada, `check_out_at` kosong, dan tanggal masih sama. Simpan jarak/akurasi check-out; tidak ada status check-out baru. `checkOut()` menolak jika penempatan tidak lagi aktif.

- [ ] **Step 4: Buat FormRequest**

Latitude `between:-90,90`, longitude `between:-180,180`, accuracy `integer|min:0|max:10000`. Pesan validasi Indonesia.

- [ ] **Step 5: Bangun halaman peserta**

Kartu status hari ini (badge + teks), nama tempat dan radius, jam kerja, dan jendela check-in 06.00–15.00. Jika izin/sakit disetujui mencakup hari ini, tampilkan status izin dan sembunyikan tombol check-in. Tombol besar **Check-in sekarang** memakai `navigator.geolocation.getCurrentPosition` (`enableHighAccuracy: true`, timeout 15 detik) lalu `POST /attendance/check-in`. Setelah check-in tampilkan tombol **Check-out** (boleh kapan saja sampai 23.59). Jika GPS gagal, di luar radius, akurasi buruk, atau check-in ditolak karena jendela/periode, tampilkan tombol **Ajukan koreksi** dan tautan form izin; jika status tersimpan `luar_radius`/`perlu_koreksi`, tampilkan peringatan bahwa hari itu dihitung alpha sampai koreksi disetujui. Daftar 30 hari terakhir (sampai hari ini atau akhir periode) menampilkan tanggal, status harian, jam masuk/pulang, dan catatan. Jika penempatan `selesai`, tampilkan seluruh histori read-only tanpa tombol check-in/izin/koreksi. Empty state jelas bila belum ada penempatan aktif maupun selesai.

- [ ] **Step 6: Jalankan test dan TypeScript**

Run: `php artisan test tests/Feature/AttendanceManagementTest.php --filter=check`, `npm run types:check`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add app/Http/Controllers/AttendanceController.php app/Http/Requests/Attendance resources/js/pages/attendance routes tests
git commit -m "feat: tambah check-in dan check-out absensi GPS"
```

### Task 4: Izin, Koreksi, dan Keputusan Guru

**Files:**

- Create: `app/Http/Controllers/AttendanceCorrectionController.php`, `LeaveController.php`
- Modify: `app/Http/Controllers/AttendanceController.php`
- Create: `app/Http/Requests/Attendance/StoreCorrectionRequest.php`, `DecideCorrectionRequest.php`, `StoreLeaveRequest.php`, `DecideLeaveRequest.php`
- Create: `resources/js/pages/attendance/review.tsx`
- Modify: `resources/js/pages/attendance/index.tsx`, `routes/web.php`
- Test: `tests/Feature/AttendanceManagementTest.php`

**Interfaces:**

- Koreksi: `date`, `reason`, `attachment` opsional (pdf/jpg/jpeg/png, 5 MB); keputusan `decision_note` opsional untuk setujui, wajib untuk tolak.
- Izin: `type`, `start_date`, `end_date`, `reason`, `attachment` opsional (format dan batas sama); `start_date` paling lambat 7 hari lalu dan rentang maksimal 30 hari.
- `attendance.review` mengirim `corrections` dan `leaves` (masing-masing dipaginasi 20), `canDecide`, `isReadOnly`; pembimbing mendapat `canDecide = false`.

- [ ] **Step 1: Tulis test izin dan koreksi yang gagal**

Test: koreksi untuk hari tanpa absensi; koreksi untuk `luar_radius` dan `perlu_koreksi`; koreksi untuk `hadir`/`terlambat` ditolak; koreksi kedua pada tanggal sama ditolak; koreksi di masa depan/di luar periode ditolak; koreksi saat ada izin `diajukan`/`disetujui` pada tanggal itu ditolak; setujui koreksi membuat absensi `hadir` source `correction` dan mempertahankan jam lama; tolak koreksi wajib catatan; izin rentang > 30 hari ditolak; izin mulai lebih dari 7 hari lalu ditolak; izin bertabrakan absensi ditolak saat approve; izin bertabrakan izin `diajukan`/`disetujui` lain ditolak; izin `ditolak` tidak memblokir pengajuan baru; izin disetujui membuat `AttendanceDay` menjadi `izin`; izin disetujui memblokir check-in hari itu; lampiran opsional diterima, format salah/di atas 5 MB ditolak, file privat tidak bisa diakses pengguna lain; guru lain/pembimbing lapangan tidak bisa memutuskan; peserta tidak bisa memutuskan; dua approval bersamaan tidak menghasilkan konflik (lock).

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/AttendanceManagementTest.php --filter=leave`, `php artisan test tests/Feature/AttendanceManagementTest.php --filter=correction`
Expected: FAIL.

- [ ] **Step 3: Implementasi pengajuan**

`AttendanceCorrectionController@store` dan `LeaveController@store` memakai penempatan aktif milik peserta, transaksi + `lockForUpdate` penempatan, validasi tanggal dalam periode, cek pengajuan berjalan, simpan lampiran privat dengan nama acak. Koreksi hanya diterima bila belum ada absensi atau statusnya `luar_radius`/`perlu_koreksi`, tanggal dalam periode dan tidak di masa depan, tidak bertabrakan dengan izin `diajukan`/`disetujui` pada tanggal itu, dan mengaitkan `attendance_id` bila baris hari itu ada. Izin mulai paling lambat H-7, rentang maksimal 30 hari, tidak bertabrakan dengan izin `diajukan`/`disetujui` lain, dan tidak bertabrakan dengan koreksi `diajukan` pada tanggal mana pun dalam rentang. `attachment()` pada kedua controller memeriksa bahwa pengguna adalah peserta pemilik, guru/pembimbing penempatan, atau admin sebelum menyajikan file.

- [ ] **Step 4: Implementasi keputusan**

`AttendanceController@review` memakai `Placement::visibleTo()` untuk membatasi pengajuan, memisahkan tab koreksi/izin, dan mengirim `canDecide = $request->user()->can('attendance.decide')`. `approve`/`reject` hanya untuk guru pemilik `teacher_id` atau admin (`placements.manage`). Bungkus keputusan dengan `DB::transaction`, kunci baris pengajuan + penempatan, dan periksa ulang status `diajukan`. Koreksi disetujui: `updateOrCreate` absensi tanggal itu dengan `check_in_status = hadir`, `source = correction`; jangan hapus `check_in_at`/`check_out_at`/jarak yang sudah ada. Izin disetujui: tolak jika ada absensi pada rentang, izin `diajukan`/`disetujui` lain yang bertabrakan, atau koreksi `diajukan` pada tanggal mana pun dalam rentang, lalu isi audit. `reject` mewajibkan catatan. Setelah approval izin, check-in pada tanggal itu otomatis diblokir.

- [ ] **Step 5: Bangun halaman review dan form peserta**

Tab **Koreksi** dan **Izin** di `/attendance/review` dengan detail alasan, lampiran, aksi Setujui/Tolak dan catatan. Pembimbing lapangan melihat tab dan detail yang sama tanpa tombol keputusan (`canDecide = false`). Di `/attendance`, tambahkan modal koreksi (tanggal, alasan, lampiran) dan modal izin (jenis, rentang, alasan, lampiran); tampilkan bantuan format pdf/jpg/jpeg/png maksimal 5 MB dan bahwa tanggal izin paling lambat 7 hari lalu. Tampilkan status pengajuan berjalan dan catatan keputusan. Sembunyikan form pengajuan saat penempatan selesai.

- [ ] **Step 6: Jalankan test**

Run: `php artisan test tests/Feature/AttendanceManagementTest.php --filter=leave` dan `--filter=correction`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add app/Http/Controllers app/Http/Requests/Attendance resources/js/pages/attendance routes tests
git commit -m "feat: tambah izin dan koreksi absensi"
```

### Task 5: Jurnal Harian, Foto, dan Validasi Guru

**Files:**

- Create: `app/Http/Controllers/JournalController.php`
- Create: `app/Http/Requests/Journals/StoreJournalRequest.php`, `UpdateJournalRequest.php`, `RejectJournalRequest.php`
- Create: `resources/js/pages/journals/index.tsx`, `resources/js/pages/journals/review.tsx`
- Modify: `routes/web.php`
- Test: `tests/Feature/JournalManagementTest.php`

**Interfaces:**

- Peserta: `index()` mengirim `placement`, `journals` (termasuk komentar, dipaginasi 15), `canWrite`, `isReadOnly`.
- Staf: `reviewIndex()` mengirim `journals` (dipaginasi 20), filter, `canReview`, `canComment`; `canComment = can('journals.comment')` sehingga guru tidak mendapat tombol komentar.
- `photos` maksimal 3, jpg/jpeg/png, 5 MB per file; hanya saat store; disimpan di disk `local` folder `journals`.
- `UpdateJournalRequest` tidak menerima field `photos`; kiriman foto saat edit ditolak 422 agar perilaku jelas.
- File route memeriksa pemilik/guru/pembimbing/admin sebelum menyajikan foto.

- [ ] **Step 1: Tulis test jurnal yang gagal**

Test: peserta membuat dua entri pada hari sama; tanggal di luar periode/di masa depan ditolak; lebih dari 3 foto ditolak; format foto salah/di atas 5 MB ditolak; foto tersimpan privat; update dengan foto baru ditolak 422; guru binaan memvalidasi; guru lain ditolak; pembimbing lapangan tidak bisa memvalidasi; tolak wajib catatan; jurnal ditolak dapat diubah dan kembali `menunggu`; update jurnal divalidasi ditolak; jurnal divalidasi tidak dapat dihapus; pengguna lain tidak bisa mengakses foto; index foto di luar rentang 404; peserta dengan penempatan selesai hanya bisa membaca histori dan tidak bisa store/update/destroy; komentar tampil pada payload peserta sebagai read-only; jurnal tidak mensyaratkan absensi hadir.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/JournalManagementTest.php --filter=journal`
Expected: FAIL.

- [ ] **Step 3: Implementasi CRUD peserta**

`index` memakai penempatan terbaru berstatus `aktif` atau `selesai` dengan `isReadOnly`; `store`/`update`/`destroy` hanya memakai penempatan aktif. Tanggal harus dalam `start_date..end_date` dan tidak melewati hari ini. `update`/`destroy` hanya saat status `menunggu` atau `ditolak`; `update` hanya mengubah `title`/`description`/`date`, mereset status ke `menunggu`, dan membersihkan `review_note`, `reviewed_by`, `reviewed_at`. `UpdateJournalRequest` menolak `photos`. Hapus semua file foto saat entri dihapus.

- [ ] **Step 4: Implementasi validasi dan akses file**

`reviewIndex` memakai `Placement::visibleTo()` dan relasi jurnal. `validateJournal`/`reject` hanya guru pemilik atau admin, hanya dari status `menunggu`, dan memakai transaksi + `lockForUpdate`. `photo` memeriksa akses ke penempatan jurnal, memastikan indeks ada di array `photos`, lalu mengembalikan `Storage::disk('local')->response()` dengan `Content-Disposition: inline`; indeks tidak valid → 404.

- [ ] **Step 5: Bangun halaman peserta dan staf**

`/journals` peserta: form create dengan tanggal, judul, deskripsi, maksimal 3 foto (jpg/jpeg/png, 5 MB) dan pratinjau; edit hanya teks tanpa input foto; daftar jurnal dengan badge status, catatan guru, dan komentar pembimbing read-only; tombol edit/hapus hanya saat `menunggu`/`ditolak`. Jika penempatan selesai, seluruh daftar read-only tanpa form. `/journals/review` staf: filter siswa/tanggal/status, detail jurnal, komentar, tombol **Validasi** dan **Tolak** (catatan wajib) untuk guru/admin; pembimbing lapangan melihat mode baca dan hanya bisa mengirim komentar.

- [ ] **Step 6: Jalankan test dan TypeScript**

Run: `php artisan test tests/Feature/JournalManagementTest.php --filter=journal`, `npm run types:check`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add app/Http/Controllers/JournalController.php app/Http/Requests/Journals resources/js/pages/journals routes tests
git commit -m "feat: tambah jurnal harian dan validasi guru"
```

### Task 6: Komentar Pembimbing Lapangan

**Files:**

- Create: `app/Http/Controllers/JournalCommentController.php`
- Create: `app/Http/Requests/Journals/StoreJournalCommentRequest.php`
- Modify: `resources/js/pages/journals/review.tsx`, `routes/web.php`
- Test: `tests/Feature/JournalManagementTest.php`

**Interfaces:**

- `body` wajib 3–500 karakter.
- Hanya admin atau pembimbing lapangan penempatan yang boleh menulis komentar; guru hanya memvalidasi/menolak.
- Peserta pemilik jurnal boleh membaca komentar pada payload `/journals`; peserta tidak boleh menulis komentar.

- [ ] **Step 1: Tulis test komentar yang gagal**

Test: pembimbing lapangan binaan berkomentar; pembimbing lain ditolak; guru ditolak; admin boleh; peserta pemilik bisa membaca komentar di payload `/journals`; peserta tidak boleh menulis; komentar tampil di payload review; komentar tetap bisa ditulis setelah jurnal divalidasi; pengguna di luar penempatan tidak bisa membaca komentar.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/JournalManagementTest.php --filter=comment`
Expected: FAIL.

- [ ] **Step 3: Implementasi komentar**

Validasi akses lewat `Placement::visibleTo()` dan relasi jurnal. Simpan komentar, redirect dengan flash sukses.

- [ ] **Step 4: Tampilkan komentar di UI**

Bagian komentar pada detail jurnal: daftar komentar dengan nama dan waktu, textarea untuk pengguna yang berhak, tombol kirim. Pembimbing lapangan tidak melihat tombol validasi/tolak.

- [ ] **Step 5: Jalankan test**

Run: `php artisan test tests/Feature/JournalManagementTest.php --filter=comment`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/Http/Controllers/JournalCommentController.php app/Http/Requests/Journals resources/js/pages/journals routes tests
git commit -m "feat: tambah komentar jurnal pembimbing lapangan"
```

### Task 7: Monitoring Harian, Dashboard, dan Navigasi

**Files:**

- Create: `app/Http/Controllers/MonitoringController.php`
- Create: `resources/js/pages/monitoring/index.tsx`, `resources/js/pages/monitoring/show.tsx`
- Modify: `app/Http/Controllers/DashboardController.php`, `resources/js/pages/dashboard.tsx`, `resources/js/components/app-sidebar.tsx`
- Modify: `routes/web.php`
- Test: `tests/Feature/MonitoringTest.php`, `tests/Feature/DashboardTest.php`

**Interfaces:**

- `monitoring.index` mengirim `date`, `rows` (dipaginasi 50), `summary`, `options`, `canDecide` (false untuk pembimbing).
- `monitoring.show` mengirim `date`, `placement`, `days` (30 hari terakhir sampai tanggal terpilih, dibatasi periode penempatan dan hari ini), `summary` total hadir/terlambat/izin/sakit/alpha, dan `canDecide`.
- Dashboard `assigned` mengirim ringkasan hari ini + maksimal 5 peserta; `own` mengirim status absensi dan jumlah jurnal hari ini; `all` mengirim ringkasan seluruh sekolah. Ringkasan memakai `DailyStatus` yang sama dengan monitoring.
- Sidebar: peserta melihat **Absensi Saya** dan **Jurnal Saya**; guru melihat **Monitoring**, **Validasi Jurnal**, **Review Absensi**; pembimbing lapangan melihat **Monitoring**, **Jurnal Binaan**, dan **Review Absensi** (read-only).

- [ ] **Step 1: Tulis test monitoring dan dashboard yang gagal**

Test: guru hanya melihat binaan; admin melihat semua; pembimbing lapangan hanya binaan; peserta mendapat 403 di `/monitoring` dan `/monitoring/{placement}`; status hari ini benar untuk hadir, terlambat, izin, sakit, alpha, libur, belum check-in, dan di luar periode; `terlambat` masuk hitungan hadir, `luar_radius`/`perlu_koreksi` masuk alpha, izin/sakit masuk hadir; filter tanggal/kelas/tempat/status bekerja; tanggal masa depan diklem ke hari ini; tanggal lampau menampilkan penempatan `selesai` yang periodenya cocok; rekap 30 hari hanya memuat hari dalam periode dan totalnya konsisten; rekap penempatan `selesai` tetap berisi 30 hari terakhir periode; pembimbing bisa membuka `/attendance/review` read-only dan tidak bisa approve/reject; dashboard `assigned`/`own`/`all` memuat ringkasan yang sesuai; tidak ada N+1 saat memuat 50 baris monitoring.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/MonitoringTest.php`, `php artisan test tests/Feature/DashboardTest.php`
Expected: FAIL.

- [ ] **Step 3: Implementasi monitoring**

Query penempatan yang periodenya mencakup tanggal terpilih dan statusnya `aktif` atau `selesai`, dengan `visibleTo()`, eager load siswa/kelas/jurusan/tempat/guru/pembimbing, absensi tanggal terpilih, izin yang mencakup tanggal, dan hitung jurnal hari itu. Batasi tanggal maksimal hari ini. Petakan setiap baris dengan `AttendanceDay::resolve()` memakai baris yang sudah dimuat (tanpa query per baris). Filter: tanggal, kelas, tempat, status. Filter status diterapkan pada hasil pemetaan sebelum paginasi manual `LengthAwarePaginator` (dataset per tanggal kecil). `summary` memakai `DailyStatus::countsAsPresent()`/`countsAsAlpha()`.

`show()` menerima `date` (default hari ini, dibatasi maksimal hari ini), mengambil satu penempatan yang boleh dilihat, menyusun 30 hari terakhir sampai `min(date, end_date)` dan tidak lebih awal dari `start_date`, memakai `AttendanceDay` yang sama, dan menghitung total hadir/terlambat/izin/sakit/alpha. **Rekap tidak memakai status penempatan `aktif` saja dan tidak berpatokan pada hari ini saja** agar penempatan `selesai` tetap punya histori.

- [ ] **Step 4: Bangun halaman monitoring**

Tabel responsif `min-w-[920px]` dengan wrapper overflow; filter di atas; ringkasan kartu status; baris berisi peserta, kelas, tempat, jam masuk/pulang, jumlah jurnal, badge status, dan tautan **Rekap** ke `/monitoring/{placement}?date={tanggal}`. Halaman rekap menampilkan 30 hari terakhir sampai tanggal terpilih dalam tabel read-only (tanggal, status, jam masuk/pulang, catatan) plus kartu total hadir/terlambat/izin/sakit/alpha; tombol kembali mempertahankan filter tanggal. Empty state jelas. Pembimbing tidak melihat tombol keputusan. Aksi keputusan koreksi/izin tetap di `/attendance/review`; tautkan dari baris bila ada pengajuan.

- [ ] **Step 5: Update dashboard dan sidebar**

Dashboard guru/pembimbing menampilkan ringkasan hari ini dan daftar peserta binaan; peserta menampilkan tombol cepat ke absensi/jurnal dan status hari ini; admin menampilkan ringkasan sekolah. Tambahkan menu kondisional sesuai permission: peserta tidak melihat menu staf, pembimbing melihat Review Absensi read-only, dan tautan rekap hanya untuk staf. Jika penempatan peserta selesai, dashboard menampilkan tautan histori read-only, bukan ajakan check-in.

- [ ] **Step 6: Jalankan test dan TypeScript**

Run: `php artisan test tests/Feature/MonitoringTest.php`, `php artisan test tests/Feature/DashboardTest.php`, `npm run types:check`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add app/Http/Controllers resources/js/pages/monitoring resources/js/pages/dashboard.tsx resources/js/components/app-sidebar.tsx routes tests
git commit -m "feat: tambah monitoring harian dan dashboard binaan"
```

### Task 8: Dokumentasi, Build, dan Verifikasi Penuh

**Files:**

- Modify: `docs/PRD-e-PKL.md`, `docs/PERMISSIONS.md`, `docs/PANDUAN-PENGUJIAN.md`, `README.md`
- Modify only files that fail verification.

- [ ] **Step 1: Update PRD**

Tandai Fase 1.4 selesai setelah verifikasi; perbarui status implementasi, daftar tabel (`attendances`, `attendance_corrections`, `leaves`, `journals`, `journal_comments`), jumlah test aktual, dan catatan bahwa notifikasi/ekspor/target jurnal/pengaturan libur lewat UI masih ditunda. Catat keputusan produk 5 Desember 2026 (jendela check-in, prioritas status, rekap, izin, koreksi, jurnal, monitoring, hari libur) agar tidak hilang dari PRD.

- [ ] **Step 2: Update permission dan panduan**

`docs/PERMISSIONS.md`: tambah tujuh permission, default role, dan catatan bahwa `attendance.view` hanya read-only. `docs/PANDUAN-PENGUJIAN.md`: tambah skenario absensi (check-in dalam/luar radius, GPS gagal, di luar jendela 06.00–15.00, izin disetujui memblokir check-in, izin mundur maksimal 7 hari, koreksi, approve/reject), jurnal (multi-entri, foto hanya saat create, validasi, tolak, perbaikan, komentar terlihat peserta), monitoring harian + rekap 30 hari, monitoring tanggal lampau, pembimbing read-only, penempatan selesai read-only, dan hari libur; perbarui header jumlah test aktual.

- [ ] **Step 3: Update README**

Tandai Fase 1.4 selesai hanya setelah verifikasi; sebut ringkas fitur dan perintah test terbaru.

- [ ] **Step 4: Verifikasi backend**

Run:

```bash
php artisan migrate:fresh --seed
php artisan test
vendor/bin/phpstan analyse --no-progress
vendor/bin/pint --test
git diff --check
```

Expected: seluruh test lulus; PHPStan tidak menambah temuan baru dari baseline 31; Pint dan diff check bersih.

- [ ] **Step 5: Verifikasi frontend dan build**

Run:

```bash
npm run types:check
npm run build
```

Expected: keduanya exit 0; `public/build` berubah sesuai aset baru.

- [ ] **Step 6: Verifikasi browser**

Jalankan `.\start.bat serve`. Sebelum uji, siapkan penempatan `aktif` untuk akun peserta (penempatan demo saat ini `Selesai`): ajukan lewat `/my-placement`, setujui lewat `/placements`, dan pastikan tempat magang aktif punya koordinat/radius. Uji dengan akun peserta, guru, pembimbing lapangan, dan admin: check-in dalam radius, check-in luar radius, akurasi buruk/GPS gagal, check-in di luar jendela 06.00–15.00 (ubah config sementara atau uji lewat test otomatis), izin/sakit, izin disetujui memblokir check-in, koreksi, approve/reject, validasi/tolak jurnal, komentar terlihat peserta, monitoring harian, rekap 30 hari, monitoring tanggal lampau, pembimbing read-only, dan penempatan selesai read-only. Catat hasil yang benar-benar teramati; jika server/akun tidak tersedia, tulis "belum dijalankan", jangan mengklaim lulus.

- [ ] **Step 7: Commit akhir**

```bash
git add -A
git commit -m "docs: dokumentasikan fase absensi dan jurnal"
```

## Acceptance Criteria

- Check-in hanya berhasil pada hari kerja, pukul 06.00–15.00, dalam periode penempatan aktif, dan satu kali per tanggal.
- Check-in ditolak bila izin/sakit disetujui mencakup hari itu; izin `diajukan` tidak memblokir.
- Prioritas status berjalan: akurasi buruk → `perlu_koreksi`, lalu luar radius → `luar_radius`, lalu terlambat → `terlambat`, selain itu `hadir`.
- Check-in di luar radius/akurasi buruk ditandai `luar_radius`/`perlu_koreksi`, bukan hadir sampai koreksi disetujui.
- Check-out hanya setelah check-in, belum check-out, dan masih hari yang sama; waktu serta jarak tersimpan.
- Hari ini tanpa check-in berstatus `belum_checkin`, bukan alpha; alpha hanya untuk hari kerja yang sudah lewat.
- `terlambat` dihitung hadir; `luar_radius`/`perlu_koreksi` dihitung alpha; izin/sakit disetujui dihitung hadir.
- Peserta dapat mengajukan izin/sakit (mulai maksimal 7 hari mundur, rentang maksimal 30 hari) dan koreksi status harian dalam periode penempatan; guru/admin memutuskan dengan catatan.
- Koreksi disetujui memperbaiki status absensi hari itu tanpa menghapus jam lama; izin disetujui menghitung hadir pada rekap.
- Jurnal mendukung banyak entri per hari, maksimal 3 foto privat saat create, validasi/tolak guru, perbaikan jurnal ditolak, dan komentar terlihat peserta.
- Pembimbing lapangan dapat membaca review absensi dan berkomentar jurnal tanpa bisa memutuskan/memvalidasi.
- Monitoring harian, rekap 30 hari per siswa, dan dashboard memakai `DailyStatus` yang sama dan menghormati batas akses.
- Monitoring tanggal lampau menampilkan penempatan `selesai` yang periodenya cocok; tanggal masa depan ditolak.
- Penempatan selesai tetap bisa dibuka peserta sebagai histori read-only; tidak ada check-in/jurnal baru.
- Hari yang tidak ada di `pkl.work_days` dan tanggal di `pkl.holidays` tidak dihitung alpha.
- Dashboard dan sidebar menyesuaikan peran; peserta tidak melihat menu staf dan sebaliknya.
- File privat tidak dapat diakses tanpa relasi penempatan.
- Seluruh test, TypeScript, build, Pint, dan diff check lulus; PHPStan tidak menambah temuan baru.
- Dokumentasi diperbarui dengan angka dan hasil verifikasi aktual.

## Deferred Decisions

- Notifikasi in-app saat validasi/keputusan/komentar (fase 1.5).
- Ekspor rekap absensi/jurnal ke Excel dan rekap lebih dari 30 hari (fase 1.5).
- Target minimal jurnal dan progres target (fase 1.5).
- Pengaturan hari kerja/jam/radius/hari libur lewat UI (fase 1.5); fase ini memakai config.
- Absensi manual admin dan koreksi massal (FR-D11).
- Koreksi jam masuk/pulang dan koreksi pada status `hadir`/`terlambat`.
- Edit/tambah/hapus foto jurnal setelah create.
- Halaman `/monitoring` untuk peserta; fase ini memakai `/attendance`.
- Status check-out terpisah (pulang cepat/lembur) dan validasi radius check-out.
- Pemetaan jam kerja per tempat magang atau per hari (mis. Jumat lebih pendek).
- Tanda tangan/catatan pembimbing lapangan pada rekap resmi.
- Penilaian dan dokumen PDF (fase 2).
