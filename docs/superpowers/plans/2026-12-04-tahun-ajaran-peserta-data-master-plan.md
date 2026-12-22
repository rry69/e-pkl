# Tahun Ajaran dan Data Peserta Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Membangun slice Fase 1.2 yang mencakup CRUD tahun ajaran, master kelas dan jurusan, CRUD peserta manual, akun peserta otomatis, serta import peserta Excel.

**Architecture:** Data akademik disimpan pada model `Student`, sedangkan autentikasi tetap memakai `User` yang sudah ada. `AcademicYear`, `Classroom`, dan `Major` menjadi master terpisah; peserta memilih kelas dan jurusan melalui foreign key. Pembuatan peserta manual dan import memakai service/domain action yang sama agar validasi, pembuatan akun, password sementara, dan aturan duplikat konsisten.

**Tech Stack:** Laravel 13, PHP 8.4, MySQL/MariaDB, Eloquent, Inertia 3, React 19, TypeScript, Tailwind CSS v4, Spatie Permission, `maatwebsite/excel`.

**Spec:** `docs/PRD-e-PKL.md`, bagian FR-B1 sampai FR-B3, BR-13, model data `academic_years` dan `students`, serta keputusan pengguna pada sesi perencanaan.

## Global Constraints

- Satu sekolah dan satu akun hanya memiliki satu peran.
- Username peserta adalah NISN.
- NISN wajib dan unik; NIS boleh kosong.
- Nama akademik pada `students` adalah sumber utama; `users.name` disinkronkan saat create/update.
- Password awal peserta dibuat sistem, ditampilkan sekali melalui banner emerald, lalu wajib diganti saat login pertama.
- Status akses peserta mengikuti `users.is_active`; jangan menambah status aktif kedua pada `students` di slice ini.
- Hanya satu tahun ajaran aktif.
- Aktivasi tahun ajaran baru default-nya otomatis menonaktifkan tahun ajaran aktif lama dalam transaksi.
- Admin dapat mengubah perilaku otomatis tersebut melalui pengaturan admin.
- Tahun ajaran yang sudah memiliki data relasi bersifat read-only dan tidak boleh dihapus.
- Kelas dan jurusan adalah master terpisah, bukan teks bebas pada `students`.
- Import Excel dirilis bersama CRUD manual dan menggunakan aturan validasi/domain yang sama.
- Semua aksi tetap dilindungi permission backend; menyembunyikan menu frontend bukan kontrol keamanan.
- Bahasa UI Indonesia, mobile-first, aksesibel dengan keyboard, label dan pesan validasi jelas.
- Runtime cPanel tidak menjalankan Node.js; `public/build` wajib dibangun di lokal dan di-commit.

## Review Focus

- NISN kosong, duplikat, memiliki spasi, atau berubah saat update: ditolak dengan pesan validasi yang tepat. Test di Task 5.
- Import berisi baris valid dan invalid: baris valid diproses, baris gagal dilaporkan tanpa membuat akun parsial. Test di Task 6.
- Aktivasi tahun ajaran baru ketika sudah ada periode aktif: perilaku mengikuti setting dan tetap atomik. Test di Task 3.
- Penghapusan/edit master yang sudah direferensikan peserta: diblokir atau menjadi read-only tanpa merusak histori. Test di Task 4 dan Task 5.
- Password sementara tidak masuk response biasa, log, atau database plaintext; hanya flash session untuk banner sekali. Test di Task 5 dan Task 6.

---

### Task 1: Tambah Dependensi Import dan Kontrak Data

**Files:**

- Modify: `composer.json`, `composer.lock`
- Create: migration untuk `academic_years`, `classrooms`, `majors`, `students`
- Modify: `app/Models/User.php`
- Create: `app/Models/AcademicYear.php`, `app/Models/Classroom.php`, `app/Models/Major.php`, `app/Models/Student.php`
- Create: factory untuk model yang membutuhkan fixture
- Test: `tests/Feature/AcademicYearAndStudentSchemaTest.php`

**Interfaces:**

- `Student belongsTo User`, `Classroom`, dan `Major`.
- `User hasOne Student`.
- `AcademicYear hasMany Student` melalui relasi/pivot yang dipilih implementer sesuai skema PRD.
- `AcademicYear` memiliki `name`, `start_date`, `end_date`, `is_active`.
- `Student` memiliki `user_id`, `academic_year_id`, `classroom_id`, `major_id`, `nisn`, `nis`, `name`, `gender`, `phone`.

- [ ] Tambahkan `maatwebsite/excel` versi kompatibel Laravel 13/PHP 8.4 tanpa dependensi lain yang belum dibutuhkan.
- [ ] Tulis test migration dan relasi: semua tabel terbentuk, foreign key aktif, `nisn` unique, dan relasi Eloquent mengembalikan model terkait.
- [ ] Implementasikan migration dengan `restrict` pada relasi histori penting; jangan memakai cascade delete untuk menghapus data akademik tanpa keputusan eksplisit.
- [ ] Tambahkan cast tanggal dan boolean pada model, fillable sesuai pola model yang sudah ada, serta factory minimal untuk test.
- [ ] Jalankan test schema dan `php artisan migrate:fresh --seed`.
- [ ] Commit: `feat: tambah skema tahun ajaran dan peserta`.

### Task 2: Permission dan Role Domain Data Master

**Files:**

- Modify: `app/Enums/Permission.php`
- Modify: `database/seeders/RolePermissionSeeder.php`
- Modify: `docs/PERMISSIONS.md`
- Test: `tests/Feature/DomainPermissionTest.php`

**Interfaces:**

- Tambahkan permission minimum: `academic_years.view`, `academic_years.manage`, `students.view`, `students.manage`, `classes.manage`, `majors.manage`.
- Admin menerima seluruh permission melalui sinkronisasi existing.
- Role guru minimal menerima akses lihat peserta; peserta tidak menerima akses kelola master.

- [ ] Tambahkan enum, label, dan group permission dengan pola katalog existing.
- [ ] Tetapkan permission default setiap role tanpa menimpa custom permission non-admin saat seed ulang.
- [ ] Test bahwa admin dapat mengakses seluruh domain, guru hanya membaca data sesuai keputusan, dan peserta tidak dapat membuka endpoint admin.
- [ ] Dokumentasikan matriks permission baru.
- [ ] Commit: `feat: tambah permission data master`.

### Task 3: CRUD Tahun Ajaran dan Pengaturan Aktivasi

**Files:**

- Create: migration/model atau penyimpanan setting untuk `auto_deactivate_previous_academic_year`
- Create: `app/Http/Controllers/AcademicYearController.php`
- Create: request validation tahun ajaran
- Modify: `routes/web.php`
- Create: `resources/js/pages/academic-years/index.tsx`, `create.tsx`, `edit.tsx`
- Test: `tests/Feature/AcademicYearManagementTest.php`

**Interfaces:**

- Routes: `GET /academic-years`, `POST /academic-years`, `PATCH /academic-years/{academicYear}`, `DELETE /academic-years/{academicYear}`.
- Route activation/settings memakai permission `academic_years.manage`.
- Controller memakai transaksi saat mengaktifkan periode.

- [ ] Tulis test CRUD, validasi tanggal mulai sebelum tanggal selesai, nama unik, dan larangan dua periode aktif.
- [ ] Tulis test setting: default `true` menonaktifkan periode lama; `false` menolak aktivasi baru bila periode lama masih aktif dan meminta admin menonaktifkan periode lama lebih dulu.
- [ ] Tulis test periode lama yang sudah direferensikan tidak dapat diedit/hapus.
- [ ] Implementasikan controller, request, policy/permission middleware, dan UI tabel/form.
- [ ] Tampilkan status aktif dengan teks dan ikon, bukan warna saja.
- [ ] Tambahkan pengaturan admin untuk toggle perilaku aktivasi; simpan dalam setting sederhana yang kompatibel shared hosting.
- [ ] Jalankan test feature dan TypeScript.
- [ ] Commit: `feat: tambah manajemen tahun ajaran`.

### Task 4: Master Kelas dan Jurusan

**Files:**

- Create: `app/Http/Controllers/ClassroomController.php`, `MajorController.php`
- Create: request validation kelas/jurusan
- Modify: `routes/web.php`
- Create: halaman Inertia master kelas dan jurusan
- Test: `tests/Feature/AcademicMasterManagementTest.php`

**Interfaces:**

- CRUD master kelas dan jurusan di bawah permission `classes.manage` dan `majors.manage`.
- `Classroom` dan `Major` memiliki nama unik serta status aktif bila dibutuhkan untuk mencegah pilihan baru tanpa menghapus histori.

- [ ] Tulis test create/update/list, nama duplikat, akses tanpa permission, dan larangan delete saat direferensikan peserta.
- [ ] Implementasikan controller dan request validation dengan pesan Indonesia.
- [ ] Implementasikan UI admin sederhana untuk menambah, mengubah, menonaktifkan, dan melihat master.
- [ ] Gunakan select aktif pada form peserta; data nonaktif tetap tampil pada histori tetapi tidak menjadi pilihan baru.
- [ ] Jalankan test dan build frontend.
- [ ] Commit: `feat: tambah master kelas dan jurusan`.

### Task 5: CRUD Peserta Manual dan Akun Otomatis

**Files:**

- Create: `app/Actions/Students/CreateStudent.php`, `UpdateStudent.php`
- Create: `app/Http/Controllers/StudentController.php`
- Create: request validation peserta
- Modify: `app/Http/Middleware/HandleInertiaRequests.php` bila diperlukan untuk flash existing
- Modify: `routes/web.php`
- Create: `resources/js/pages/students/index.tsx`, `create.tsx`, `edit.tsx`
- Reuse: `resources/js/components/kokonutui/generated-password-banner.tsx`
- Test: `tests/Feature/StudentManagementTest.php`

**Interfaces:**

- `CreateStudent::handle(array $attributes): Student` membuat `User` role `peserta` dan `Student` dalam satu transaksi.
- `UpdateStudent::handle(Student $student, array $attributes): Student` menyinkronkan nama akademik ke `users.name` dan memperbarui data akademik.
- Routes: `GET /students`, `GET /students/create`, `POST /students`, `GET /students/{student}/edit`, `PATCH /students/{student}`.

- [ ] Tulis test create sukses: username user sama dengan NISN, role peserta terpasang, password di-hash, `must_change_password=true`, dan flash hanya membawa password sementara.
- [ ] Tulis test validasi NISN required/unique, NIS nullable, relasi master aktif, tahun ajaran aktif, dan gender sesuai nilai yang ditetapkan aplikasi.
- [ ] Tulis test update NISN dengan konflik, update nama sinkron, serta larangan mengubah relasi histori secara sembarangan.
- [ ] Implementasikan action transaksi; jangan menaruh pembuatan user tersebar di controller dan importer.
- [ ] Tampilkan banner kredensial existing setelah redirect, tanpa menampilkan password pada daftar/detail biasa.
- [ ] Tambahkan search/filter minimal berdasarkan nama, NISN, kelas, jurusan, dan tahun ajaran.
- [ ] Tambahkan proteksi backend `students.view`/`students.manage`.
- [ ] Jalankan PHPUnit target, seluruh test, PHPStan, Pint, dan TypeScript.
- [ ] Commit: `feat: tambah CRUD peserta dan akun otomatis`.

### Task 6: Import Peserta Excel

**Files:**

- Create: importer, row validation, dan result DTO/service di `app/Imports/` atau `app/Actions/Students/`
- Create: `app/Http/Controllers/StudentImportController.php`
- Create: request upload import
- Modify: `routes/web.php`
- Create: halaman import dan laporan hasil di `resources/js/pages/students/import.tsx`
- Create: template import di `storage/app/templates/peserta.xlsx` atau generator template yang tidak memerlukan file binary committed
- Test: `tests/Feature/StudentImportTest.php`

**Interfaces:**

- Kolom wajib mengikuti Lampiran B `docs/PRD-e-PKL.md`; kontrak final harus ditulis pada halaman template.
- Import result: jumlah berhasil, jumlah gagal, dan daftar baris dengan nomor baris serta pesan validasi.
- Import harus memakai action create student dari Task 5.

- [ ] Tulis test upload format valid, format bukan xlsx/xls, ukuran melebihi batas, kolom hilang, NISN duplikat di file, NISN yang sudah ada, kelas/jurusan tidak ditemukan, dan baris campuran valid-invalid.
- [ ] Dokumentasikan atomicity: setiap baris valid diproses dalam transaksi per baris, sementara baris gagal dilaporkan; tidak ada akun parsial pada satu baris.
- [ ] Implementasikan validasi file di trust boundary dan validasi row-level melalui aturan yang sama dengan CRUD manual.
- [ ] Pastikan password sementara tidak ditampilkan satu per satu tanpa batas; tampilkan hasil import dan sediakan mekanisme kredensial aman yang diputuskan di UI. Rekomendasi: hasil import hanya menampilkan jumlah sukses/gagal dan aksi reset password individual, bukan daftar password massal.
- [ ] Tambahkan template download dan contoh format ke halaman import.
- [ ] Uji import dengan fixture kecil tanpa ketergantungan jaringan.
- [ ] Commit: `feat: tambah import peserta excel`.

### Task 7: Integrasi Navigasi, UI, dan Dokumentasi

**Files:**

- Modify: sidebar/navigation component yang sudah ada
- Modify: `resources/js/pages/dashboard.tsx` bila ringkasan perlu menampilkan jumlah peserta/periode aktif
- Modify: `docs/PRD-e-PKL.md`
- Modify: `docs/PANDUAN-PENGUJIAN.md`
- Modify: `README.md`
- Test: browser/manual checklist sesuai panduan existing

- [ ] Tambahkan menu Tahun Ajaran, Peserta, Kelas, Jurusan, dan Import Peserta berdasarkan permission.
- [ ] Pastikan tampilan 360px tetap usable: tabel dapat discroll horizontal atau berubah menjadi list, form memiliki label, error, focus state, dan tombol keyboard-accessible.
- [ ] Dokumentasikan status Fase 1.2 dan checklist skenario baru: create tahun, aktivasi setting, CRUD peserta, akun login pertama, import valid/invalid, dan proteksi role.
- [ ] Perbarui PRD model data, status implementasi, dan permission matrix agar tidak tertinggal dari kode.
- [ ] Build aset dan pastikan `public/build` berubah hanya karena build yang diperlukan.
- [ ] Commit: `docs: dokumentasikan data master dan peserta`.

### Task 8: Verifikasi Akhir dan Handoff

**Files:**

- Modify only files yang gagal verifikasi; jangan melakukan refactor di luar scope.

- [ ] Jalankan `php artisan migrate:fresh --seed` pada database test/lokal.
- [ ] Jalankan `php artisan test` dan pastikan seluruh test lulus.
- [ ] Jalankan `vendor/bin/phpstan analyse` dan pastikan 0 error.
- [ ] Jalankan `vendor/bin/pint --test` dan pastikan clean.
- [ ] Jalankan `npm run types:check` dan `npm run build` dengan PATH PHP Laragon sesuai README.
- [ ] Verifikasi route list dan permission deny memakai akun admin, guru, dan peserta.
- [ ] Verifikasi tidak ada password plaintext di database/log/response daftar peserta.
- [ ] Commit akhir hanya bila semua verifikasi lulus.

## Out of Scope

- Tempat magang dan pembimbing lapangan.
- Penempatan siswa dan approval.
- Leaflet/OpenStreetMap.
- Absensi GPS, izin, koreksi, jurnal, notifikasi, ekspor rekap.
- Master jurusan/kelas berbasis struktur yang lebih kompleks seperti rombel per tingkat, kecuali kebutuhan implementasi memaksa perubahan skema.
- Pengiriman password melalui email, WhatsApp, atau background worker.

## Expected Result

Admin dapat membuat tahun ajaran, mengatur perilaku aktivasi periode, mengelola master kelas/jurusan, membuat peserta manual dengan akun otomatis, dan mengimpor peserta Excel dengan laporan baris gagal. Guru dapat melihat data sesuai permission. Peserta dapat login memakai NISN dan wajib mengganti password sementara. Data siap menjadi fondasi modul tempat magang dan penempatan berikutnya.
