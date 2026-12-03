# Panduan Pengujian Manual — Fase 1 (Autentikasi & Manajemen Peran)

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

### Skenario G: Pengaturan Profil & Keamanan Mandiri
1. Login sebagai `admin`, buka menu profil (**Pengaturan** -> **Profil** / `/settings/profile`).
2. Cek input field **Username**:
   - **Ekspektasi**: Field *disabled* / *read-only* (hanya admin yang dapat mengubah username lewat menu Pengguna).
3. Buka tab **Keamanan** (`/settings/security`):
   - **Ekspektasi**: Akun admin memiliki permission `security.two_factor`, sehingga fitur 2FA / Passkey tampil dan siap diaktifkan jika diinginkan.
   - Akun tanpa permission tersebut (misal peserta) tidak akan melihat bagian 2FA/Passkey.
