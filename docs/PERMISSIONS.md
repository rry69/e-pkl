# Peran & Hak Akses

Katalog permission tinggal di kode (`app/Enums/Permission.php`). Admin sekolah hanya dapat
mencentang permission yang sudah terdaftar; menambah permission baru berarti menambah case di
enum tersebut lalu menjalankan `php artisan db:seed --class=RolePermissionSeeder`.

## Katalog

| Permission | Grup | Arti |
|---|---|---|
| `dashboard.view_all` | Dashboard | Lihat ringkasan seluruh sekolah |
| `dashboard.view_assigned` | Dashboard | Lihat ringkasan peserta binaan |
| `dashboard.view_own` | Dashboard | Lihat ringkasan pribadi |
| `users.view` | Pengguna | Buka daftar pengguna |
| `users.manage` | Pengguna | Buat, ubah, nonaktifkan, reset password pengguna |
| `roles.view` | Peran & Hak Akses | Buka daftar peran |
| `roles.manage` | Peran & Hak Akses | Buat, ubah, hapus peran dan permission-nya |
| `security.two_factor` | Keamanan | Kelola 2FA dan passkey milik sendiri |
| `academic_years.view` | Tahun Ajaran | Lihat tahun ajaran |
| `academic_years.manage` | Tahun Ajaran | Buat, ubah, hapus, dan atur aktivasi tahun ajaran |
| `students.view` | Peserta | Lihat data peserta |
| `students.manage` | Peserta | Buat, ubah, hapus, dan import data peserta |
| `classes.manage` | Data Master | Kelola data master kelas |
| `majors.manage` | Data Master | Kelola data master jurusan |
| `places.view` | Tempat Magang | Lihat daftar tempat magang |
| `places.manage` | Tempat Magang | Buat, ubah, nonaktifkan, dan hapus tempat magang |
| `placements.apply` | Penempatan | Ajukan dan tarik penempatan milik sendiri |
| `placements.view` | Penempatan | Lihat daftar penempatan yang relevan |
| `placements.approve` | Penempatan | Ajukan atas nama peserta, setujui, tolak, dan tandai selesai |
| `placements.manage` | Penempatan | Kelola seluruh penempatan dan koreksi data aktif |

Scope akses adalah bagian dari permission, bukan cek nama peran. Dashboard memakai scope
terluas yang dimiliki akun: `view_all`, lalu `view_assigned`, lalu `view_own`. Akun tanpa salah
satu permission dashboard tetap bisa masuk dan melihat empty state.

## Peran bawaan

Seeder (`RolePermissionSeeder`) membuat:

| Peran | Kode | Permission awal |
|---|---|---|
| Admin | `admin` | Seluruh katalog, selalu disinkronkan saat seed |
| Guru Pembimbing | `guru` | `dashboard.view_assigned`, `security.two_factor`, `students.view`, `places.view`, `placements.view`, `placements.approve` |
| Pembimbing Lapangan | `pembimbing_lapangan` | `dashboard.view_assigned`, `security.two_factor` |
| Peserta | `peserta` | `dashboard.view_own`, `placements.apply` |

Role non-admin hanya diberi permission default saat pertama kali dibuat. Setelah itu perubahan
admin tidak ditimpa oleh seed berikutnya.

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
- 2FA/passkey hanya disembunyikan di UI untuk akun tanpa `security.two_factor`; endpoint tetap aktif
  untuk akun yang memenuhi syarat.

## Kode terkait

- `app/Enums/Permission.php` — katalog dan label.
- `app/Models/Role.php` — model peran (memakai Spatie).
- `database/seeders/RolePermissionSeeder.php` — sinkronisasi katalog dan peran bawaan.
- `app/Http/Controllers/RoleController.php` — CRUD peran.
- `app/Http/Controllers/UserController.php` — CRUD akun staf dan reset password.
- `app/Console/Commands/CreateAdminCommand.php` — `php artisan pkl:admin`.
