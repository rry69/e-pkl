# Master DUDI/Tempat Magang Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan master DUDI/tempat magang yang dapat dikelola admin dan dilihat pengguna berwenang sebagai fondasi penempatan siswa, tanpa peta, akun pembimbing lapangan, atau proses penempatan.

**Architecture:** Data tempat magang disimpan pada tabel `places` dengan model `Place` dan CRUD server-side melalui Inertia. Permission dipisah menjadi `places.view` dan `places.manage`; route tetap dilindungi middleware backend, sementara menu dan tombol hanya mengikuti permission untuk UX. Form create/edit memakai satu halaman index dan modal, mengikuti pola master kelas/jurusan yang sudah ada.

**Tech Stack:** Laravel 13, PHP 8.4, MySQL/MariaDB, Eloquent, Inertia 3, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Kokonut UI, PHPUnit/PHPStan/Pint.

**Spec:** `docs/PRD-e-PKL.md`, FR-B4, BR-05, BR-13, model data `places`, dan keputusan scope master DUDI saja.

## Global Constraints

- Satu sekolah; data DUDI dikelompokkan per kebutuhan penempatan dan tidak memakai multi-tenant abstraction.
- Bahasa UI Indonesia, mobile-first, keyboard-accessible, dengan label dan pesan validasi yang jelas.
- Semua aksi CRUD wajib dilindungi permission backend; menyembunyikan menu frontend bukan kontrol keamanan.
- Koordinat disimpan sekarang sebagai persiapan validasi GPS dan Leaflet, tetapi peta tidak dibuat dalam slice ini.
- Radius default `100` meter sesuai BR-05; radius tetap dapat diubah per tempat magang.
- Status nonaktif menyimpan histori dan mencegah tempat dipilih untuk penempatan baru di fase berikutnya.
- Tempat magang yang sudah dipakai relasi penempatan tidak boleh dihapus; relasi `places` harus memakai `restrictOnDelete` pada fase penempatan.
- Jangan membuat akun pembimbing lapangan atau relasi pembimbing pada slice ini.
- `public/build` dibangun lokal dan ikut diperbarui hanya bila perubahan frontend memerlukannya.

## Review Focus

- Latitude/longitude di luar rentang bumi: ditolak, bukan disimpan lalu gagal saat GPS dipakai. Test di Task 3.
- Radius nol, negatif, pecahan, atau terlalu besar: ditolak dengan pesan validasi Indonesia. Test di Task 3.
- Nama DUDI duplikat dengan perbedaan spasi/huruf: aturan uniqueness harus konsisten dan tidak membuat dua master yang membingungkan. Test di Task 3.
- Tempat nonaktif tetap tampil pada daftar admin tetapi tidak boleh menjadi pilihan aktif pada kontrak data fase berikutnya. Test model/controller di Task 3.
- Penghapusan tempat yang sudah memiliki relasi: diblokir tanpa kehilangan histori. Test di Task 2 dan Task 3.

---

## Scope dan Keputusan Produk

### Termasuk

- CRUD tempat magang/DUDI.
- Field nama, alamat, kontak, nomor telepon, kuota, latitude, longitude, radius, dan status aktif.
- Daftar admin dengan jumlah relasi penempatan jika relasi tersebut sudah tersedia; untuk slice ini jumlah dapat bernilai nol.
- Search sederhana berdasarkan nama dan alamat bila pola query existing mendukungnya tanpa membuat endpoint baru.
- Permission lihat dan kelola.
- Validasi backend, test feature, UI modal, navigasi, dokumentasi permission, dan checklist manual.

### Tidak termasuk

- Leaflet/OpenStreetMap atau pemilih titik pada peta.
- Geocoding alamat otomatis.
- Akun pembimbing lapangan.
- Hubungan pembimbing lapangan dengan DUDI.
- Penempatan siswa dan approval.
- Kuota yang otomatis berkurang.
- Absensi GPS.
- Import/export DUDI.
- Riwayat perubahan data atau audit trail khusus DUDI.

### Keputusan default

| Field          | Keputusan                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| `name`         | Wajib, string maksimal 255 karakter, unique setelah normalisasi whitespace di level aplikasi/validasi  |
| `address`      | Wajib, text maksimal 1000 karakter                                                                     |
| `contact_name` | Opsional, string maksimal 255 karakter                                                                 |
| `phone`        | Opsional, string maksimal 25 karakter; disimpan sebagai teks agar awalan `0` tidak hilang              |
| `quota`        | Wajib, integer minimal 1                                                                               |
| `latitude`     | Wajib, numeric antara -90 dan 90                                                                       |
| `longitude`    | Wajib, numeric antara -180 dan 180                                                                     |
| `radius_m`     | Wajib, integer antara 1 dan 10.000; default 100                                                        |
| `is_active`    | Wajib boolean, default true                                                                            |
| Penghapusan    | Boleh hanya jika belum punya relasi; jika sudah direferensikan, tampilkan terkunci dan tolak di server |

Catatan: `contact_name` dan `phone` dipilih agar data kontak minimal tetap berguna sebelum modul pembimbing lapangan dibuat. Tidak ada kolom email atau website karena belum dibutuhkan alur fase 1.

## File Map

**Backend**

- Create: migration `database/migrations/*_create_places_table.php`
- Create: `app/Models/Place.php`
- Create: `app/Http/Controllers/PlaceController.php`
- Create: `app/Http/Requests/Places/StorePlaceRequest.php`
- Create: `app/Http/Requests/Places/UpdatePlaceRequest.php`
- Modify: `app/Enums/Permission.php`
- Modify: `database/seeders/RolePermissionSeeder.php`
- Modify: `routes/web.php`

**Frontend**

- Create: `resources/js/pages/places/index.tsx`
- Modify: `resources/js/components/app-sidebar.tsx`
- Reuse: `StatusBadge`, `SmoothSwitch`, `HoldButton`, `Dialog`, `Input`, `Textarea`, `InputError`, `Table`, `Button`

**Tests and docs**

- Create: `tests/Feature/PlaceManagementTest.php`
- Modify: `docs/PERMISSIONS.md`
- Modify: `docs/PANDUAN-PENGUJIAN.md`
- Modify: `docs/PRD-e-PKL.md`
- Modify: `README.md` only if command/setup information must change

## Interfaces

- `Place` exposes `name`, `address`, `contact_name`, `phone`, `quota`, `latitude`, `longitude`, `radius_m`, and `is_active`.
- `PlaceController@index(Request $request): Inertia\Response` returns `places` rows ordered by active status then name, with `placements_count` when the relationship/table exists in the project at implementation time.
- `PlaceController@store(StorePlaceRequest $request): RedirectResponse` creates one place from validated input.
- `PlaceController@update(UpdatePlaceRequest $request, Place $place): RedirectResponse` updates one place.
- `PlaceController@destroy(Request $request, Place $place): RedirectResponse` deletes only an unreferenced place and redirects with a translated success/error flash.
- `StorePlaceRequest` and `UpdatePlaceRequest` share field rules; update ignores the current place for name uniqueness.
- Routes: `GET /places`, `POST /places`, `PATCH /places/{place}`, `DELETE /places/{place}` with names `places.index`, `places.store`, `places.update`, `places.destroy`.
- `places.view` grants read/list access; `places.manage` grants CRUD access. Admin receives both; guru receives `places.view`; peserta receives neither until the placement flow defines the available-place endpoint.

---

### Task 1: Schema dan Model Tempat Magang

**Files:**

- Create: `database/migrations/*_create_places_table.php`
- Create: `app/Models/Place.php`
- Test: `tests/Feature/PlaceManagementTest.php`

**Interfaces:**

- Produces `Place` Eloquent model with fillable fields and boolean/integer/decimal casts.
- Produces table `places` with nullable-free core location fields and an index on `is_active`.
- Leaves future placement foreign keys to the placement slice; do not invent `placements` now.

- [ ] **Step 1: Write schema tests** for table existence, columns, defaults, unique name constraint, numeric storage, and model casts.
- [ ] **Step 2: Run the focused test** with `php artisan test tests/Feature/PlaceManagementTest.php --filter=place_schema` and confirm it fails before the schema exists.
- [ ] **Step 3: Add the migration** with `name`, `address`, `contact_name`, `phone`, `quota`, `latitude`, `longitude`, `radius_m`, `is_active`, timestamps, and unique/index constraints defined in the decisions above.
- [ ] **Step 4: Add `Place`** using the project’s `#[Fillable]` pattern, casts for `quota`, `latitude`, `longitude`, `radius_m`, and `is_active`, plus a future-safe `placements()` relation only if a related model/table already exists. Do not add a speculative relation otherwise.
- [ ] **Step 5: Run the focused schema test** and confirm PASS.
- [ ] **Step 6: Run `php artisan migrate:fresh --seed`** and confirm the new migration works with the current seeders.
- [ ] **Step 7: Commit** with `feat: tambah skema tempat magang`.

### Task 2: Permission, Seeder, Routes, dan Controller Contract

**Files:**

- Modify: `app/Enums/Permission.php`
- Modify: `database/seeders/RolePermissionSeeder.php`
- Modify: `routes/web.php`
- Create: `app/Http/Controllers/PlaceController.php`
- Test: `tests/Feature/PlaceManagementTest.php`

**Interfaces:**

- Adds enum cases `PlacesView = 'places.view'` and `PlacesManage = 'places.manage'` with labels and group `Tempat Magang`.
- Admin receives new permissions through the existing all-permissions sync.
- Guru receives `places.view`; non-admin roles do not receive `places.manage` by default.
- Routes use permission middleware exactly as existing master routes do.

- [ ] **Step 1: Write permission tests** for enum catalog, admin access, guru read access, and peserta denial for `/places`.
- [ ] **Step 2: Run permission tests** and confirm they fail because permissions/routes/controller are absent.
- [ ] **Step 3: Add permission enum cases**, labels, grouping, and default role assignment without overwriting existing custom permissions for non-admin roles.
- [ ] **Step 4: Add named routes** to `routes/web.php`: index under `places.view`; store/update/destroy under `places.manage`.
- [ ] **Step 5: Implement `PlaceController@index`** with server-side permission protection, deterministic ordering, and an empty list-safe Inertia payload.
- [ ] **Step 6: Implement store/update/destroy redirects** with validated data, Indonesian flash messages, and no raw password/location secrets in logs or responses beyond intended place data.
- [ ] **Step 7: Run permission tests** and confirm PASS.
- [ ] **Step 8: Update `docs/PERMISSIONS.md`** with the two permissions and role matrix.
- [ ] **Step 9: Commit** with `feat: tambah permission tempat magang`.

### Task 3: Validation, CRUD Safety, dan Feature Tests

**Files:**

- Create: `app/Http/Requests/Places/StorePlaceRequest.php`
- Create: `app/Http/Requests/Places/UpdatePlaceRequest.php`
- Modify: `app/Http/Controllers/PlaceController.php`
- Test: `tests/Feature/PlaceManagementTest.php`

**Interfaces:**

- Both requests expose the same validation contract; update excludes the current `Place` from name uniqueness.
- Validation messages use Indonesian and reject invalid coordinates, radius, quota, and missing required fields.
- Delete checks relational usage before deleting. If a future `placements` relation exists, use it; otherwise deletion is allowed for current unreferenced records.

- [ ] **Step 1: Write failing request tests** for required fields, numeric boundaries, invalid latitude/longitude, radius limits, quota minimum, duplicate names, and update-self uniqueness.
- [ ] **Step 2: Write failing CRUD tests** for create, update, list ordering, deactivate, delete unused place, and blocked delete for referenced place using the smallest available fixture/relation.
- [ ] **Step 3: Run the focused tests** and confirm expected failures.
- [ ] **Step 4: Implement shared validation rules** in both requests without adding a new abstraction unless existing request patterns require one. Normalize leading/trailing whitespace in controller/request input before uniqueness-sensitive persistence.
- [ ] **Step 5: Implement create/update persistence** with the validated field set and correct casts.
- [ ] **Step 6: Implement delete protection** with a server-side relation existence check and an error redirect; frontend lock state is only supplementary.
- [ ] **Step 7: Run `php artisan test tests/Feature/PlaceManagementTest.php`** and confirm PASS.
- [ ] **Step 8: Run `vendor/bin/phpstan analyse app tests --level=5`** and `vendor/bin/pint --test`; fix only files touched by this feature.
- [ ] **Step 9: Commit** with `feat: tambah crud tempat magang`.

### Task 4: Admin UI Modal CRUD

**Files:**

- Create: `resources/js/pages/places/index.tsx`
- Reuse: `resources/js/components/kokonutui/status-badge.tsx`, `resources/js/components/kokonutui/smooth-switch.tsx`, `resources/js/components/kokonutui/hold-button.tsx`, existing UI primitives.
- Test: existing TypeScript check; manual browser checklist in docs.

**Interfaces:**

- Page consumes `places` rows: `id`, all place fields, `is_active`, and optional `placements_count`.
- Page provides one create/edit modal, submit states, field-level validation errors, empty state, responsive table scroll, and delete lock state.

- [ ] **Step 1: Create the page shell** with `Head`, page layout, breadcrumb, title, description, and `Tambah Tempat Magang` action.
- [ ] **Step 2: Add the list table** with name/address/contact, quota, radius, coordinates, `StatusBadge` without dot, and action controls. Show `Terkunci` when referenced; do not show a misleading delete action.
- [ ] **Step 3: Add the create/edit modal** using one `useForm`, labels for every field, numeric inputs with appropriate `min`/`max`/`step`, `Textarea` for address, and `SmoothSwitch` using the established slim dimensions.
- [ ] **Step 4: Wire POST/PATCH/DELETE** to named route URLs or existing URL conventions; close modal only on successful submission; preserve server errors in the modal.
- [ ] **Step 5: Add mobile behavior**: table wrapper may scroll horizontally inside the page, modal content must use `min-w-0`, and form controls must remain usable at 360px.
- [ ] **Step 6: Add accessible names and focus behavior** for edit/delete controls, status switch, modal close/cancel, and validation messages.
- [ ] **Step 7: Run `npm run types:check`** and confirm PASS.
- [ ] **Step 8: Commit** with `feat: tambah antarmuka master tempat magang`.

### Task 5: Navigation and Role-Aware UI

**Files:**

- Modify: `resources/js/components/app-sidebar.tsx`
- Modify: `resources/js/pages/dashboard.tsx` only if the existing dashboard has a small master-count integration point; otherwise leave unchanged.
- Test: browser/manual permission checklist.

- [ ] **Step 1: Add sidebar entry** for `Tempat Magang` using the existing permission helper and route `/places`.
- [ ] **Step 2: Ensure admin sees** navigation and CRUD controls.
- [ ] **Step 3: Ensure guru sees** navigation/list but no add/edit/delete controls when only `places.view` is present.
- [ ] **Step 4: Ensure peserta cannot access** the route directly and receives HTTP 403 through backend middleware.
- [ ] **Step 5: Run `npm run types:check`** and inspect the rendered navigation at desktop and 360px widths.
- [ ] **Step 6: Commit** with `feat: tampilkan master tempat magang di navigasi`.

### Task 6: Documentation and Manual Verification

**Files:**

- Modify: `docs/PRD-e-PKL.md`
- Modify: `docs/PANDUAN-PENGUJIAN.md`
- Modify: `docs/PERMISSIONS.md` if Task 2 did not complete it.

- [ ] **Step 1: Update PRD status** to mark the DUDI/tempat magang master slice complete, while keeping pembimbing, placement, map, and GPS unchecked.
- [ ] **Step 2: Update PRD implementation status** with the `places` table/model, permission status, and explicit no-map scope.
- [ ] **Step 3: Add manual scenarios** for admin CRUD, invalid coordinates, deactivation, duplicate names, guru read-only access, peserta denial, and 360px layout.
- [ ] **Step 4: Run the manual checklist** against `http://127.0.0.1:8000` using admin, guru, and peserta accounts.
- [ ] **Step 5: Record only observed results**; do not claim browser verification if the server or accounts were unavailable.
- [ ] **Step 6: Commit** with `docs: dokumentasikan master tempat magang`.

### Task 7: Full Verification and Handoff

**Files:**

- Modify only files that fail verification; do not refactor unrelated code.

- [ ] **Step 1: Run database verification** with `php artisan migrate:fresh --seed`.
- [ ] **Step 2: Run focused tests** with `php artisan test tests/Feature/PlaceManagementTest.php`.
- [ ] **Step 3: Run full PHP tests** with `php artisan test`.
- [ ] **Step 4: Run static/style checks** with `vendor/bin/phpstan analyse`, `vendor/bin/pint --test`, and `git diff --check`.
- [ ] **Step 5: Run frontend checks** with `npm run types:check` and `npm run build`.
- [ ] **Step 6: Inspect `git diff`** to ensure generated `public/build` changes are expected and no unrelated files were overwritten.
- [ ] **Step 7: Verify route and permission behavior** for admin, guru, and peserta.
- [ ] **Step 8: Commit final verification fixes** only if needed, then report exact commands and outcomes.

## Acceptance Criteria

- Admin can create, edit, deactivate, and delete an unreferenced place.
- Duplicate place names are rejected with a clear Indonesian message.
- Invalid coordinates, radius, and quota are rejected server-side.
- Guru can list places but cannot mutate them unless explicitly granted `places.manage`.
- Peserta cannot open the admin master endpoint before placement flow defines its own read endpoint.
- Place data includes coordinates and radius for later GPS/map work.
- No map dependency or map UI is added in this slice.
- A referenced place cannot be deleted and remains available for history.
- UI remains usable at 360px and does not rely on color alone for active/inactive status.
- Focused and full test suites, PHPStan, Pint, TypeScript, build, and diff checks pass.

## Deferred Decisions for the Placement Slice

- Whether one DUDI may have multiple branches/locations.
- Whether quota is global per place or per academic year.
- Whether DUDI names need a normalized legal-name/code field.
- Whether users can view only active places or also archived places.
- Whether coordinate selection uses Leaflet/OpenStreetMap or manual coordinates plus a later map picker.
- Whether contact information becomes a separate pembimbing-lapangan entity.
