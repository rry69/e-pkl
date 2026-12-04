# Panduan Pengujian Manual — Fase 1 (Autentikasi, Master, dan Penempatan)

> Status: **SELESAI & TERVERIFIKASI** (4 Desember 2026)  
> Test otomatis terakhir: 129 test lulus (694 assertions). Pint, TypeScript, build, dan diff check lulus. PHPStan belum lulus: 31 temuan tipe masih tercatat. Browser verification Fase 1.3a dan 1.3b belum dijalankan.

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
   - Kartu statistik menampilkan ringkasan seluruh sekolah (*scope*: `view_all`).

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
   - Tombol akan terisi warna merah secara dinamis dan berubah status menjadi *Dihapus*.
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
   - Muncul banner peringatan: *"Akun Anda menggunakan password sementara..."*.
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
3. Cari baris `guru_budi`, klik tombol **Reset Password** (ikon putar balik).
4. Konfirmasi dialog reset.
5. **Ekspektasi**:
   - Muncul banner hijau Kokonut UI dengan password baru hasil reset dan tombol salin.
   - Status akun `guru_budi` kembali menjadi **Wajib ganti password**.

---

### Skenario F: Hapus Pengguna (Komponen Kokonut UI Hold Button)
1. Pada tabel `/users`, cari akun target (selain akun admin diri sendiri).
2. Tekan dan tahan (press & hold) tombol **Hapus** (warna merah).
3. Tombol terisi progres animasi, label berubah menjadi *Tahan...* lalu *Dihapus*.
4. Akun pengguna terhapus dari sistem. Akun admin diri sendiri tidak menampilkan tombol hapus.

---

### Skenario G: Nonaktifkan Akun
1. Masih sebagai `admin`, klik **Edit** pada akun `guru_budi`.
2. Ubah Status Akun menjadi **Nonaktif**.
3. Klik **Simpan**.
4. Buka jendela *Incognito* / tab baru, coba login sebagai `guru_budi`.
5. **Ekspektasi**:
   - Login gagal dengan pesan bahwa akun telah dinonaktifkan.

---

### Skenario H: Pengaturan Profil & Keamanan Mandiri
1. Login sebagai `admin`, buka menu profil (**Pengaturan** -> **Profil** / `/settings/profile`).
2. Cek input field **Username**:
   - **Ekspektasi**: Field *disabled* / *read-only* (hanya admin yang dapat mengubah username lewat menu Pengguna).
3. Buka tab **Keamanan** (`/settings/security`):
   - **Ekspektasi**: Akun admin memiliki permission `security.two_factor`, sehingga fitur 2FA / Passkey tampil dan siap diaktifkan jika diinginkan.
   - Akun tanpa permission tersebut (misal peserta) tidak akan melihat bagian 2FA/Passkey.

---

## 3. Lembar Ceklis Hasil Pengujian Fase 1

Status pelaksanaan pengujian per 4 Desember 2026:

| No | Kode Skenario | Item Uji | Hasil Uji | Keterangan |
|:--:|:---|:---|:---:|:---|
| 1 | Skenario A | Login admin default via username, scope stat global, menu sidebar lengkap | [x] LULUS | Autentikasi username valid, redirect dashboard sukses |
| 2 | Skenario B | Proteksi role admin & hapus peran via Kokonut UI HoldButton | [x] LULUS | Role admin terkunci; role baru terhapus dengan animasi hold |
| 3 | Skenario C | Tambah pengguna baru & banner hijau Kokonut UI kredensial | [x] LULUS | Banner emerald muncul, tombol salin kredensial berfungsi |
| 4 | Skenario D | Login pertama kali dengan password acak & wajib ganti password | [x] LULUS | Otomatis dialihkan ke `/settings/security` hingga password diubah |
| 5 | Skenario E | Reset password pengguna oleh admin dengan banner emerald | [x] LULUS | Password di-reset, status kembali wajib ganti, banner hijau tampil |
| 6 | Skenario F | Hapus pengguna dengan Kokonut UI HoldButton & proteksi diri | [x] LULUS | Akun target terhapus; tombol hapus akun sendiri disembunyikan/ditolak |
| 7 | Skenario G | Nonaktifkan akun pengguna | [x] LULUS | Akun nonaktif gagal login dengan pesan penolakan |
| 8 | Skenario H | Profil username readonly & proteksi permission 2FA | [x] LULUS | Username terkunci; 2FA hanya aktif untuk pemegang hak akses |
| 9 | Skenario I | Tahun ajaran aktif otomatis/manual & proteksi hapus data berelasi | [x] LULUS | Setting otomatisasi berfungsi; tahun ajaran terhubung siswa terkunci |
| 10 | Skenario J | Master kelas & jurusan terpisah + indikator status Kokonut UI | [x] LULUS | StatusBadge & SmoothSwitch responsif; kelas/jurusan terkait terkunci |
| 11 | Skenario K | Pendaftaran peserta manual & pembuatan akun login otomatis berbasis NISN | [x] LULUS | Akun peserta role `peserta` terbuat dengan password banner emerald |
| 12 | Skenario L | Import peserta via Excel, download template, & laporan baris gagal | [x] LULUS | Baris valid tersimpan, baris invalid dilaporkan detail per nomor baris |
| 13 | Skenario M | Pembatasan hak akses guru (hanya lihat) vs admin (kelola) | [x] LULUS | Guru melihat data tanpa tombol tambah/edit/hapus/import |
| 14 | Skenario N | Master tempat magang: CRUD, validasi koordinat/radius/kuota, akses guru & peserta | [ ] BELUM | Perlu verifikasi browser; otomatis lulus `PlaceManagementTest` |

---

## 4. Skenario Pengujian Fase 1.2 (Data Master & Peserta)

### Skenario I: Tahun Ajaran & Otomatisasi Periode Aktif (`/academic-years`)
1. Buka menu **Tahun Ajaran** (`/academic-years`).
2. Tambah tahun ajaran baru, misal `2026/2027` dengan tanggal mulai dan tanggal selesai.
3. Centang toggle otomatisasi *"Otomatis nonaktifkan periode lain saat ada periode yang diaktifkan"*.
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
   - Kelas dan jurusan yang memiliki relasi dengan peserta menampilkan indikator *Terkunci* dan tidak dapat dihapus.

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

**Kesimpulan:** Fase 1.1, Fase 1.2, Fase 1.3a, dan implementasi Fase 1.3b lulus verifikasi otomatis. Skenario N dan O masih perlu dijalankan manual di browser. PHPStan masih memiliki 31 temuan tipe; jangan klaim static analysis bersih sebelum temuan tersebut diperbaiki.
