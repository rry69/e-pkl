# Peran & Hak Akses

Katalog permission tinggal di kode (`app/Enums/Permission.php`). Admin sekolah hanya dapat
mencentang permission yang sudah terdaftar; menambah permission baru berarti menambah case di
enum tersebut lalu menjalankan `php artisan db:seed --class=RolePermissionSeeder`.

## Katalog

| Permission                | Grup              | Arti                                                                                 |
| ------------------------- | ----------------- | ------------------------------------------------------------------------------------ |
| `dashboard.view_all`      | Dashboard         | Lihat ringkasan seluruh sekolah                                                      |
| `dashboard.view_assigned` | Dashboard         | Lihat ringkasan peserta binaan                                                       |
| `dashboard.view_own`      | Dashboard         | Lihat ringkasan pribadi                                                              |
| `users.view`              | Pengguna          | Buka daftar pengguna                                                                 |
| `users.manage`            | Pengguna          | Buat, ubah, nonaktifkan, reset password pengguna                                     |
| `roles.view`              | Peran & Hak Akses | Buka daftar peran                                                                    |
| `roles.manage`            | Peran & Hak Akses | Buat, ubah, hapus peran dan permission-nya                                           |
| `security.two_factor`     | Keamanan          | Kelola 2FA dan passkey milik sendiri                                                 |
| `academic_years.view`     | Tahun Ajaran      | Lihat tahun ajaran                                                                   |
| `academic_years.manage`   | Tahun Ajaran      | Buat, ubah, hapus, dan atur aktivasi tahun ajaran                                    |
| `students.view`           | Peserta           | Lihat data peserta                                                                   |
| `students.manage`         | Peserta           | Buat, ubah, hapus, dan import data peserta                                           |
| `classes.manage`          | Data Master       | Kelola data master kelas                                                             |
| `majors.manage`           | Data Master       | Kelola data master jurusan                                                           |
| `places.view`             | Tempat Magang     | Lihat daftar tempat magang                                                           |
| `places.manage`           | Tempat Magang     | Buat, ubah, nonaktifkan, dan hapus tempat magang                                     |
| `placements.apply`        | Penempatan        | Ajukan dan tarik penempatan milik sendiri                                            |
| `placements.view`         | Penempatan        | Lihat daftar penempatan yang relevan                                                 |
| `placements.approve`      | Penempatan        | Ajukan atas nama peserta, setujui, tolak, dan tandai selesai                         |
| `placements.manage`       | Penempatan        | Kelola seluruh penempatan dan koreksi data aktif                                     |
| `attendance.check`        | Absensi           | Check-in/check-out dan ajukan izin/koreksi milik sendiri                             |
| `attendance.view`         | Absensi           | Buka review absensi binaan secara read-only, tanpa tombol keputusan                  |
| `attendance.decide`       | Absensi           | Setujui/tolak izin dan koreksi absensi                                               |
| `journals.write`          | Jurnal            | Tulis, ubah, dan hapus jurnal milik sendiri                                          |
| `journals.review`         | Jurnal            | Validasi atau tolak jurnal binaan                                                    |
| `journals.comment`        | Jurnal            | Baca dan komentari jurnal binaan                                                     |
| `monitoring.view`         | Monitoring        | Buka monitoring harian dan rekap per siswa                                           |
| `settings.manage`         | Pengaturan        | Ubah pengaturan operasional (auto-nonaktif tahun ajaran, target jurnal, jam absensi) |
| `exports.view`            | Ekspor & Laporan  | Ekspor rekap absensi dan jurnal `.xlsx` sesuai scope                                 |
| `reports.view`            | Ekspor & Laporan  | Buka laporan lanjutan dan arsip tahunan                                              |
| `journal_targets.manage`  | Jurnal            | Atur target jurnal per penempatan                                                    |
| `assessments.manage`      | Penilaian         | Kelola seluruh komponen dan bobot penilaian PKL                                      |
| `assessments.field`       | Penilaian         | Beri nilai komponen pembimbing lapangan                                              |
| `assessments.school`      | Penilaian         | Beri nilai komponen guru pembimbing                                                  |

Scope akses adalah bagian dari permission, bukan cek nama peran. Dashboard memakai scope
terluas yang dimiliki akun: `view_all`, lalu `view_assigned`, lalu `view_own`. Akun tanpa salah
satu permission dashboard tetap bisa masuk dan melihat empty state.

## Peran bawaan

Seeder (`RolePermissionSeeder`) membuat:

| Peran               | Kode                  | Permission awal                                                                                                                                                                                                                                               |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin               | `admin`               | Seluruh katalog, selalu disinkronkan saat seed                                                                                                                                                                                                                |
| Guru Pembimbing     | `guru`                | `dashboard.view_assigned`, `security.two_factor`, `students.view`, `places.view`, `placements.view`, `placements.approve`, `attendance.view`, `attendance.decide`, `journals.review`, `monitoring.view`, `exports.view`, `reports.view`, `assessments.school` |
| Pembimbing Lapangan | `pembimbing_lapangan` | `dashboard.view_assigned`, `security.two_factor`, `attendance.view`, `journals.comment`, `monitoring.view`, `exports.view`, `reports.view`, `assessments.field`                                                                                               |
| Peserta             | `peserta`             | `dashboard.view_own`, `placements.apply`, `attendance.check`, `journals.write`                                                                                                                                                                                |

Role non-admin hanya diberi permission default saat pertama kali dibuat. Setelah itu perubahan
admin tidak ditimpa oleh seed berikutnya. Instalasi lama mendapat katalog baru lewat migrasi
berurutan `2026_12_04_000014`, `2026_12_05_000001` s.d. `2026_12_05_000011`, yang memberi
permission tambahan tanpa menimpa permission kustom. Permission `settings.manage`,
`journal_targets.manage`, `assessments.*`, `exports.view`, dan `reports.view` juga diberikan
lewat migrasi agar database lama tidak perlu di-seed ulang.

Pembimbing lapangan memakai `attendance.view` untuk membuka `/attendance/review` dalam mode baca:
tab koreksi/izin dan detailnya terlihat, tetapi tombol setujui/tolak hanya muncul untuk akun
dengan `attendance.decide`. Demikian pula `journals.comment` tidak mencakup `journals.review`,
sehingga pembimbing tidak bisa memvalidasi jurnal.

## Aturan pengelolaan

- Satu akun hanya punya satu peran.
- Peran `admin` terkunci: tidak bisa di-rename, permission-nya selalu lengkap, dan tidak bisa dihapus.
- Peran yang masih dipakai pengguna tidak bisa dihapus.
- Akun dengan password sementara dari admin wajib mengganti password sebelum mengakses halaman lain.
- Admin tidak bisa mengubah peran atau status akunnya sendiri, sehingga minimal satu admin aktif
  selalu tersedia.
- Reset password hanya dilakukan admin (tanpa email/SMTP). Password baru ditampilkan sekali di
  halaman pengguna dan wajib diganti pemiliknya saat login.
- Registrasi publik, verifikasi email, dan reset password mandiri dinonaktifkan.
- Tahun ajaran yang diarsipkan bersifat read-only: absensi, izin, koreksi, jurnal, komentar,
  target jurnal, dan penilaian tidak dapat diubah sampai admin membuka kembali arsip. Aksi
  arsip/buka arsip hanya untuk `academic_years.manage` dan tercatat di `academic_year_audits`.
- Tahun ajaran aktif harus dinonaktifkan sebelum dapat diarsipkan.
- 2FA/passkey hanya disembunyikan di UI untuk akun tanpa `security.two_factor`; endpoint tetap aktif
  untuk akun yang memenuhi syarat.

## Kode terkait

- `app/Enums/Permission.php` — katalog dan label.
- `app/Models/Role.php` — model peran (memakai Spatie).
- `database/seeders/RolePermissionSeeder.php` — sinkronisasi katalog dan peran bawaan.
- `app/Http/Controllers/RoleController.php` — CRUD peran.
- `app/Http/Controllers/UserController.php` — CRUD akun staf dan reset password.
- `app/Console/Commands/CreateAdminCommand.php` — `php artisan pkl:admin`.
