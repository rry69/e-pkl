# Penempatan Peserta (Fase 1.3b) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun alur penempatan peserta PKL dari pengajuan sampai selesai, dengan relasi peserta–tempat–guru pembimbing–pembimbing lapangan, validasi kuota per tahun ajaran, persetujuan guru/admin, dan proteksi satu penempatan berjalan per peserta per tahun ajaran.

**Architecture:** Tabel `placements` menyimpan satu pengajuan/penempatan per baris; status di-cast ke enum `PlacementStatus`. Akun `guru` dan `pembimbing_lapangan` tetap memakai tabel `users`; pembimbing lapangan mendapat kolom `place_id` agar hanya bisa ditugaskan ke tempatnya. Semua invariant (satu penempatan berjalan, kuota, transisi status) dijaga di `PlacementController` dalam transaksi database dengan row lock. Dua halaman Inertia terpisah: `/placements` untuk admin/guru dan `/my-placement` untuk peserta.

**Tech Stack:** Laravel 13, PHP 8.4, MySQL 8.4, Eloquent, Inertia 3, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Kokonut UI, PHPUnit, Larastan/PHPStan level 7, Pint.

**Spec:** `docs/PRD-e-PKL.md` (FR-C1–C6, BR-01/02/13, Lampiran A) dan keputusan produk di dokumen ini.

## Global Constraints

- Satu sekolah; tidak ada multi-tenant.
- Bahasa UI Indonesia, mobile-first 360 px, label dan pesan validasi jelas, status tidak hanya dibedakan warna.
- Permission backend adalah kontrol keamanan; menyembunyikan tombol bukan pengamanan.
- Kuota dihitung per tempat per tahun ajaran dari status `aktif` dan `selesai`. Status `diajukan` tidak memesan kuota; kuota dicek ulang saat approve.
- Hanya tahun ajaran aktif yang boleh menerima pengajuan baru.
- Data lama tidak dihapus; koreksi memakai status/catatan. Tidak ada hard delete penempatan.
- Semua tanggal memakai zona `Asia/Jakarta`, format tampilan `dd/mm/yyyy`.
- `public/build` di-rebuild hanya setelah perubahan frontend selesai.

## Review Focus

- Dua approve bersamaan untuk slot kuota terakhir: hanya satu yang boleh sukses. Test di Task 4 memakai lock pada baris `places`.
- Dua pengajuan bersamaan dari peserta yang sama: hanya satu yang boleh tersimpan. Test di Task 3 memakai lock pada baris `students`.
- Approve dengan pembimbing lapangan dari tempat lain atau akun bukan role yang benar: ditolak dengan pesan field yang jelas. Test di Task 4.
- Pengajuan dengan tanggal di luar tahun ajaran atau `end_date` sebelum `start_date`: ditolak sebelum insert. Test di Task 3.
- Penghapusan tempat yang sudah dipakai penempatan/pembimbing: diblokir, histori tetap utuh. Test di Task 5.

---

## Keputusan Produk

### Dipilih pengguna

| Topik                | Keputusan                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Pembimbing           | Akun `users` existing; pembimbing lapangan punya `place_id`; dropdown pembimbing difilter per tempat   |
| Pembuat pengajuan    | Peserta sendiri, dan admin/guru dapat mengajukan atas nama peserta                                     |
| Jumlah pengajuan     | Satu penempatan berjalan per peserta per tahun; boleh mengajukan baru setelah `ditolak` atau `ditarik` |
| Transisi status      | Approve langsung `aktif`; selesai manual; tidak ada status `disetujui` tersimpan                       |
| Kuota                | Per tempat per tahun ajaran; status `aktif` + `selesai` dihitung                                       |
| Tanggal              | `start_date` dan `end_date` per penempatan, default dari tahun ajaran                                  |
| Penentuan pembimbing | Wajib saat approve: guru pembimbing dan pembimbing lapangan                                            |
| Permission           | `placements.apply`, `placements.view`, `placements.approve`, `placements.manage`                       |
| UI                   | Dua halaman: `/placements` (staf) dan `/my-placement` (peserta)                                        |
| Pembatalan           | Peserta menarik sendiri saat `diajukan`; setelah diputuskan tidak dihapus                              |
| Tahun ajaran         | Pengajuan baru hanya untuk tahun ajaran aktif                                                          |

### Keputusan turunan (default plan, boleh dikoreksi)

| Topik                      | Keputusan                                                                                         | Alasan                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Status `disetujui`         | Tidak dipakai; approve → `aktif`                                                                  | Dipilih “Setujui = aktif”; status terpisah hanya menambah langkah tanpa manfaat fase 1 |
| Status tambahan            | `ditarik` untuk pembatalan peserta                                                                | Menjaga histori tanpa hard delete                                                      |
| Setelah `selesai`          | Tidak boleh mengajukan lagi di tahun yang sama                                                    | Satu penempatan final per tahun; mencegah dua PKL resmi                                |
| Approver                   | Guru dengan `placements.approve` boleh approve pengajuan mana pun; admin juga                     | Saat pengajuan belum ada guru pembimbing, pembatasan “hanya guru binaan” belum mungkin |
| Guru melihat data          | Semua pengajuan `diajukan` + penempatan `aktif/selesai` miliknya                                  | Cukup untuk memutuskan dan memantau binaan                                             |
| Pembimbing lapangan        | Belum diberi akses halaman penempatan                                                             | Dashboard binaan menyusul di fase absensi; relasi data sudah siap                      |
| Edit admin                 | Admin dapat mengubah tanggal, guru, dan pembimbing pada penempatan `aktif`                        | Koreksi operasional tanpa membongkar kuota/relasi tempat                               |
| Pesan penolakan            | `decision_note` wajib saat menolak                                                                | Alasan keputusan harus terlihat peserta                                                |
| Notifikasi                 | Hanya flash message pada fase ini                                                                 | Notifikasi in-app masuk fase 1.6                                                       |
| Satu pembimbing per tempat | Satu akun pembimbing lapangan terhubung ke satu tempat; satu tempat boleh punya banyak pembimbing | Kolom `users.place_id` paling kecil dan cukup                                          |

### Termasuk

- Skema `placements`, enum status, relasi model, factory.
- Kolom `users.place_id`, validasi dan UI penugasan tempat untuk role pembimbing lapangan.
- Permission, route, controller, FormRequest, dan test feature.
- Pengajuan peserta dan pengajuan atas nama peserta oleh admin/guru.
- Validasi tempat aktif, kuota, tanggal dalam tahun ajaran, satu penempatan berjalan.
- Approve/reject/complete/withdraw dan audit keputusan (`decided_by`, `decided_at`, `decision_note`).
- Halaman staf dan peserta, navigasi sidebar, dokumentasi, checklist manual.

### Tidak termasuk

- Absensi GPS, jurnal, dashboard binaan, notifikasi in-app.
- CRUD master pembimbing terpisah atau banyak tempat per akun pembimbing.
- Riwayat perubahan field (audit table) di luar jejak keputusan.
- Import/export penempatan.
- Fitur pindah tempat setelah `aktif`; koreksi hanya tanggal/pembimbing.
- Multi-pembimbing per penempatan.

---

## File Map

**Backend**

- Create: `database/migrations/2026_12_04_000006_create_placements_table.php`
- Create: `database/migrations/2026_12_04_000007_add_place_id_to_users_table.php`
- Create: `database/migrations/2026_12_04_000008_grant_placement_permissions_to_default_roles.php`
- Create: `app/Enums/PlacementStatus.php`
- Create: `app/Models/Placement.php`
- Create: `database/factories/PlaceFactory.php`
- Create: `database/factories/PlacementFactory.php`
- Create: `app/Http/Controllers/PlacementController.php`
- Create: `app/Http/Requests/Placements/StorePlacementRequest.php`
- Create: `app/Http/Requests/Placements/SubmitPlacementRequest.php`
- Create: `app/Http/Requests/Placements/ApprovePlacementRequest.php`
- Create: `app/Http/Requests/Placements/RejectPlacementRequest.php`
- Create: `app/Http/Requests/Placements/UpdatePlacementRequest.php`
- Modify: `app/Models/Place.php`
- Modify: `app/Models/Student.php`
- Modify: `app/Models/User.php`
- Modify: `app/Models/AcademicYear.php`
- Modify: `app/Enums/Permission.php`
- Modify: `database/seeders/RolePermissionSeeder.php`
- Modify: `app/Http/Controllers/PlaceController.php`
- Modify: `app/Http/Controllers/UserController.php`
- Modify: `app/Http/Requests/Admin/StoreUserRequest.php`
- Modify: `app/Http/Requests/Admin/UpdateUserRequest.php`
- Modify: `routes/web.php`

**Frontend**

- Create: `resources/js/pages/placements/index.tsx`
- Create: `resources/js/pages/placements/my.tsx`
- Modify: `resources/js/components/app-sidebar.tsx`
- Modify: `resources/js/components/user-form.tsx`
- Modify: `resources/js/components/kokonutui/create-user-dialog.tsx`
- Modify: `resources/js/pages/users/index.tsx`
- Modify: `resources/js/pages/users/create.tsx`
- Modify: `resources/js/pages/users/edit.tsx`
- Reuse: `StatusBadge`, `SmoothSwitch`, `Dialog`, `Input`, `Select`, `Table`, `Button`, `InputError`, `useForm`.

**Tests dan dokumentasi**

- Create: `tests/Feature/PlacementManagementTest.php`
- Modify: `tests/Feature/PlaceManagementTest.php` (guard hapus tempat)
- Modify: `docs/PRD-e-PKL.md`
- Modify: `docs/PERMISSIONS.md`
- Modify: `docs/PANDUAN-PENGUJIAN.md`
- Modify: `README.md`

## Interfaces

### Enum dan model

```php
enum PlacementStatus: string
{
    case Diajukan = 'diajukan';
    case Aktif = 'aktif';
    case Ditolak = 'ditolak';
    case Ditarik = 'ditarik';
    case Selesai = 'selesai';

    public function label(): string;
    public function badgeVariant(): 'active'|'inactive'|'warning';
}
```

`Placement` fillable/cast: `student_id`, `place_id`, `academic_year_id`, `teacher_id`, `supervisor_id`, `status`, `start_date`, `end_date`, `note`, `decision_note`, `decided_by`, `decided_at`.

Relasi: `student()`, `place()`, `academicYear()`, `teacher()`, `supervisor()`, `decider()`.

Relasi tambahan: `Student::placements()`, `Place::placements()`, `Place::supervisors()`, `User::place()`, `AcademicYear::placements()`.

### Controller

```php
final class PlacementController extends Controller
{
    public function index(Request $request): Response;              // staf
    public function store(StorePlacementRequest $request): RedirectResponse; // staf atas nama
    public function approve(ApprovePlacementRequest $request, Placement $placement): RedirectResponse;
    public function reject(RejectPlacementRequest $request, Placement $placement): RedirectResponse;
    public function complete(Request $request, Placement $placement): RedirectResponse;
    public function update(UpdatePlacementRequest $request, Placement $placement): RedirectResponse;
    public function mine(Request $request): Response;               // peserta
    public function submit(SubmitPlacementRequest $request): RedirectResponse; // peserta
    public function withdraw(Request $request, Placement $placement): RedirectResponse;
}
```

### Route

```php
Route::get('placements', [PlacementController::class, 'index'])
    ->middleware('permission:placements.view')->name('placements.index');
Route::post('placements', [PlacementController::class, 'store'])
    ->middleware('permission:placements.approve')->name('placements.store');
Route::patch('placements/{placement}/approve', [PlacementController::class, 'approve'])
    ->middleware('permission:placements.approve')->name('placements.approve');
Route::patch('placements/{placement}/reject', [PlacementController::class, 'reject'])
    ->middleware('permission:placements.approve')->name('placements.reject');
Route::patch('placements/{placement}/complete', [PlacementController::class, 'complete'])
    ->middleware('permission:placements.approve')->name('placements.complete');
Route::patch('placements/{placement}', [PlacementController::class, 'update'])
    ->middleware('permission:placements.manage')->name('placements.update');

Route::get('my-placement', [PlacementController::class, 'mine'])
    ->middleware('permission:placements.apply')->name('placements.mine');
Route::post('my-placement', [PlacementController::class, 'submit'])
    ->middleware('permission:placements.apply')->name('placements.submit');
Route::patch('my-placement/{placement}/withdraw', [PlacementController::class, 'withdraw'])
    ->middleware('permission:placements.apply')->name('placements.withdraw');
```

### Aturan bisnis yang diuji

- Status yang memblokir pengajuan baru: `diajukan`, `aktif`, `selesai`.
- Status yang boleh mengajukan ulang: `ditolak`, `ditarik`.
- Approve hanya dari `diajukan`; reject hanya dari `diajukan`; withdraw hanya dari `diajukan`; complete hanya dari `aktif`.
- Approve wajib `teacher_id` ber-role `guru` dan `supervisor_id` ber-role `pembimbing_lapangan` dengan `users.place_id = placements.place_id`.
- Approve menolak tempat nonaktif dan kuota penuh.
- Guru hanya boleh menyelesaikan penempatan dengan `teacher_id` miliknya; admin boleh semua.
- Admin update hanya boleh pada status `aktif`; field: `start_date`, `end_date`, `teacher_id`, `supervisor_id`.
- Guru melihat semua `diajukan` + `aktif/selesai` miliknya; admin melihat semua.
- Peserta hanya melihat dan menarik penempatan miliknya.

---

### Task 1: Skema, Enum, Model, dan Factory

**Files:**

- Create: `database/migrations/2026_12_04_000006_create_placements_table.php`
- Create: `database/migrations/2026_12_04_000007_add_place_id_to_users_table.php`
- Create: `app/Enums/PlacementStatus.php`
- Create: `app/Models/Placement.php`
- Create: `database/factories/PlaceFactory.php`
- Create: `database/factories/PlacementFactory.php`
- Modify: `app/Models/Place.php`, `app/Models/Student.php`, `app/Models/User.php`, `app/Models/AcademicYear.php`
- Test: `tests/Feature/PlacementManagementTest.php`

**Interfaces:**

- Produces tabel `placements` dengan kolom di atas, index `(student_id, academic_year_id, status)`, `(place_id, academic_year_id, status)`, `(academic_year_id, status)`.
- Produces `users.place_id` nullable, FK `places` `nullOnDelete`.
- Produces `PlacementStatus` dan relasi model; tidak ada unique constraint karena histori pengajuan.

- [ ] **Step 1: Tulis test skema yang gagal**

Di `tests/Feature/PlacementManagementTest.php`, buat `test_placement_schema_columns_casts_and_relationships` dan `test_user_place_relation_and_place_supervisors`. Assert `Schema::hasTable('placements')`, semua kolom, default status `diajukan`, cast status ke `PlacementStatus`, relasi `student/place/academicYear/teacher/supervisor`, `users.place_id`, dan `Place::supervisors()`.

- [ ] **Step 2: Jalankan test skema**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=placement_schema`
Expected: FAIL karena tabel/kolom/model belum ada.

- [ ] **Step 3: Buat migrasi `placements`**

Kolom: `student_id`, `place_id`, `academic_year_id`, `teacher_id`, `supervisor_id`, `status` string(20) default `diajukan`, `start_date`, `end_date`, `note` text nullable, `decision_note` text nullable, `decided_by`, `decided_at` timestamp nullable, timestamps. Semua FK `restrictOnDelete` kecuali tiga FK user (`teacher_id`, `supervisor_id`, `decided_by`) memakai `nullOnDelete`.

- [ ] **Step 4: Buat migrasi `users.place_id`**

`$table->foreignId('place_id')->nullable()->after('email')->constrained('places')->nullOnDelete(); $table->index('place_id');`

- [ ] **Step 5: Buat enum, model, relasi, factory**

`PlacementStatus` dengan label Indonesia dan `badgeVariant()`; `Placement` memakai `#[Fillable]`, cast `status`, `start_date`, `end_date`, `decided_at`; `Place`/`Student`/`User`/`AcademicYear` mendapat relasi balik. `PlaceFactory` dan `PlacementFactory` memakai relasi factory existing.

- [ ] **Step 6: Jalankan test skema**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=placement_schema`
Expected: PASS.

- [ ] **Step 7: Verifikasi migrasi bersih**

Run: `php artisan migrate:fresh --seed`
Expected: semua migrasi dan seeder sukses.

- [ ] **Step 8: Commit**

```bash
git add app database tests/Feature/PlacementManagementTest.php
git commit -m "feat: tambah skema penempatan dan relasi pembimbing"
```

### Task 2: Permission, Route Baca, dan Kontrak Halaman

**Files:**

- Modify: `app/Enums/Permission.php`, `database/seeders/RolePermissionSeeder.php`, `routes/web.php`
- Create: `database/migrations/2026_12_04_000008_grant_placement_permissions_to_default_roles.php`
- Create: `app/Http/Controllers/PlacementController.php`
- Test: `tests/Feature/PlacementManagementTest.php`

**Interfaces:**

- Permission baru: `placements.apply` (Peserta), `placements.view` (Guru), `placements.approve` (Guru), `placements.manage` (Admin). Admin menerima semua lewat sync existing.
- Migration memberi permission baru ke role `guru`/`peserta` yang sudah ada, agar deployment lama tidak perlu fresh seed.
- `index()` mengembalikan `placements`, `canApprove`, `canManage`; `mine()` mengembalikan `placement`, `history`, `places`, `academicYear`, `canSubmit`.

- [ ] **Step 1: Tulis test permission yang gagal**

Test `test_placement_permission_catalog_and_default_role_grants` (enum + role default + admin punya semua) dan `test_staff_and_peserta_placement_page_access` (admin/guru 200, peserta 403 di `/placements`; peserta 200 di `/my-placement`; guru 403 di `/my-placement`).

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=placement_permission`
Expected: FAIL.

- [ ] **Step 3: Tambah enum permission**

Tambahkan case dengan label “Ajukan penempatan”, “Lihat penempatan”, “Setujui penempatan”, “Kelola penempatan”; grup `Penempatan`; update `label()` dan `group()`.

- [ ] **Step 4: Update seeder dan migration role**

Seeder: `guru` mendapat `placements.view` + `placements.approve`; `peserta` mendapat `placements.apply`. Migration `000008` memakai `Schema::hasTable('roles')`, `Permission::findOrCreate()` untuk empat permission, lalu `givePermissionTo()` hanya jika role ada dan belum punya. Jangan menimpa permission kustom lain.

- [ ] **Step 5: Tambah route baca dan controller minimal**

Buat `PlacementController` dengan `index()` dan `mine()`; `index()` query: admin semua, guru `where status = diajukan OR teacher_id = auth id`, urut `created_at desc`, eager load relasi. `mine()`: `auth()->user()->student`, 404/403 jika tidak ada; current = penempatan terbaru; history semua; places aktif + `used_quota`/`remaining_quota`. Tambahkan route GET.

- [ ] **Step 6: Jalankan test permission dan route**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=placement_permission`
Expected: PASS. Lalu `php artisan route:list --path=placement` untuk memastikan nama route benar.

- [ ] **Step 7: Commit**

```bash
git add app/Enums/Permission.php app/Http/Controllers/PlacementController.php database routes tests
git commit -m "feat: tambah permission dan akses halaman penempatan"
```

### Task 3: Pengajuan Peserta, Pengajuan Staf, dan Penarikan

**Files:**

- Create: `app/Http/Requests/Placements/StorePlacementRequest.php`
- Create: `app/Http/Requests/Placements/SubmitPlacementRequest.php`
- Modify: `app/Http/Controllers/PlacementController.php`, `routes/web.php`
- Test: `tests/Feature/PlacementManagementTest.php`

**Interfaces:**

- `store()` untuk admin/guru dengan `student_id`; `submit()` untuk peserta tanpa `student_id`; keduanya memakai validasi tanggal/kuota yang sama.
- Error key yang dipakai UI: `student_id`, `place_id`, `start_date`, `end_date`, `note`.

- [ ] **Step 1: Tulis test pengajuan yang gagal**

Test: peserta submit sukses status `diajukan`; staf submit atas nama; tolak tempat nonaktif, kuota penuh, tanggal di luar tahun ajaran, `end_date < start_date`; tolak pengajuan kedua saat `diajukan/aktif/selesai`; izinkan pengajuan baru setelah `ditolak`/`ditarik`; peserta hanya bisa withdraw miliknya dan hanya saat `diajukan`; guru tidak bisa memakai endpoint peserta.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=submission`
Expected: FAIL.

- [ ] **Step 3: Buat FormRequest**

`SubmitPlacementRequest`: `place_id` required exists, `start_date`/`end_date` required date, `note` nullable max 1000. `StorePlacementRequest` extends aturan yang sama + `student_id` required exists students.

- [ ] **Step 4: Implementasi pengecekan bersama di controller**

Private methods: `placementStudent(Request $request): Student` (peserta dari relasi user), `assertPeriod(Student $student, array $data): void` (tanggal dalam `academic_year.start_date..end_date` dan urutan benar), `assertCanSubmit(Student $student, ?int $ignoreId = null): void`, `usedQuota(int $placeId, int $academicYearId): int`, `assertQuotaAvailable(Place $place, int $yearId): void`.

Aturan: tahun ajaran student harus `is_active`; tempat harus `is_active`; kuota status `aktif` + `selesai`; pengajuan baru ditolak jika ada status `diajukan/aktif/selesai` pada tahun yang sama.

- [ ] **Step 5: Implementasi `store`, `submit`, `withdraw`**

`store`/`submit` memakai `DB::transaction`; lock baris `students` sebelum cek pengajuan ganda. `withdraw`: pastikan `placement->student_id` milik user, status `diajukan`, set `ditarik`, `decided_by`, `decided_at`, `decision_note = 'Ditarik oleh peserta.'`.

- [ ] **Step 6: Tambah route POST/PATCH**

Tambahkan route `placements.store`, `placements.submit`, `placements.withdraw` sesuai Interfaces.

- [ ] **Step 7: Jalankan test pengajuan**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=submission`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add app/Http/Requests/Placements app/Http/Controllers/PlacementController.php routes/web.php tests
git commit -m "feat: tambah pengajuan dan penarikan penempatan"
```

### Task 4: Persetujuan, Penolakan, Penyelesaian, dan Koreksi Admin

**Files:**

- Create: `app/Http/Requests/Placements/ApprovePlacementRequest.php`
- Create: `app/Http/Requests/Placements/RejectPlacementRequest.php`
- Create: `app/Http/Requests/Placements/UpdatePlacementRequest.php`
- Modify: `app/Http/Controllers/PlacementController.php`, `routes/web.php`
- Test: `tests/Feature/PlacementManagementTest.php`

**Interfaces:**

- `approve()`: butuh `teacher_id`, `supervisor_id`, `decision_note` opsional; status → `aktif`, isi `decided_by`/`decided_at`.
- `reject()`: butuh `decision_note`; status → `ditolak`.
- `complete()`: status → `selesai`; guru hanya miliknya.
- `update()`: hanya admin; hanya status `aktif`; ubah tanggal/guru/pembimbing.

- [ ] **Step 1: Tulis test keputusan yang gagal**

Test approve sukses + field audit; tolak guru/pembimbing salah role atau beda tempat; tolak tempat nonaktif/kuota penuh; reject wajib catatan; complete hanya dari aktif dan guru hanya miliknya; admin update aktif sukses, admin update `diajukan` ditolak, guru update ditolak 403; approve kedua untuk peserta yang sama ditolak.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=approval`
Expected: FAIL.

- [ ] **Step 3: Buat FormRequest keputusan**

`ApprovePlacementRequest`: validasi exists + `after()` memastikan role guru, role pembimbing lapangan, dan `users.place_id === placement.place_id`. `RejectPlacementRequest`: `decision_note` required max 1000. `UpdatePlacementRequest`: tanggal + teacher/supervisor dengan aturan sama; route model binding placement.

- [ ] **Step 4: Implementasi transisi status**

Semua method memakai `DB::transaction`. Approve: lock `placements` + `places`, cek status `diajukan`, tempat aktif, kuota, lalu update. Reject/withdraw: cek status `diajukan`. Complete: cek status `aktif`; jika user bukan admin, wajib `teacher_id === auth id`. Update: cek `placements.manage`, status `aktif`, lalu update field yang diizinkan.

- [ ] **Step 5: Tambah route keputusan**

Tambahkan `placements.approve`, `placements.reject`, `placements.complete`, `placements.update` sesuai Interfaces.

- [ ] **Step 6: Jalankan test keputusan**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=approval`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add app/Http/Requests/Placements app/Http/Controllers/PlacementController.php routes/web.php tests
git commit -m "feat: tambah persetujuan dan penyelesaian penempatan"
```

### Task 5: Relasi Tempat Pembimbing dan Proteksi Hapus Tempat

**Files:**

- Modify: `app/Http/Requests/Admin/StoreUserRequest.php`, `UpdateUserRequest.php`
- Modify: `app/Http/Controllers/UserController.php`
- Modify: `app/Http/Controllers/PlaceController.php`
- Modify: `resources/js/components/user-form.tsx`, `resources/js/components/kokonutui/create-user-dialog.tsx`
- Modify: `resources/js/pages/users/index.tsx`, `create.tsx`, `edit.tsx`
- Test: `tests/Feature/PlacementManagementTest.php`, `tests/Feature/PlaceManagementTest.php`

**Interfaces:**

- `place_id` nullable; wajib jika `role = pembimbing_lapangan`; exists di `places`.
- `UserController` mengirim `places: {id,name,is_active}[]` ke halaman pengguna dan menyimpan/menghapus `place_id` sesuai role.
- `PlaceController@destroy` menolak jika `placements()->exists()` atau `supervisors()->exists()`.

- [ ] **Step 1: Tulis test yang gagal**

Test pembimbing lapangan wajib `place_id`, tersimpan, dan `place_id` dibersihkan saat role berubah; test tempat yang dipakai penempatan/pembimbing tidak bisa dihapus; test tempat tanpa relasi tetap bisa dihapus (regresi test lama).

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=supervisor` dan `php artisan test tests/Feature/PlaceManagementTest.php`
Expected: test baru FAIL, test lama tetap PASS.

- [ ] **Step 3: Update validasi dan controller pengguna**

Tambahkan aturan `place_id` di kedua request. Di `UserController@store`, isi `place_id`; di `update`, isi `place_id` hanya untuk role `pembimbing_lapangan`, selain itu `null`. Sertakan `place` pada payload index/create/edit dan `places` options.

- [ ] **Step 4: Update form pengguna**

Tambahkan tipe `PlaceOption`; `UserForm` menerima `places` dan menampilkan Select “Tempat Magang” hanya saat role `pembimbing_lapangan`; `CreateUserDialog` menerima dan meneruskan `places`; halaman index/create/edit meneruskan props. Tampilkan nama tempat di detail akun jika ada.

- [ ] **Step 5: Proteksi hapus tempat**

Di `PlaceController@destroy`, setelah cek permission: jika relasi ada, redirect dengan flash error “Tempat magang tidak dapat dihapus karena sudah dipakai.” tanpa menghapus. Hapus komentar `shortcut:` lama.

- [ ] **Step 6: Jalankan test dan TypeScript**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=supervisor`, `php artisan test tests/Feature/PlaceManagementTest.php`, `npm run types:check`
Expected: semua PASS.

- [ ] **Step 7: Commit**

```bash
git add app resources/js database tests
git commit -m "feat: hubungkan pembimbing lapangan ke tempat magang"
```

### Task 6: Halaman Staf `/placements`

**Files:**

- Create: `resources/js/pages/placements/index.tsx`
- Test: `tests/Feature/PlacementManagementTest.php`
- Manual: `docs/PANDUAN-PENGUJIAN.md` (Task 8)

**Interfaces:**

- Props: `placements`, `students`, `places`, `teachers`, `supervisors`, `canApprove`, `canManage`.
- Setiap row: data peserta/kelas/jurusan, tempat, periode, status, guru, pembimbing, catatan keputusan.
- Aksi: “Ajukan atas nama”, “Setujui”, “Tolak”, “Selesaikan”, “Koreksi” (admin).

- [ ] **Step 1: Tulis test props halaman**

Test `test_staff_placement_page_exposes_rows_and_options`: Inertia component `placements/index`, row status/labels, opsi guru/pembimbing, `canApprove`/`canManage` sesuai role; guru hanya melihat pengajuan + miliknya.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=staff_placement_page`
Expected: FAIL karena halaman/props belum lengkap.

- [ ] **Step 3: Bangun halaman tabel**

Header + deskripsi, tombol plus “Ajukan atas nama peserta” (jika `canApprove`), tabel responsif `min-w-[920px]` dengan wrapper overflow. Gunakan `StatusBadge` mapping `PlacementStatus::badgeVariant()`; tampilkan status dan teks, bukan warna saja. Empty state jelas.

- [ ] **Step 4: Modal pengajuan staf**

Form: peserta (Select warga tahun ajaran aktif tanpa penempatan berjalan), tempat aktif + sisa kuota, tanggal default tahun ajaran, catatan. Submit `POST /placements`; tutup hanya saat sukses; tampilkan error field.

- [ ] **Step 5: Modal keputusan dan koreksi**

Approve: pilih guru + pembimbing (difilter `place_id` tempat), catatan opsional; kirim `PATCH /placements/{id}/approve`. Reject: catatan wajib. Complete: konfirmasi. Koreksi admin: tanggal/guru/pembimbing untuk status `aktif`; kirim `PATCH /placements/{id}`. Tombol disembunyikan sesuai permission dan status.

- [ ] **Step 6: Aksesibilitas dan mobile**

Label/aria untuk semua tombol ikon, dialog dapat ditutup keyboard, form tetap usable di 360 px, error dekat field.

- [ ] **Step 7: Jalankan TypeScript dan test props**

Run: `npm run types:check`, `php artisan test tests/Feature/PlacementManagementTest.php --filter=staff_placement_page`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add resources/js/pages/placements/index.tsx tests
git commit -m "feat: tambah halaman pengelolaan penempatan"
```

### Task 7: Halaman Peserta `/my-placement` dan Navigasi

**Files:**

- Create: `resources/js/pages/placements/my.tsx`
- Modify: `resources/js/components/app-sidebar.tsx`
- Test: `tests/Feature/PlacementManagementTest.php`

**Interfaces:**

- Props: `placement` (current/latest), `history`, `places` aktif + `remaining_quota`, `academicYear`, `canSubmit`.
- Sidebar: “Penempatan” untuk `placements.view`; “Penempatan Saya” untuk `placements.apply`.

- [ ] **Step 1: Tulis test props halaman peserta**

Test `test_student_placement_page_exposes_current_history_and_available_places`: peserta melihat data sendiri, history hanya miliknya, tempat aktif + sisa kuota, `canSubmit` false saat ada status berjalan, true setelah `ditolak`/`ditarik`.

- [ ] **Step 2: Jalankan test**

Run: `php artisan test tests/Feature/PlacementManagementTest.php --filter=student_placement_page`
Expected: FAIL.

- [ ] **Step 3: Bangun halaman peserta**

Kartu status terbaru (badge + teks + catatan keputusan + periode + pembimbing), tombol “Tarik pengajuan” hanya saat `diajukan`, form pengajuan baru saat `canSubmit` (Select tempat menampilkan sisa kuota; tanggal default tahun ajaran; catatan), riwayat dalam daftar ringkas. Jika tidak ada tahun ajaran aktif, tampilkan empty state tanpa form.

- [ ] **Step 4: Tambah navigasi sidebar**

Impor ikon `ClipboardList`/`ClipboardCheck`; tambahkan dua item kondisional memakai `usePermissions()`. Pastikan peserta tidak melihat menu staf dan sebaliknya.

- [ ] **Step 5: Verifikasi frontend**

Run: `npm run types:check`, `php artisan test tests/Feature/PlacementManagementTest.php --filter=student_placement_page`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add resources/js/pages/placements/my.tsx resources/js/components/app-sidebar.tsx tests
git commit -m "feat: tambah halaman penempatan peserta"
```

### Task 8: Dokumentasi, Build, dan Verifikasi Penuh

**Files:**

- Modify: `docs/PRD-e-PKL.md`, `docs/PERMISSIONS.md`, `docs/PANDUAN-PENGUJIAN.md`, `README.md`
- Modify only files that fail verification.

- [ ] **Step 1: Update PRD**

Tandai Fase 1.3b selesai; perbarui FR-C3 menjadi status `diajukan, aktif, ditolak, ditarik, selesai` dengan catatan approve = aktif; update alur 6.2, Lampiran A, status implementasi, daftar tabel (`placements`, `users.place_id`), dan jumlah test aktual. Jangan klaim verifikasi browser jika belum dijalankan.

- [ ] **Step 2: Update permission dan panduan**

`docs/PERMISSIONS.md`: tambah 4 permission + default role (guru: view/approve; peserta: apply; pembimbing lapangan: belum). `docs/PANDUAN-PENGUJIAN.md`: tambah Skenario Penempatan (admin membuat pembimbing + tempat, peserta mengajukan, kuota penuh, approve, reject wajib catatan, withdraw, satu penempatan, koreksi admin, akses 403). Perbaiki header stale 52 test/Level 5.

- [ ] **Step 3: Update README**

Centang Fase 1.3b setelah verifikasi; sebut ringkas fitur dan perintah test terbaru.

- [ ] **Step 4: Verifikasi database dan backend**

Run:

```bash
php artisan migrate:fresh --seed
php artisan test
vendor/bin/phpstan analyse
vendor/bin/pint --test
git diff --check
```

Expected: semua lulus, PHPStan level 7 tanpa error.

- [ ] **Step 5: Verifikasi frontend dan build**

Run:

```bash
npm run types:check
npm run build
```

Expected: keduanya exit 0; `public/build` berubah sesuai aset baru.

- [ ] **Step 6: Verifikasi manual browser**

Jalankan `.\start.bat serve`, lalu uji Skenario Penempatan dengan akun admin, guru, peserta, dan pembimbing lapangan. Catat hasil yang benar-benar teramati. Jika server/akun tidak tersedia, tulis “belum dijalankan”, jangan mengklaim lulus.

- [ ] **Step 7: Commit akhir**

```bash
git add -A
git commit -m "docs: dokumentasikan fase penempatan peserta"
```

## Acceptance Criteria

- Peserta dapat mengajukan tempat aktif pada tahun ajaran aktif dengan tanggal dalam periode.
- Admin/guru dapat mengajukan atas nama peserta.
- Pengajuan kedua ditolak saat masih `diajukan/aktif/selesai`; pengajuan baru diterima setelah `ditolak/ditarik`.
- Approve mewajibkan guru pembimbing dan pembimbing lapangan dari tempat yang sama, serta menolak tempat nonaktif/kuota penuh.
- Dua approve bersamaan tidak dapat melewati kuota.
- Reject wajib catatan; peserta dapat menarik pengajuan selama `diajukan`.
- Status selesai hanya dari `aktif`; guru hanya menyelesaikan binaannya.
- Admin dapat mengoreksi tanggal/guru/pembimbing pada penempatan aktif.
- Tempat yang sudah dipakai tidak dapat dihapus.
- Peserta tidak bisa membuka `/placements`; guru/pembimbing tidak bisa memakai endpoint peserta.
- UI staf dan peserta usable di 360 px, status terbaca tanpa warna saja.
- Seluruh test, PHPStan, Pint, TypeScript, dan build lulus; dokumentasi diperbarui dengan angka aktual.

## Deferred Decisions

- Notifikasi in-app saat keputusan (fase 1.6).
- Dashboard dan daftar siswa binaan pembimbing lapangan (fase absensi).
- Pindah tempat setelah aktif dan audit trail per field.
- Banyak tempat per akun pembimbing lapangan.
- Filter/pencarian lanjutan dan ekspor penempatan.
- Tahun ajaran historis sebagai mode arsip read-only eksplisit; saat ini histori tetap tampil di halaman staf.
