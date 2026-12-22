# Panduan Pengujian Manual — Fase 1 (Autentikasi, Master, dan Penempatan)

> Status: **TERVERIFIKASI DENGAN GAP SISA** (6 Desember 2026)
>
> Test otomatis terakhir: 240 test lulus (1.822 assertions). Pint, PHPStan level 7 pada file tersentuh, TypeScript (`tsc --noEmit` exit 0), dan diff check lulus; `npm run build` tidak diulang pada perbaikan cast tanggal 6 Desember karena tidak ada sumber frontend berubah (build Fase 1.5/2A terakhir lulus 5 Desember 2026). Verifikasi browser Fase 1.1–1.3b, uji live admin Fase 1.5/2A 5 Desember, dan retest live 6 Desember sudah dijalankan di Chromium dengan konsol bersih; eksekusi live S1–S15 di staging, verifikasi 360 px, dan login live role non-admin tetap dicatat sebagai gap di bagian 7.

Gunakan panduan ini untuk menguji seluruh alur autentikasi dan otorisasi yang telah diimplementasikan.

---

## 1. Persiapan Lingkungan

1. Pastikan database MySQL lokal aktif (Laragon).
2. Reset dan migrasikan database:
    ```powershell
    php artisan migrate:fresh --seed
    ```
3. Buat akun Administrator pertama:
    ```powershell
    php artisan pkl:admin
    ```
    - Nama: `Admin Sekolah`
    - Username: `admin`
    - Email: `admin@smk.test` (opsional)
    - Password: `Password123` (minimal 8 karakter, kombinasi huruf & angka)
4. Jalankan aplikasi:
    ```powershell
    .\start.bat serve
    ```
    Buka browser di `http://127.0.0.1:8000`.

---

## 2. Skenario Pengujian

### Skenario A: Login Admin & Tampilan Dashboard

1. Buka `http://127.0.0.1:8000/login`.
2. Masukkan username `admin` dan password `Password123`.
3. **Ekspektasi**: Berhasil masuk ke `/dashboard`.
    - Sidebar menampilkan menu: **Dashboard**, **Pengguna**, **Peran & Hak Akses**.
    - Badge peran di sidebar / header bertuliskan **Admin**.
    - Kartu statistik menampilkan ringkasan seluruh sekolah (_scope_: `view_all`).

---

### Skenario B: Manajemen Peran (`/roles`)

1. Buka menu **Peran & Hak Akses** (`/roles`).
2. **Cek proteksi peran admin**:
    - Peran admin terkunci dan tidak memiliki tombol hapus.
3. **Buat peran baru**:
    - Klik tombol **Tambah Peran**.
    - Kode peran: `wali_kelas`
    - Nama tampilan: `Wali Kelas`
    - Centang permission: `dashboard.view_assigned` dan `users.view`.
    - Klik **Simpan**.
4. **Hapus peran (Komponen Kokonut UI Hold Button)**:
    - Pada baris `Wali Kelas` yang belum dipakai, tekan dan tahan (hold) tombol **Hapus**.
    - Tombol akan terisi warna merah secara dinamis dan berubah status menjadi _Dihapus_.
    - Peran terhapus dari daftar.

---

### Skenario C: Tambah Pengguna Baru & Password Sementara (`/users`)

1. Buka menu **Pengguna** (`/users`).
2. Klik **Tambah Pengguna**.
3. Isi data:
    - Nama: `Budi Guru`
    - Username: `guru_budi`
    - Email: `budi@smk.test`
    - Peran: pilih **Guru Pembimbing**
    - Password: centang **Buat password otomatis**
    - Status: **Aktif**
    - Klik **Simpan**.
4. **Ekspektasi**:
    - Muncul banner hijau Kokonut UI di atas tabel berisi info **Password Sementara Dibuat**.
    - Menampilkan username & password dengan tombol **Salin Kredensial**.
    - Kolom status menampilkan badge **Wajib ganti password**.
    - Salin password sementara tersebut untuk pengujian Skenario D.

---

### Skenario D: Login Pertama & Wajib Ganti Password

1. Logout dari akun admin (klik profil pojok kiri bawah sidebar -> **Keluar**).
2. Login menggunakan username `guru_budi` dan password sementara tadi.
3. Coba buka URL `http://127.0.0.1:8000/dashboard`.
4. **Ekspektasi**:
    - Sistem otomatis mengunci navigasi dan me-redirect ke `/settings/security`.
    - Muncul banner peringatan: _"Akun Anda menggunakan password sementara..."_.
5. Isi form ganti password:
    - Password Saat Ini: (masukkan password sementara)
    - Password Baru: `GuruBaru123`
    - Konfirmasi: `GuruBaru123`
    - Klik **Simpan**.
6. **Ekspektasi**:
    - Berhasil disimpan dan langsung dialihkan ke `/dashboard`.
    - Di dashboard, menu **Pengguna** dan **Peran** tidak muncul di sidebar (guru hanya punya hak `dashboard.view_assigned`).

---

### Skenario E: Reset Password Pengguna oleh Admin

1. Logout dan login kembali sebagai `admin`.
2. Buka menu **Pengguna** (`/users`).
3. Cari baris `guru_budi`, klik tombol **Reset Password Akun** (ikon kunci, warna amber).
4. Konfirmasi dialog reset.
5. **Ekspektasi**:
    - Muncul banner hijau Kokonut UI dengan password baru hasil reset dan tombol salin.
    - Status akun `guru_budi` kembali menjadi **Wajib ganti password**.

---

### Skenario F: Hapus Pengguna (Komponen Kokonut UI Hold Button)

1. Pada tabel `/users`, cari akun target (selain akun admin diri sendiri).
2. Tekan dan tahan (press & hold) tombol **Hapus** (warna merah).
3. Tombol terisi progres animasi, label berubah menjadi _Tahan..._ lalu _Dihapus_.
4. Akun pengguna terhapus dari sistem. Akun admin diri sendiri tidak menampilkan tombol hapus.

---

### Skenario G: Nonaktifkan Akun

1. Masih sebagai `admin`, klik **Edit** pada akun `guru_budi`.
2. Ubah Status Akun menjadi **Nonaktif**.
3. Klik **Simpan**.
4. Buka jendela _Incognito_ / tab baru, coba login sebagai `guru_budi`.
5. **Ekspektasi**:
    - Login gagal dengan pesan bahwa akun telah dinonaktifkan.

---

### Skenario H: Pengaturan Profil & Keamanan Mandiri

1. Login sebagai `admin`, buka menu profil (**Pengaturan** -> **Profil** / `/settings/profile`).
2. Cek input field **Username**:
    - **Ekspektasi**: Field _disabled_ / _read-only_ (hanya admin yang dapat mengubah username lewat menu Pengguna).
3. Buka tab **Keamanan** (`/settings/security`):
    - **Ekspektasi**: Akun admin memiliki permission `security.two_factor`, sehingga fitur 2FA / Passkey tampil dan siap diaktifkan jika diinginkan.
    - Akun tanpa permission tersebut (misal peserta) tidak akan melihat bagian 2FA/Passkey.

---

## 3. Lembar Ceklis Hasil Pengujian Fase 1

Status pelaksanaan pengujian per 4 Desember 2026:

| No  | Kode Skenario | Item Uji                                                                          | Hasil Uji | Keterangan                                                                                                     |
| :-: | :------------ | :-------------------------------------------------------------------------------- | :-------: | :------------------------------------------------------------------------------------------------------------- |
|  1  | Skenario A    | Login admin default via username, scope stat global, menu sidebar lengkap         | [x] LULUS | Autentikasi username valid, redirect dashboard sukses                                                          |
|  2  | Skenario B    | Proteksi role admin & hapus peran via Kokonut UI HoldButton                       | [x] LULUS | Role admin terkunci; role baru terhapus dengan animasi hold                                                    |
|  3  | Skenario C    | Tambah pengguna baru & banner hijau Kokonut UI kredensial                         | [x] LULUS | Banner emerald muncul, tombol salin kredensial berfungsi                                                       |
|  4  | Skenario D    | Login pertama kali dengan password acak & wajib ganti password                    | [x] LULUS | Otomatis dialihkan ke `/settings/security` hingga password diubah                                              |
|  5  | Skenario E    | Reset password pengguna oleh admin dengan banner emerald                          | [x] LULUS | Password di-reset, status kembali wajib ganti, banner hijau tampil                                             |
|  6  | Skenario F    | Hapus pengguna dengan Kokonut UI HoldButton & proteksi diri                       | [x] LULUS | Akun target terhapus; tombol hapus akun sendiri disembunyikan/ditolak                                          |
|  7  | Skenario G    | Nonaktifkan akun pengguna                                                         | [x] LULUS | Akun nonaktif gagal login dengan pesan penolakan                                                               |
|  8  | Skenario H    | Profil username readonly & proteksi permission 2FA                                | [x] LULUS | Username terkunci; 2FA hanya aktif untuk pemegang hak akses                                                    |
|  9  | Skenario I    | Tahun ajaran aktif otomatis/manual & proteksi hapus data berelasi                 | [x] LULUS | Setting otomatisasi berfungsi; tahun ajaran terhubung siswa terkunci                                           |
| 10  | Skenario J    | Master kelas & jurusan terpisah + indikator status Kokonut UI                     | [x] LULUS | StatusBadge & SmoothSwitch responsif; kelas/jurusan terkait terkunci                                           |
| 11  | Skenario K    | Pendaftaran peserta manual & pembuatan akun login otomatis berbasis NISN          | [x] LULUS | Akun peserta role `peserta` terbuat dengan password banner emerald                                             |
| 12  | Skenario L    | Import peserta via Excel, download template, & laporan baris gagal                | [x] LULUS | Baris valid tersimpan, baris invalid dilaporkan detail per nomor baris                                         |
| 13  | Skenario M    | Pembatasan hak akses guru (hanya lihat) vs admin (kelola)                         | [x] LULUS | Guru melihat data tanpa tombol tambah/edit/hapus/import                                                        |
| 14  | Skenario N    | Master tempat magang: CRUD, validasi koordinat/radius/kuota, akses guru & peserta | [x] LULUS | Tambah tempat via peta Leaflet, update kuota/radius/nonaktif, dan proteksi hapus tempat terpakai terverifikasi |
| 15  | Skenario O    | Penempatan peserta: pengajuan, tarik, approve, reject, koreksi, selesai           | [x] LULUS | Siklus `Diajukan → Ditarik → Diajukan → Aktif → Selesai` berhasil; validasi pembimbing dan kuota berjalan      |

**Catatan verifikasi browser (4 Desember 2026, Chromium):**

- Akun uji: admin `harry`, guru `gurutest`, peserta `0051234567`, dan pembimbing lapangan `jokodudi` yang terhubung ke `PT Nusantara Digital (Demo)`.
- Pembuatan user manual dan generate password, reset password, hold-to-delete, serta intersep ganti password awal berjalan sesuai ekspektasi.
- Tahun ajaran aktif eksklusif, CRUD jurusan/kelas, proteksi relasi master, serta import Excel dua baris valid dan satu NISN duplikat terverifikasi.
- Tempat magang baru dapat ditambahkan lewat peta Leaflet; kuota, radius, dan status nonaktif tersimpan. Tempat yang sudah dipakai menolak penghapusan.
- Pengajuan peserta dilakukan di `/my-placement`; pembatalan, pengajuan ulang, penolakan wajib catatan, persetujuan admin, koreksi, dan `Tandai selesai` berhasil sampai status `Selesai`.
- Tempat nonaktif otomatis tidak muncul pada pilihan pengajuan peserta maupun penugasan pembimbing lapangan.
- Tidak ada error JavaScript merah atau respons HTTP 500 selama seluruh pengujian.

---

## 4. Skenario Pengujian Fase 1.2 (Data Master & Peserta)

### Skenario I: Tahun Ajaran & Otomatisasi Periode Aktif (`/academic-years`)

1. Buka menu **Tahun Ajaran** (`/academic-years`).
2. Tambah tahun ajaran baru, misal `2026/2027` dengan tanggal mulai dan tanggal selesai.
3. Centang toggle otomatisasi _"Otomatis nonaktifkan periode lain saat ada periode yang diaktifkan"_.
4. Aktifkan tahun ajaran `2026/2027`.
5. **Ekspektasi**:
    - Periode sebelumnya otomatis menjadi nonaktif.
    - Tahun ajaran yang telah memiliki siswa terkunci dari penghapusan dan menampilkan badge peringatan.

---

### Skenario J: Master Kelas & Jurusan (`/classrooms`, `/majors`)

1. Buka menu **Master Kelas** (`/classrooms`).
    - Buat kelas: `XII RPL 1`, `XII RPL 2`, `XII TKJ 1`.
    - Gunakan komponen `SmoothSwitch` untuk mengaktifkan/menonaktifkan kelas.
2. Buka menu **Master Jurusan** (`/majors`).
    - Buat jurusan: `Rekayasa Perangkat Lunak`, `Teknik Komputer dan Jaringan`.
3. **Ekspektasi**:
    - Indikator status menggunakan `StatusBadge` Kokonut UI dengan pulse glow.
    - Kelas dan jurusan yang memiliki relasi dengan peserta menampilkan indikator _Terkunci_ dan tidak dapat dihapus.

---

### Skenario K: Pendaftaran Peserta Manual & Akun Otomatis (`/students/create`)

1. Buka menu **Peserta PKL** (`/students`), klik **Tambah Peserta**.
2. Isi Nama: `Budi Santoso`, NISN: `0051234567`, NIS: `21001`, Jenis Kelamin: `L`, Kelas & Jurusan terkait.
3. Klik **Simpan Peserta**.
4. **Ekspektasi**:
    - Akun pengguna login dibuat otomatis dengan username `0051234567`, role `peserta`, dan `must_change_password` aktif.
    - Banner emerald Kokonut UI menampilkan kredensial login pertama dengan tombol salin.

---

### Skenario L: Import Peserta dari Excel (`/students/import`)

1. Buka menu **Peserta PKL**, klik **Import Excel**.
2. Klik tombol **Download Template Excel** untuk mengunduh template resmi.
3. Unggah berkas spreadsheet dengan baris campuran (baris valid dan baris yang sengaja salah/duplikat).
4. Klik **Mulai Import**.
5. **Ekspektasi**:
    - Baris valid berhasil diimpor dan dibuatkan akun loginnya.
    - Baris yang salah ditampilkan dalam tabel laporan kegagalan lengkap dengan nomor baris dan rincian kesalahan.

---

### Skenario N: Master Tempat Magang/DUDI (`/places`)

1. Login sebagai admin, buka menu **Tempat Magang** (`/places`).
2. Klik **Tambah Tempat Magang**, isi nama, alamat, kontak, kuota, dan radius. Saat modal dibuka, browser meminta izin lokasi dan peta otomatis mengarah ke lokasi Anda (jika diizinkan). Alternatifnya, ketik lokasi di kolom pencarian lalu tekan **Enter/Cari**, klik peta, geser pin, atau tekan **Tandai titik ini** (pin menempel di tengah peta, peta tetap bisa digeser/di-zoom) lalu **Konfirmasi titik**; pastikan latitude dan longitude terisi otomatis. Simpan.
3. **Ekspektasi**: data tampil di tabel dengan status **Aktif**.
4. Ubah data, misalnya kuota dan radius, lalu simpan.
5. Coba simpan nama yang sama dengan perbedaan spasi/huruf besar-kecil.
6. **Ekspektasi**: ditolak dengan pesan "Nama tempat magang sudah terdaftar."
7. Coba isi latitude `91`, longitude `-181`, radius `0`, dan kuota `0`.
8. **Ekspektasi**: setiap field ditolak dengan pesan validasi Indonesia.
9. Nonaktifkan tempat magang; pastikan tetap tampil di daftar dengan status **Nonaktif**.
10. Hapus tempat magang yang belum dipakai menggunakan tombol tahan **Hapus**.
11. Login sebagai guru pembimbing: menu dan daftar terlihat, tetapi tombol tambah/edit/hapus tidak ada.
12. Login sebagai peserta dan buka `/places` langsung.
13. **Ekspektasi**: guru mendapat HTTP 403 saat memanggil endpoint kelola; peserta mendapat HTTP 403.
14. Kecilkan viewport ke 360px; pastikan tabel dapat digeser horizontal dan modal tidak melebar keluar layar.

---

### Skenario O: Penempatan Peserta (`/my-placement`)

1. Login sebagai peserta dengan profil siswa dan tahun ajaran aktif, buka `/my-placement`.
2. Klik **Ajukan penempatan**, pilih tempat aktif dengan kuota, isi periode dalam tahun ajaran aktif, lalu kirim.
3. **Ekspektasi**: status menjadi **Diajukan**, kuota tidak berkurang sebelum approval, dan histori menyimpan pengajuan.
4. Login sebagai guru, buka `/placements`, pilih pengajuan, isi guru dan pembimbing lapangan dari tempat yang sama, lalu setujui.
5. **Ekspektasi**: status langsung menjadi **Aktif**; approval ditolak bila kuota penuh, guru bukan role `guru`, atau pembimbing bukan role `pembimbing_lapangan` dari tempat tersebut.
6. Uji **Tolak** dengan catatan, lalu pastikan status **Ditolak** dan peserta dapat mengajukan ulang.
7. Login sebagai peserta, tarik pengajuan yang masih **Diajukan**; pastikan status menjadi **Ditarik** tanpa hard delete.
8. Login sebagai admin, tandai penempatan aktif **Selesai**, lalu uji koreksi tanggal/guru/pembimbing; tempat tidak dapat diubah.
9. Uji dua submit/approval bersamaan pada kuota terakhir; paling banyak satu penempatan aktif/selesai yang masuk kuota.
10. Kecilkan viewport ke 360px; pastikan tabel horizontal dan status tetap terbaca tanpa mengandalkan warna.

---

---

### Skenario I: Absensi Siswa & Pengajuan Koreksi/Izin (`/attendance`)

1. Login sebagai Siswa yang memiliki penempatan aktif.
2. Buka menu **Aktivitas PKL > Absensi Saya** (`/attendance`).
3. Verifikasi info tempat PKL, radius, dan jendela check-in.
4. Klik **Check-in Sekarang (GPS)**:
    - Jika koordinat di dalam radius: status berubah menjadi Hadir / Terlambat.
    - Jika koordinat di luar radius: tercatat Luar Radius (dihitung alpha sampai dikoreksi).
5. Klik **Check-out Sekarang**:
    - Jam check-out tercatat dan tombol dinonaktifkan.
6. Klik **Ajukan Izin / Sakit**:
    - Isi tipe, rentang tanggal, alasan, dan unggah surat (opsional).
7. Klik **Ajukan Koreksi Absensi**:
    - Isi tanggal, alasan, dan lampiran bukti.

---

### Skenario J: Jurnal Kegiatan & Review Guru/Pembimbing (`/journals`)

1. Siswa membuka menu **Jurnal Kegiatan** (`/journals`).
2. Klik **Tulis jurnal**: isi tanggal, judul kegiatan, deskripsi, dan unggah foto dokumentasi (maks 3 foto).
3. Login sebagai Guru Pembimbing:
    - Buka menu **Review Jurnal** (`/journals/review`).
    - Validasi atau tolak jurnal dengan memberikan catatan evaluasi.
4. Login sebagai Pembimbing Lapangan (DUDI):
    - Buka menu **Review Jurnal** atau halaman detail jurnal siswa.
    - Berikan komentar apresiasi/evaluasi teknis lapangan.

---

### Skenario K: Monitoring Harian & Rekap Kehadiran (`/monitoring`)

1. Login sebagai Guru Pembimbing atau Admin.
2. Buka menu **Monitoring Harian** (`/monitoring`).
3. Gunakan filter tanggal, kelas, tempat PKL, atau status kehadiran.
4. Cek ringkasan angka: total, hadir, terlambat, izin, sakit, alpha, belum absen.
5. Klik **Rekap 30 Hari** pada baris siswa:
    - Buka halaman `/monitoring/{placement}`.
    - Verifikasi rincian histori 30 hari ke belakang dan ringkasan kehadiran.

## 5. Ceklis Hasil Pengujian Live Fase 1.4

Pengujian interaktif Chromium, 4 Desember 2026, menggunakan data lokal:

| No  | Area                                |   Hasil   | Catatan                                                                                                                                                                                                                                                                                                                                                           |
| :-: | :---------------------------------- | :-------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | Check-in/out GPS peserta            | [x] LULUS | Check-in dan check-out tersimpan; jarak 0 m, akurasi 15 m, status terlambat. Jendela kerja sementara dibuka selama tes.                                                                                                                                                                                                                                           |
|  2  | Pengajuan izin dengan lampiran      | [x] LULUS | Form dan file `surat-izin.png` tersimpan.                                                                                                                                                                                                                                                                                                                         |
|  3  | Pengajuan koreksi dengan lampiran   | [x] LULUS | Pengajuan tanggal 03/12/2026 beserta lampiran tersimpan dan disetujui guru dengan catatan.                                                                                                                                                                                                                                                                        |
|  4  | Pengajuan jurnal dengan foto        | [x] LULUS | Jurnal dan `test-journal-photo.png` tersimpan; guru memvalidasi jurnal.                                                                                                                                                                                                                                                                                           |
|  5  | Review pembimbing DUDI              | [x] LULUS | `jokodudi` mengirim komentar jurnal; komentar tampil pada entri.                                                                                                                                                                                                                                                                                                  |
|  6  | Keputusan izin                      | [x] LULUS | Validasi benturan absensi, penolakan, dan persetujuan izin tanpa konflik berhasil diuji melalui UI.                                                                                                                                                                                                                                                               |
|  7  | Monitoring harian dan rekap 30 hari | [x] LULUS | Rekap 30 hari menampilkan ringkasan dan histori. Filter kelas (`classroom_id`), tempat (`place_id`), dan seluruh status diuji satu per satu pada `/monitoring`; hasil cocok dengan data tanggal uji, filter kosong menampilkan 0 baris, dan status `libur` menampilkan 1 baris. Ringkasan sengaja tetap mencakup seluruh penempatan meski daftar difilter status. |

Catatan: pengujian menggunakan data pengembangan dan jam kerja sementara. Jam kerja telah dipulihkan ke konfigurasi normal `07:00–15:00`, Senin–Jumat. Data uji tersimpan di database lokal; jangan gunakan catatan ini sebagai bukti data produksi.

---

**Kesimpulan:** Seluruh skenario Fase 1.4 pada ceklis lulus, termasuk persetujuan izin tanpa benturan absensi. Tidak ditemukan kecacatan pada skenario yang berhasil dijalankan; hasil ini bukan bukti bahwa sistem bebas dari semua kecacatan. Pengujian otomatis yang tercatat: 195 feature test lulus, 1.374 assertions; `git diff --check` bersih. Fase 1.4 berstatus **selesai untuk cakupan yang diuji**.

---

## 6. Catatan Rilis Fase 1.5 / 2A

### 6.1 Permission dan route baru

| Route                                                                       | Permission                                                      | Fungsi                                                                                                            |
| --------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `GET/PATCH /settings/admin`                                                 | `settings.manage`                                               | Pengaturan operasional (hari/jam kerja, toleransi, akurasi, radius, hari libur, auto-nonaktif tahun ajaran).      |
| `PATCH /notifications/read-all`, `PATCH /notifications/{notification}/read` | login                                                           | Dropdown notifikasi in-app milik sendiri pada header (ikon bell + badge angka).                                   |
| `GET /exports`                                                              | `reports.view` atau `exports.view`                              | Redirect ke halaman gabungan `/reports` (filter diteruskan).                                                      |
| `GET /exports/download`                                                     | `exports.view`                                                  | Ekspor rekap absensi/jurnal `.xlsx`, throttle 10/menit.                                                           |
| `PATCH /placements/{placement}/journal-target`                              | `journal_targets.manage`                                        | Target jurnal per penempatan.                                                                                     |
| `GET /assessments`, `PATCH /placements/{placement}/assessments/{component}` | `assessments.manage`, `assessments.field`, `assessments.school` | Nilai komponen lapangan/sekolah.                                                                                  |
| `PATCH /placements/{placement}/assessment-weights`                          | `assessments.manage`                                            | Ubah bobot komponen.                                                                                              |
| `GET /reports`                                                              | `reports.view` atau `exports.view`                              | Halaman gabungan Laporan & Ekspor: ringkasan hanya untuk `reports.view`, tombol unduh hanya untuk `exports.view`. |
| `PATCH /academic-years/{year}/archive`, `.../reopen`                        | `academic_years.manage`                                         | Tutup/buka arsip tahun ajaran ber-audit.                                                                          |

Permission diberikan ke role default lewat migrasi `2026_12_05_000001` s.d. `000011`
tanpa menimpa permission kustom. `reports.view` dan `exports.view` diberikan ke admin,
guru, dan pembimbing lapangan; peserta tidak mendapat akses laporan.

### 6.2 Setting, filter, notifikasi, penilaian, dan arsip

- Kunci setting: `auto_deactivate_previous_academic_year`, `pkl_work_days`,
  `pkl_work_start`, `pkl_work_end`, `pkl_late_grace_minutes`, `pkl_max_accuracy_m`,
  `pkl_default_radius_m`, `pkl_holidays`. Fallback ada di `config/pkl.php`.
- Filter ekspor: `academic_year_id`, `start_date`, `end_date`, `classroom_id`, `major_id`,
  `place_id`, `student_id`, `attendance_status`, `journal_status`, `types[]` (`attendance`,
  `journal`). Hasil kosong tidak membuat file; pengguna diarahkan ulang dengan toast.
- Filter laporan: `academic_year_id`, `classroom_id`, `major_id`, `place_id`, `teacher_id`,
  `supervisor_id`, `status`. Semua data dibatasi `Placement::visibleTo()`.
- Event notifikasi mencakup siklus penempatan (`placement_submitted`, `placement_withdrawn`, `placement_approved`, `placement_assigned`, `placement_rejected`, `placement_completed`, `placement_updated`), izin/koreksi (`leave_submitted`, `leave_approved`, `leave_rejected`, `correction_submitted`, `correction_approved`, `correction_rejected`), jurnal (`journal_submitted`, `journal_resubmitted`, `journal_validated`, `journal_rejected`, `journal_commented`), penilaian (`assessment_finalized`, `assessment_weights_updated`), dokumen (`document_issued`), tahun ajaran (`academic_year_activated`, `academic_year_archived`, `academic_year_reopened`), akun (`account_created`, `password_reset`), dan `daily_reminder`.
  Notifikasi disimpan di tabel `notifications` dan dikirim sinkron, jadi tidak wajib worker.
- Penilaian: dua komponen (`lapangan` default 60, `sekolah` default 40), skor 0-100,
  total bobot wajib 100. Draft masih dapat diubah; final read-only. Nilai akhir hanya
  dihitung bila kedua komponen final, lalu dibulatkan 2 desimal. Setiap perubahan dicatat
  di `assessment_audits`.
- Arsip: tahun ajaran aktif tidak dapat diarsipkan. Tahun terarsip menolak perubahan absensi,
  izin, koreksi, jurnal, komentar, target jurnal, dan penilaian melalui `ArchiveGuard`,
  tetapi histori tetap terbaca. Aksi arsip/buka arsip tercatat di `academic_year_audits`.
- Prasyarat PDF: surat, keterangan selesai, dan sertifikat **belum dibuat** sampai sekolah
  mengisi kontrak di `docs/superpowers/specs/2026-12-05-document-template-contract.md`
  (template, field, tanda tangan, penomoran, aturan terbit ulang).

### 6.3 Skenario browser manual Fase 1.5 / 2A

Jalankan pada **staging bersih**, bukan produksi. Semua angka pada skenario ini berasal dari
data uji tetap yang dibuat `ManualTestSeeder`, jadi hasilnya pasti, bukan perkiraan. S1-S6
menguji Fase 1.5; S7-S15 menguji Fase 2A.

Penting:

- Seeder hanya menambah/menyetel data berawalan `uji.` dan data uji tetap, lalu mengembalikan
  pengaturan operasional ke baseline. Seeder **tidak** menghapus data non-uji, tetapi
  menonaktifkan tahun ajaran lain agar hanya `2026/2027` yang aktif.
- Jalankan skenario berurutan. Beberapa langkah sengaja mengubah data; mengulang seeder
  mengembalikan data uji ke kondisi awal, termasuk menghapus baris tambahan buatan S2/S13 pada
  penempatan uji dan notifikasi akun `uji.*`.
- Login memakai **username**, bukan email. Semua akun uji memakai password `Uji12345!`.

#### 6.3.1 Menyiapkan data uji tetap

```bash
php artisan db:seed --class=RolePermissionSeeder   # lewati bila role sudah ada
php artisan db:seed --class=ManualTestSeeder
```

Akun uji:

| Username          | Nama                | Role                |
| ----------------- | ------------------- | ------------------- |
| `uji.admin`       | Admin Uji           | admin               |
| `uji.guru`        | Guru Uji Rina       | guru                |
| `uji.pembimbing`  | Pembimbing Uji Andi | pembimbing lapangan |
| `uji.pembimbing2` | Pembimbing Uji Bayu | pembimbing lapangan |
| `uji.ayu`         | Ayu Lestari         | peserta             |
| `uji.bima`        | Bima Saputra        | peserta             |
| `uji.citra`       | Citra Dewi          | peserta             |

Tahun ajaran: `2026/2027` (1 Jul 2026 - 30 Jun 2027, **Aktif**) dan `2025/2026`
(1 Jul 2025 - 30 Jun 2026, **Nonaktif**).

Penempatan:

| Kode | Peserta                        | Kelas  | Tahun     | Tempat           | Guru          | Pembimbing          | Periode                  | Status                                  |
| ---- | ------------------------------ | ------ | --------- | ---------------- | ------------- | ------------------- | ------------------------ | --------------------------------------- |
| P1   | Ayu Lestari (NISN 0099000001)  | XI AKL | 2026/2027 | PT Uji Nusantara | Guru Uji Rina | Pembimbing Uji Andi | 1 Jul 2026 - 30 Jun 2027 | Aktif                                   |
| P2   | Bima Saputra (NISN 0099000002) | XI TKJ | 2026/2027 | CV Uji Kreatif   | Guru Uji Rina | Pembimbing Uji Bayu | 1 Jul 2026 - 30 Jun 2027 | Aktif                                   |
| P3   | Citra Dewi (NISN 0099000003)   | XI DKV | 2025/2026 | PT Uji Nusantara | Guru Uji Rina | Pembimbing Uji Andi | 1 Jul 2025 - 30 Sep 2025 | Aktif (sengaja, untuk uji blokir arsip) |

Absensi (8 baris):

| Tanggal    | Peserta | Jam masuk | Jarak (m) | Akurasi (m) | Status        |
| ---------- | ------- | --------- | --------- | ----------- | ------------- |
| 2026-08-03 | Ayu     | 06:55     | 12        | 8           | Hadir         |
| 2026-08-04 | Ayu     | 07:10     | 20        | 10          | Hadir         |
| 2026-08-05 | Ayu     | 07:20     | 25        | 12          | Terlambat     |
| 2026-08-06 | Ayu     | 07:05     | 350       | 20          | Luar Radius   |
| 2026-08-07 | Ayu     | 07:05     | 30        | 250         | Perlu Koreksi |
| 2026-08-03 | Bima    | 06:50     | 10        | 5           | Hadir         |
| 2026-08-04 | Bima    | 07:12     | 15        | 6           | Hadir         |
| 2025-07-02 | Citra   | 06:58     | 18        | 9           | Hadir         |

Jurnal (7 baris):

| Tanggal    | Peserta | Judul                    | Status                                         |
| ---------- | ------- | ------------------------ | ---------------------------------------------- |
| 2026-08-03 | Ayu     | Menginput data pelanggan | Menunggu                                       |
| 2026-08-04 | Ayu     | Merekap laporan harian   | Divalidasi (Guru Uji Rina)                     |
| 2026-08-05 | Ayu     | Membuat arsip dokumen    | Ditolak (catatan "Foto kegiatan belum jelas.") |
| 2026-08-04 | Bima    | Membuat desain banner    | Divalidasi (Guru Uji Rina)                     |
| 2026-08-05 | Bima    | Revisi desain feed       | Menunggu                                       |
| 2025-07-03 | Citra   | Membuat laporan PKL      | Divalidasi (Guru Uji Rina)                     |
| 2025-07-04 | Citra   | Menyusun dokumentasi     | Menunggu                                       |

Data lain:

- Target jurnal: P1 = `10`, P2 = `0` (tampil "Belum diatur").
- Izin: Ayu `2026-08-10` status **Diajukan** (dipakai S2); Bima **hari ini** status
  **Disetujui** (dipakai S6 untuk mengeluarkan Bima dari pengingat).
- Penilaian: P1 dan P2 sudah punya dua komponen `lapangan` (bobot 60) dan `sekolah`
  (bobot 40), keduanya **Draft** dan nilai kosong.

Baseline setelah seeder: 7 akun uji, 3 peserta uji, 3 penempatan uji, 8 absensi, 7 jurnal,
2 izin, 2 target jurnal, 4 komponen penilaian, 0 audit arsip, 0 notifikasi.

#### S1 - Admin: pengaturan operasional (`/settings/admin`)

1. Login `uji.admin`, buka `/settings/admin`. Baseline: hari kerja Senin-Jumat, jam
   07:00-15:00, toleransi `15`, akurasi `100`, radius `100`, hari libur kosong.
2. Ubah: Jumat **tidak dicentang**, jam mulai `07:30`, jam selesai `14:30`, toleransi `10`,
   akurasi `50`, radius `150`, hari libur `2026-12-25`, lalu **Simpan**.
3. **Ekspektasi**: toast "Pengaturan berhasil disimpan." dan setelah reload semua nilai di
   langkah 2 tampil persis.
4. Uji input tidak valid satu per satu: jam selesai `06:00`, toleransi `-1`, akurasi `0`,
   radius `0`, hari libur `25-12-2026`.
5. **Ekspektasi**: setiap input ditolak (pesan tampil di field terkait) dan nilai tersimpan
   tidak berubah.
6. Buka `/academic-years`, tambah tahun `2027/2028` (1 Jul 2027 - 30 Jun 2028) dengan opsi
   **Jadikan Tahun Ajaran Aktif**.
7. **Ekspektasi**: `2026/2027` otomatis menjadi **Nonaktif**, `2027/2028` **Aktif**, dan hanya
   satu tahun aktif.
8. Ubah `2026/2027` menjadi aktif lagi.
9. **Ekspektasi**: `2027/2028` menjadi **Nonaktif** dan `2026/2027` kembali **Aktif**.
10. Hapus tahun `2027/2028` (tahan tombol **Hapus**).
11. **Ekspektasi**: tahun `2027/2028` hilang; tersisa `2026/2027` (Aktif) dan `2025/2026`
    (Nonaktif).
12. Kembalikan pengaturan ke baseline: Senin-Jumat, `07:00`, `15:00`, `15`, `100`, `100`,
    hari libur kosong; simpan.
13. **Ekspektasi**: halaman menampilkan nilai baseline lagi. Skenario S6 bergantung pada
    pemulihan ini.

#### S2 - Dropdown notifikasi (ikon bell di header)

1. Login `uji.guru`, buka `/attendance/review`. Setujui izin Ayu tanggal **10 Agustus 2026**
   dengan catatan `Disetujui untuk uji.`.
2. **Ekspektasi**: toast sukses; status izin menjadi **Disetujui**.
3. Login `uji.ayu`. Badge ikon bell di header bernilai **1**. Klik ikon bell untuk membuka panel dropdown.
4. **Ekspektasi**: tepat 1 item berjudul **"Pengajuan izin/sakit disetujui"** dengan tautan ke
   `/attendance`.
5. Klik item tersebut atau tombol **Tandai semua dibaca**.
6. **Ekspektasi**: badge menjadi **0**, item tetap ada di dropdown (tanpa penanda belum dibaca).
7. Login `uji.bima`, buka dropdown bell di header.
8. **Ekspektasi**: badge **0** dan empty state **"Belum ada notifikasi."**; notifikasi Ayu tidak
   terlihat.
9. Login `uji.citra`; hasilnya sama (0 notifikasi, empty state).
10. Login `uji.ayu` lagi; pastikan item tetap 1 dan sudah bertanda dibaca.
11. **Ekspektasi DB**: tabel `notifications` berisi baris untuk Ayu, tipe
    `leave_approved`, `read_at` terisi setelah langkah 5.

#### S3 - Ekspor absensi (`/exports`)

Semua unduhan memakai jenis rekap **Absensi**. Nama file: `rekap-pkl-YYYYMMDD-HHMMSS.xlsx`;
sheet `Absensi`; 18 kolom (No, NISN, Nama, Kelas, Jurusan, Tempat PKL, Guru Pembimbing,
Pembimbing Lapangan, Tanggal, Jam Masuk, Jam Pulang, Status Kehadiran, Jarak/Akurasi masuk dan
pulang, Sumber, Catatan). Baris penutup berisi `Total baris` dan rekap status.

| Filter                                | Baris data | Total Hadir | Terlambat | Luar Radius | Perlu Koreksi |
| ------------------------------------- | ---------: | ----------: | --------: | ----------: | ------------: |
| Semua kosong                          |          8 |           5 |         1 |           1 |             1 |
| Tahun `2026/2027`                     |          7 |           4 |         1 |           1 |             1 |
| Tanggal `2026-08-05` s/d `2026-08-05` |          1 |           0 |         1 |           0 |             0 |
| Peserta `Ayu Lestari`                 |          5 |           2 |         1 |           1 |             1 |
| Kelas `XI TKJ`                        |          2 |           2 |         0 |           0 |             0 |
| Tempat `CV Uji Kreatif`               |          2 |           2 |         0 |           0 |             0 |
| Status `Luar Radius`                  |          1 |           0 |         0 |           1 |             0 |

1. Ulangi tabel di atas satu per satu, unduh, dan cocokkan jumlah baris serta baris total.
2. Baris `2026-08-05` harus memuat Ayu, jam masuk `07:20`, status **Terlambat**.
3. Baris `Luar Radius` harus memuat Ayu `2026-08-06`, jarak `350`.
4. Pilih Tahun `2026/2027` + Kelas `XI DKV` (tidak ada data), lalu unduh.
5. **Ekspektasi**: toast **"Tidak ada data pada filter tersebut. File tidak dibuat."**, tidak
   ada file terunduh, halaman tetap di `/exports`.
6. Tunggu 1 menit setelah unduhan terakhir, lalu klik **Unduh Excel** 11 kali dalam satu menit.
7. **Ekspektasi**: 10 unduhan pertama menghasilkan file; unduhan ke-11 ditolak **HTTP 429**.

#### S4 - Ekspor jurnal (`/exports`)

Jenis rekap **Jurnal**. Sheet `Jurnal`; kolom Tanggal, Judul, Status Validasi, Catatan Review,
Validator, Waktu Validasi, dan identitas peserta.

| Filter                                  | Baris data | Divalidasi | Menunggu | Ditolak |
| --------------------------------------- | ---------: | ---------: | -------: | ------: |
| Semua kosong                            |          7 |          3 |        3 |       1 |
| Tahun `2026/2027`                       |          5 |          2 |        2 |       1 |
| Tahun `2025/2026`                       |          2 |          1 |        1 |       0 |
| Status `Menunggu`                       |          3 |          0 |        3 |       0 |
| Status `Divalidasi` + tahun `2026/2027` |          2 |          2 |        0 |       0 |
| Status `Ditolak`                        |          1 |          0 |        0 |       1 |
| Tanggal `2026-08-04` s/d `2026-08-04`   |          2 |          2 |        0 |       0 |
| Peserta `Ayu Lestari`                   |          3 |          1 |        1 |       1 |

1. Cocokkan setiap unduhan dengan tabel.
2. Baris **Ditolak** harus memuat judul "Membuat arsip dokumen" dan catatan review
   "Foto kegiatan belum jelas.".
3. Baris **Divalidasi** harus memuat validator `Guru Uji Rina` dan waktu validasi terisi.
4. Pilih Tahun `2026/2027` + Peserta `Citra Dewi` (tidak ada data).
5. **Ekspektasi**: toast tanpa file, bukan file kosong.

#### S5 - Target jurnal (`/placements` dan `/journals`)

1. Login `uji.admin`, buka `/placements`.
2. **Ekspektasi**: baris Ayu menampilkan **"10 jurnal"**, Bima **"Belum diatur"**, dan ikon
   target hanya muncul pada penempatan berstatus aktif.
3. Login `uji.ayu`, buka `/journals`.
4. **Ekspektasi**: teks **"1 dari 10 jurnal tervalidasi (10%) · 9 jurnal lagi"**.
5. Login admin, ubah target Ayu menjadi `12`.
6. **Ekspektasi**: tabel penempatan menampilkan **"12 jurnal"**; halaman jurnal Ayu menampilkan
   **"1 dari 12 jurnal tervalidasi (8%) · 11 jurnal lagi"**.
7. Ubah target menjadi `3`; halaman jurnal Ayu menampilkan
   **"1 dari 3 jurnal tervalidasi (33%) · 2 jurnal lagi"**.
8. Ubah target menjadi `0`; tabel menampilkan **"Belum diatur"** dan halaman jurnal Ayu
   menampilkan **"Target belum ditetapkan. Progres tetap dihitung dari jurnal yang divalidasi."**
9. Isi `-1`; **ekspektasi** pesan **"Target jurnal tidak boleh negatif."**. Isi `1001`;
   **ekspektasi** pesan **"Target jurnal maksimal 1000."**. Nilai target tidak berubah.
10. Kembalikan target Ayu ke `10`.
11. Login `uji.guru` dan `uji.pembimbing`: ikon target tidak tampil. Panggil langsung
    `PATCH /placements/{id}/journal-target` → **403**.
12. Login `uji.ayu` dan panggil endpoint yang sama → **403**.

#### S6 - Pengingat harian (CLI, bukan produksi)

Jalankan pada hari **Senin-Jumat** dan pada hari yang sama dengan seeder, setelah S1
mengembalikan pengaturan baseline (tidak ada hari libur hari ini). Jika hari ini Sabtu, Minggu,
atau libur, perintah mencetak `Hari ini bukan hari kerja, pengingat dilewati.`; ulangi S6 pada
hari kerja berikutnya setelah menjalankan ulang seeder.

1. Set `daily_reminder_enabled` menjadi `true` di `config/pkl.php`.
2. Jalankan `php artisan pkl:daily-reminders --pretend`.
3. **Ekspektasi output** tepat:
    ```
    Ayu Lestari
    1 penerima pengingat.
    ```
    Bima tidak muncul karena punya izin **Disetujui** hari ini; Citra tidak muncul karena
    penempatannya berakhir `2025-09-30`.
4. Jalankan `php artisan pkl:daily-reminders`.
5. **Ekspektasi**: `1 pengingat dikirim.`
6. Jalankan lagi perintah yang sama pada hari yang sama.
7. **Ekspektasi**: `0 pengingat dikirim.` (kunci `daily-reminder:YYYY-MM-DD` mencegah duplikat).
8. Buka dropdown bell di header sebagai `uji.ayu`: total bertambah item pengingat berjudul **"Pengingat absensi dan jurnal"** (belum dibaca).
9. Kembalikan `daily_reminder_enabled` menjadi `false`.

#### S7 - Nilai komponen lapangan (pembimbing lapangan)

1. Login `uji.pembimbing`, buka `/assessments`.
2. **Ekspektasi**: tepat 2 baris, yaitu Ayu (XI AKL) dan Citra (XI DKV); Bima tidak tampil.
3. Pada baris Ayu, isi komponen **Lapangan** dengan `85`, klik **Draft**.
4. **Ekspektasi**: toast "Nilai komponen disimpan sebagai draft.", komponen berstatus **Draft**,
   nilai tampil `85`, dan nilai akhir masih **"Menunggu kedua komponen final"**.
5. Coba simpan `101`; **ekspektasi** pesan **"Nilai tidak boleh lebih dari 100."**.
6. Coba simpan `-1`; **ekspektasi** pesan **"Nilai tidak boleh kurang dari 0."**.
7. Kosongkan nilai lalu simpan; **ekspektasi** pesan **"Nilai wajib diisi."**.
8. **Ekspektasi akhir**: nilai Ayu tetap `85` dan tetap Draft; tidak ada audit baru dari
   percobaan gagal.
9. Login `uji.guru`, buka `/assessments`: nilai Lapangan Ayu terlihat `85` tetapi input
   terkunci (guru tidak dapat mengubah komponen lapangan).

#### S8 - Nilai komponen sekolah (guru)

1. Login `uji.guru`, buka `/assessments`.
2. **Ekspektasi**: 3 baris (Ayu, Bima, Citra), masing-masing dengan dua komponen.
3. Pada baris Ayu, isi komponen **Sekolah** dengan `90`, klik **Draft**.
4. **Ekspektasi**: komponen Sekolah Ayu berstatus **Draft**, nilai `90`; nilai akhir masih
   **"Menunggu kedua komponen final"**.
5. Login `uji.pembimbing`: nilai Sekolah Ayu terlihat `90` tetapi input terkunci.
6. Login `uji.ayu`, buka `/assessments` dan `/reports`.
7. **Ekspektasi**: keduanya **HTTP 403**.
8. Buka dashboard Ayu.
9. **Ekspektasi**: pesan **"Nilai akhir tampil setelah kedua komponen penilaian difinalkan."**
   dan tidak ada angka nilai akhir.

#### S9 - Finalisasi, bobot, dan nilai akhir

1. Login `uji.admin`, buka `/assessments`, baris Ayu.
2. Klik **Finalkan** pada komponen Lapangan (nilai `85`).
3. **Ekspektasi**: komponen Lapangan berstatus **Final**, input terkunci, toast "Nilai komponen
   difinalkan.", dan nilai akhir masih **"Menunggu kedua komponen final"**.
4. Klik **Finalkan** pada komponen Sekolah (nilai `90`).
5. **Ekspektasi**: komponen Sekolah berstatus **Final** dan nilai akhir Ayu tampil **`87`**
   (di halaman penilaian tertulis `(mentah 87)`), hasil `(85 x 60 + 90 x 40) / 100`.
6. Buka `/reports`: baris Ayu pada kolom **Nilai akhir** menampilkan **`87`**; baris Bima dan
   Citra menampilkan **`-`**.
7. Buka dashboard `uji.ayu`: nilai akhir menampilkan **`87`**.
8. Coba ubah nilai Lapangan Ayu: input tidak aktif. Panggil endpoint `PATCH` langsung →
   **422** dengan pesan **"Nilai komponen ini sudah final dan tidak dapat diubah."**.
9. Ubah bobot Ayu menjadi `70/30` → **422** pesan
   **"Bobot tidak dapat diubah setelah ada komponen yang final."**.
10. Pada baris Bima, ubah bobot menjadi `70/30` → berhasil (toast "Bobot penilaian diperbarui.").
11. Ubah bobot Bima menjadi `70/40` → **422** pesan
    **"Total bobot lapangan dan sekolah harus 100."**.
12. Kembalikan bobot Bima ke `60/40`.
13. **Ekspektasi audit**: baris Ayu memiliki tepat 4 audit: Lapangan `saved` oleh
    `Pembimbing Uji Andi` (null → 85.00, draft → draft), Lapangan `finalized` oleh `Admin Uji`
    (85.00, draft → final), Sekolah `saved` oleh `Guru Uji Rina` (null → 90.00, draft → draft),
    Sekolah `finalized` oleh `Admin Uji` (90.00, draft → final). Semua mencatat waktu.

#### S10 - Laporan admin: filter dan ringkasan (`/reports`)

Baseline setelah S9 (sebelum S12): Ayu final `87`, Bima dan Citra belum final. Ringkasan
adalah 7 kartu: Penempatan, Hadir, Terlambat, Jurnal tervalidasi, Nilai final, Luar radius,
Perlu koreksi.

| Filter                             | Baris | Hadir | Terlambat | Luar radius | Perlu koreksi | Jurnal valid | Nilai final |
| ---------------------------------- | ----: | ----: | --------: | ----------: | ------------: | -----------: | ----------: |
| Semua kosong                       |     3 |     5 |         1 |           1 |             1 |            3 |           1 |
| Tahun `2026/2027`                  |     2 |     4 |         1 |           1 |             1 |            2 |           1 |
| Kelas `XI AKL`                     |     1 |     2 |         1 |           1 |             1 |            1 |           1 |
| Kelas `XI TKJ`                     |     1 |     2 |         0 |           0 |             0 |            1 |           0 |
| Jurusan `Desain Komunikasi Visual` |     1 |     1 |         0 |           0 |             0 |            1 |           0 |
| Tempat `PT Uji Nusantara`          |     2 |     3 |         1 |           1 |             1 |            2 |           1 |
| Guru `Guru Uji Rina`               |     3 |     5 |         1 |           1 |             1 |            3 |           1 |
| Pembimbing `Pembimbing Uji Andi`   |     2 |     3 |         1 |           1 |             1 |            2 |           1 |
| Pembimbing `Pembimbing Uji Bayu`   |     1 |     2 |         0 |           0 |             0 |            1 |           0 |
| Status `Aktif`                     |     3 |     5 |         1 |           1 |             1 |            3 |           1 |
| Status `Selesai`                   |     0 |     0 |         0 |           0 |             0 |            0 |           0 |

1. Uji setiap filter pada tabel satu per satu.
2. Cocokkan baris Ayu: Hadir `2`, Terlambat `1`, Jurnal `1`, Nilai akhir `87`.
3. Cocokkan baris Bima: Hadir `2`, Terlambat `0`, Jurnal `1`, Nilai akhir `-`.
4. Cocokkan baris Citra: Hadir `1`, Terlambat `0`, Jurnal `1`, Nilai akhir `-`.
5. Pilih Tahun `2026/2027` + Kelas `XI DKV`.
6. **Ekspektasi**: pesan **"Tidak ada data pada filter ini."**, semua kartu ringkasan bernilai
   **0**, tidak ada error konsol, dan tombol **Reset** memulihkan 3 baris.

#### S11 - Batas akses laporan dan ekspor

1. Login `uji.guru`, buka `/reports` tanpa filter: **3 baris** (Ayu, Bima, Citra). Pilih Guru
   `Guru Uji Rina`: tetap **3 baris**. Pilih Guru `Pembimbing Uji Andi` lewat URL
   (`?teacher_id={id_user_andi}`): **0 baris**.
2. Login `uji.pembimbing`, buka `/reports`: **2 baris** (Ayu, Citra). Pilih Pembimbing
   `Pembimbing Uji Bayu`: **0 baris**.
3. Login `uji.pembimbing2`: **1 baris** (Bima). Pilih Pembimbing `Pembimbing Uji Andi`: **0 baris**.
4. Buka `/exports` sebagai tiga akun di atas, unduh tanpa filter, lalu cocokkan baris
   **Total baris** pada sheet `Absensi`: **8** (guru), **6** (pembimbing), **2** (pembimbing2).
5. Login `uji.ayu`: buka `/reports` dan `/exports` → **HTTP 403** untuk keduanya.
6. Tanpa sesi (incognito): buka `/reports` dan `/exports` → dialihkan ke `/login`.

#### S12 - Arsip tahun ajaran (`/academic-years`)

1. Login `uji.admin`, buka `/academic-years`.
2. **Ekspektasi**: tombol **Arsipkan** pada `2026/2027` nonaktif dengan alasan tahun aktif;
   tombol pada `2025/2026` aktif.
3. Arsipkan `2025/2026`.
4. **Ekspektasi**: status `2025/2026` menjadi **Arsip**, tombol **Ubah** nonaktif, dan
   `academic_year_audits` bertambah tepat **1** baris `archive` dengan pengguna `Admin Uji`.
5. Buka `/reports` tanpa filter.
6. **Ekspektasi**: tetap **3 baris**; baris Citra menampilkan penanda **Arsip** dan angkanya
   tidak berubah (Hadir `1`, Jurnal `1`).
7. Uji blokir tulis pada tahun arsip:
   a. Login `uji.citra`, buka `/journals`, kirim jurnal tanggal `2025-08-01` →
   **422** pesan **"Tahun ajaran sudah diarsipkan. Data absensi, jurnal, dan penilaian
   bersifat read-only."**.
   b. Login `uji.guru`, buka `/journals/review`, validasi jurnal Citra `2025-07-04`
   (status **Menunggu**) → **422** pesan yang sama.
   c. Login `uji.admin`, buka `/assessments`, simpan Lapangan Citra `70` sebagai Draft →
   **422** pesan yang sama.
   d. Di `/placements`, ubah target jurnal Citra menjadi `5` → **422** pesan yang sama.
8. **Ekspektasi data**: tidak ada absensi, jurnal, izin, atau nilai baru; nilai Citra tetap
   kosong. Dua komponen draft Citra sudah dibuat saat S7, jadi membuka `/assessments` tidak
   menambah komponen baru dan tidak ada skor tersimpan.
9. Klik **Buka Arsip** pada `2025/2026`.
10. **Ekspektasi**: status kembali **Nonaktif**, tombol **Ubah** aktif, dan total audit menjadi
    **2** baris (`archive`, `reopen`).
11. Ulangi langkah 7c: simpan Lapangan Citra `70` Draft → **berhasil** ("Nilai komponen
    disimpan sebagai draft.") dan bertambah 1 audit penilaian.
12. **Ekspektasi integritas** dibanding baseline: akun uji `7`, peserta uji `3`, penempatan uji
    `3`, absensi `8`, jurnal `7`, izin `2`, target jurnal `2`, komponen penilaian `6`
    (4 dari seeder + 2 komponen Citra sejak S7), audit arsip `2`, audit penilaian `1`.
    Tidak ada baris terhapus.

#### S13 - File privat dan lampiran

Jalankan setelah S12. Pengajuan baru selalu memakai tanggal hari ini karena form hanya
menerima tanggal hari ini sampai 7 hari ke belakang; data tanggal tetap ada di fixture.

1. Login `uji.ayu`, buka `/attendance`, ajukan **Sakit** untuk hari ini dengan alasan
   `Demam untuk uji file` dan lampiran PDF/JPG kecil bernama `bukti-uji.pdf`.
2. **Ekspektasi**: pengajuan berhasil dan muncul di daftar dengan tautan lampiran.
3. Catat URL lampiran (`/leaves/{id}/attachment`). Buka di jendela incognito tanpa login →
   dialihkan ke `/login` (bukan file).
4. Login `uji.bima`, buka URL yang sama → **403** pesan
   **"Tidak memiliki akses ke lampiran ini."**.
5. Login `uji.guru` dan `uji.pembimbing` → file terbuka (**200**).
6. Login `uji.ayu` → file terbuka (**200**).
7. Login `uji.ayu`, buka `/journals`, kirim jurnal hari ini berjudul `Uji foto privat` dengan
   1 foto JPG. Catat URL `/journals/{id}/photos/0`.
8. **Ekspektasi akses foto**: tanpa login → dialihkan ke `/login`; `uji.bima` → **403**
   **"Tidak memiliki akses ke foto ini."**; `uji.guru` dan `uji.ayu` → **200**.
9. Buka `https://domain-staging/storage/` dan coba tebak path file jurnal/izin.
10. **Ekspektasi**: **404**; file privat tidak dapat diakses lewat symlink publik.

#### S14 - Tampilan 360 px dan desktop

1. Buka `/settings/admin`, `/exports`, `/assessments`, `/reports`,
   `/placements`, `/journals`, dan `/academic-years` (serta panel dropdown ikon bell) pada lebar **360 px** dan desktop.
2. **Ekspektasi 360 px**: filter bertumpuk vertikal, tabel dapat digeser horizontal tanpa
   memotong halaman, tombol aksi tetap dapat dijangkau, dialog tidak melebar keluar layar, dan
   tidak ada scroll horizontal pada halaman.
3. Di `/reports` 360 px: kartu ringkasan bertumpuk 1 kolom dan tabel tetap dapat digeser.
4. Di `/exports` 360 px: semua select dan tombol **Unduh Excel** tampil penuh.
5. Tab melalui filter, tombol aksi, dan dialog.
6. **Ekspektasi keyboard**: fokus terlihat, label form terbaca screen reader, status tidak hanya
   dibedakan warna (ada teks status), dan dialog tertutup dengan **Escape**.
7. Selama pengujian, konsol browser bersih dari error JavaScript dan tidak ada respons 500.

#### S15 - Fase 2B: dokumen otomatis (diimplementasikan dari template usulan)

Surat, keterangan selesai, dan sertifikat PDF diimplementasikan 6 Desember 2026 dari template
usulan `template-dokumen-pkl.docx` (kontrak:
`docs/superpowers/specs/2026-12-05-document-template-contract.md`). Skenario minimal yang wajib
dijalankan di staging:

1. Generate dokumen hanya untuk penempatan berstatus memenuhi syarat; percobaan ganda tidak
   membuat penomoran duplikat.
2. Nomor surat berurutan per jenis per tahun terbit, isi PDF sama dengan template usulan (field,
   blok tanda tangan, dan format tanggal Indonesia).
3. Terbit ulang membuat nomor dan versi baru; versi lama tetap tersimpan dan dapat diunduh.
4. Akses: peserta tidak memiliki akses halaman dokumen, staf sesuai scope penempatan yang
   terlihat, tanpa login ditolak, dan file disimpan privat (bukan URL publik).
5. Riwayat pembuatan/terbit ulang dan unduhan tercatat sebagai audit dan tampil pada halaman
   Dokumen PKL.
6. Unduh dan cetak PDF pada 360 px serta desktop; pastikan file terbuka benar dan tidak ada
   konten terpotong.

## 7. Ceklis Hasil Pengujian Live Fase 1.5 / 2A

Pengujian interaktif Chromium desktop, 5 Desember 2026, MySQL `e_pkl` tanpa reset; retest 6 Desember 2026 memakai data asli yang sama, input reversibel, tanpa `migrate:fresh`:

| No  | Area                                 |         Hasil          | Catatan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| :-: | :----------------------------------- | :--------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|  1  | Laporan dan filter                   |       [x] LULUS        | `harry` membuka `/reports`; 2 baris penempatan tampil. Filter tahun `2026/2027` dan kombinasi tahun+kelas `X AKL` menghasilkan nol baris dengan pesan "Tidak ada data pada filter ini."; Reset memulihkan daftar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
|  2  | Arsip tahun ajaran                   |       [x] LULUS        | Tahun `2027/2028` diarsipkan lalu dibuka kembali; status berubah **Arsip** lalu **Nonaktif**, tombol Ubah nonaktif saat arsip, dan tombol Arsipkan tahun aktif nonaktif. Dua baris audit (`archive`, `reopen`) tercatat.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
|  3  | Halaman admin lain                   |       [x] LULUS        | `/assessments`, `/exports`, `/settings/admin`, dan `/notifications` membuka 200 tanpa error JavaScript. Notifikasi kosong menampilkan empty state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|  4  | Integritas data                      |       [x] LULUS        | Setelah arsip/buka arsip: 6 user, 3 peserta, 2 penempatan, 2 absensi, 1 jurnal (tidak berubah).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
|  5  | Backup dan restore                   |       [x] LULUS        | Backup pra-migrasi diimpor ke database scratch `e_pkl_restore_check`: 27 tabel, 6 user, 3 peserta, 2 penempatan. Database scratch dihapus; `e_pkl` tidak disentuh. Backup berasal dari sebelum migrasi 000009-000011 sehingga restore harus dilanjutkan `php artisan migrate --force`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
|  6  | 360 px dan role non-admin            |       [ ] BELUM        | Browser in-app tidak dapat mengemulasi viewport 360 px dan password akun demo non-admin tidak diketahui; akses guru/pembimbing/peserta serta larangan tulis tahun arsip sudah diuji otomatis di `ReportArchiveTest`. Ulangi skenario S11-S14 di staging sebelum rilis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
|  7  | Skenario rinci S1-S15                |       [ ] BELUM        | Uji live 5–6 Desember baru berupa smoke test halaman dan retest reversibel pada data asli, bukan eksekusi S1–S15. Jalankan S1–S15 di staging memakai fixture `ManualTestSeeder` dan langkah 6.3; setiap langkah sudah mencantumkan input dan hasil persis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
|  8  | Retest live admin 6 Desember 2026    |       [x] LULUS        | Halaman dashboard/`/reports`, `/settings/admin`, `/exports`, `/assessments`, `/notifications`, dan `/academic-years` terbuka tanpa error konsol. Toleransi terlambat `15 → 16` tersimpan dan terbaca setelah reload, lalu dikembalikan ke `15` dan tersimpan lagi. Ekspor filter tahun `2026/2027` + status `Hadir` menghasilkan `rekap-pkl-20261206-003108.xlsx` (8.410 byte): sheet Absensi `Total baris = 1` (18 kolom), sheet Jurnal `Total baris = 1` (12 kolom). Ketikan `85` pada Nilai Lapangan hanya lokal (tidak disimpan): setelah pindah halaman dan kembali field kosong, status tetap Draft dan skor asli tidak berubah. Tahun uji `2029/2030` dibuat lewat UI dan menjadi Aktif (satu tahun aktif); pengembalian flag aktif sebelum perbaikan bug tanggal dilakukan via tinker sebagai cleanup, lalu tahun uji dihapus lewat UI hold-to-confirm. Integritas akhir cocok kondisi awal: 6 user, 3 peserta, 2 penempatan, 2 absensi, 1 jurnal, 2 tahun ajaran, aktif `2026/2027`, toleransi `15`. |
|  9  | Bug tanggal dialog Ubah tahun ajaran | [x] LULUS (DIPERBAIKI) | Akar masalah: cast `date` menserialisasi tanggal sebagai datetime UTC (contoh `2026-06-29T17:00:00.000000Z` untuk `2026-06-30` WIB), sehingga `substring(0, 10)` di dialog mengambil tanggal mundur sehari dan server menolak perubahan tahun berpenghuni. Perbaikan: cast `start_date`/`end_date` pada `app/Models/AcademicYear.php` menjadi `date:Y-m-d`. Regression test: `test_academic_year_dates_serialize_as_date_only` (merah sebelum fix dengan string bug persis) dan `test_referenced_academic_year_can_be_activated_without_changing_dates` di `tests/Feature/AcademicYearManagementTest.php`. Verifikasi live pasca-fix pada data asli: dialog Ubah `2026/2027` menampilkan `2026-06-30`/`2027-06-29`; Simpan dengan switch nonaktif diterima (status Nonaktif), Simpan dengan switch aktif diterima (status Aktif kembali), periode tetap `30 Jun 2026 — 29 Jun 2027`, tanpa error konsol.                                                                                                      |

Tabel 1–5 dan 8–9 adalah uji live yang sudah dijalankan; baris 6–7 adalah sisa verifikasi manual.

Hasil penelusuran selisih hitung (6 Desember 2026): **bukan selisih data, melainkan dua definisi berbeda dengan label yang ambigu.** `/academic-years` menghitung `withCount('students')` — semua baris peserta pada tahun itu (2026/2027 = 3: Budi Santoso, Siti Rahma, Andi Valid), dipakai juga sebagai pengunci hapus/ubah. Dashboard (scope `all`/`assigned` di `DashboardController`) menghitung **penempatan berstatus aktif** sebagai penyebut ringkasan kehadiran hari ini (`hadir`/`terlambat`/`izin`/`sakit`/`present` semuanya dihitung dari himpunan penempatan aktif yang sama; perilaku ini dikunci `DashboardTest`: total 6 pada scope assigned dan 2 pada scope all, keduanya jumlah penempatan aktif). Pada data asli hanya 1 penempatan aktif (Budi Santoso; penempatan Budi berstatus Ditarik tidak dihitung, Siti dan Andi belum punya penempatan), sehingga dashboard menampilkan `1`. Karena BR-01 membatasi satu penempatan aktif per peserta per tahun ajaran, angka dashboard setara jumlah peserta aktif berpenempatan pada cakupan yang sama — tetapi labelnya di frontend (`resources/js/pages/dashboard.tsx`) tertulis "Total siswa", yang terbaca sebagai total peserta terdaftar. Perbaikan diterapkan 6 Desember 2026: label dashboard diganti dari "Total siswa" menjadi "Penempatan aktif" (satu baris frontend di `resources/js/pages/dashboard.tsx`, tanpa mengubah angka); mengubah definisi hitung ke total peserta akan merusak koherensi penyebut kartu kehadiran hari ini.

Risiko tersisa dari baris 9: model lain (`Placement`, `Leave`, `Journal`, `Attendance`, `AttendanceCorrection`) masih memakai cast `date` dengan pola serialisasi yang sama. Contoh yang sudah terlihat: `Placement.start_date` terserialisasi datetime dan dipakai langsung sebagai nilai date-input di halaman placements. Belum diaudit/dibuktikan memicu bug sekelas — masuk agenda audit sebelum staging.

Verifikasi otomatis 6 Desember 2026 (pasca-perbaikan cast tanggal): 240 test / 1.822 assertion lulus,
`vendor/bin/pint --test` lulus, PHPStan level 7 pada file tersentuh 0 error, `tsc --noEmit` exit 0,
dan `git diff --check` bersih. `npm run build` sengaja tidak diulang pada perbaikan ini karena tidak
ada sumber frontend berubah dan `public/build` sudah berisi perubahan tertunda; build terakhir untuk
Fase 1.5/2A lulus pada 5 Desember 2026 (237 test / 1.788 assertion pada saat itu).

### 7.1 Prosedur backup/restore dan cPanel

Backup (jalankan dari mesin dengan akses database):

```bash
mysqldump --single-transaction --routines --triggers -u USER -p e_pkl > e_pkl-YYYYMMDD.sql
```

Verifikasi restore **ke database scratch**, bukan produksi:

```bash
mysql -u USER -p -e "CREATE DATABASE e_pkl_restore_check"
mysql -u USER -p e_pkl_restore_check < e_pkl-YYYYMMDD.sql
php artisan migrate:status   # arahkan DB_DATABASE ke scratch bila perlu
# Setelah yakin: DROP DATABASE e_pkl_restore_check;
```

Langkah cPanel (belum dieksekusi karena tidak ada akses hosting):

1. Upload aplikasi; document root domain diarahkan ke folder `public`, bukan root proyek.
2. `composer install --no-dev --optimize-autoloader` lalu `php artisan migrate --force`.
   Jangan pernah `migrate:fresh` pada database berisi data.
3. `npm ci && npm run build`, atau unggah folder `public/build` hasil build lokal.
4. `php artisan storage:link`; pastikan `storage/app/private` tidak dapat diakses langsung.
5. `php artisan config:cache && php artisan route:cache && php artisan view:cache`.
6. Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://domain-sekolah`, dan cookie
   sesi `secure`; aktifkan HTTPS.
7. Tambah cron `* * * * * cd /path/ke/aplikasi && php artisan schedule:run >> /dev/null 2>&1`.
   Pengingat harian hanya aktif bila `daily_reminder_enabled` diubah menjadi `true` pada
   `config/pkl.php`.
8. Worker queue tidak wajib untuk notifikasi saat ini karena pengiriman sinkron. Jalankan
   worker hanya bila fitur antrean lain ditambahkan.
9. Uji login, unduh lampiran privat, ekspor, laporan, dan arsip setelah deploy; simpan backup
   database dan `.env` sebelum migrasi produksi.
