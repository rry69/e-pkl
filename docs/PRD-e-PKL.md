# PRD — e-PKL

**Sistem Manajemen Praktik Kerja Lapangan (PKL) Sekolah Menengah Kejuruan**

| Item           | Keterangan                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nama produk    | e-PKL                                                                                                                                                                                                              |
| Versi dokumen  | 1.1                                                                                                                                                                                                                |
| Tanggal        | 3 Desember 2026                                                                                                                                                                                                    |
| Status         | Disetujui; Fase 1.1, Fase 1.2, Fase 1.3a, Fase 1.3b, Fase 1.4, Fase 1.5/2A (penilaian, laporan, arsip), dan Fase 2B (dokumen PDF dari template usulan) selesai. Placeholder identitas sekolah menunggu aset resmi. |
| Pemilik produk | Sekolah (satu institusi)                                                                                                                                                                                           |
| Platform       | Web responsif (mobile-first)                                                                                                                                                                                       |

---

## 1. Ringkasan

e-PKL adalah aplikasi web untuk mengelola PKL siswa SMK: mulai dari data peserta, penempatan di tempat magang, absensi harian berbasis lokasi, jurnal kegiatan, hingga rekap dan penilaian.

Fokus utama versi pertama adalah **membuat kehadiran dan jurnal harian terpantau secara real-time** oleh guru pembimbing dan koordinator PKL, sehingga masalah tidak baru diketahui di akhir periode.

Pengembangan dilakukan **bertahap dua fase** agar masalah utama selesai lebih cepat.

---

## 2. Latar belakang & masalah

Saat ini kehadiran dan aktivitas harian siswa PKL sulit dipantau. Guru pembimbing baru mengetahui siswa tidak masuk atau tidak mengisi jurnal setelah periode berakhir. Dampaknya:

- Guru tidak bisa mengambil tindakan cepat ketika siswa bermasalah di lapangan.
- Rekap kehadiran dan jurnal dikerjakan manual (Excel/WhatsApp), rawan salah dan memakan waktu.
- Penilaian tidak punya data pendukung yang konsisten.
- Koordinasi dengan tempat magang bergantung pada chat dan kertas.

**Peluang:** satu sistem terpusat yang mencatat kehadiran dan jurnal setiap hari, dengan validasi guru dan rekap otomatis.

---

## 3. Tujuan & metrik keberhasilan

### Tujuan

1. Guru dapat melihat status harian setiap siswa (hadir, jurnal, izin, alpha) dalam satu dashboard.
2. Siswa mencatat kehadiran dan jurnal dengan cepat dari HP.
3. Rekap absensi dan jurnal dihasilkan otomatis, tanpa rekap manual.
4. Data penempatan, pembimbing, dan penilaian tersimpan rapi per tahun ajaran.

### Metrik keberhasilan (diukur setelah 1 periode penggunaan)

| Metrik                                 | Target                               |
| -------------------------------------- | ------------------------------------ |
| Siswa check-in pada hari kerja         | ≥ 90%                                |
| Jurnal tervalidasi dalam 2×24 jam      | ≥ 80%                                |
| Waktu membuat rekap akhir periode      | < 10 menit (sebelumnya berhari-hari) |
| Kehilangan data absensi/jurnal         | 0                                    |
| Guru merasa status siswa mudah dilihat | ≥ 80% responden setuju               |

### Non-tujuan (fase 1)

- Bukan platform multi-sekolah atau produk SaaS.
- Bukan aplikasi mobile native (cukup web responsif).
- Bukan sistem akademik penuh (nilai rapor, SPP, dan sebagainya).
- Bukan pelacakan lokasi berkelanjutan; lokasi hanya diambil saat check-in/check-out.

### Anti-tujuan

- Sistem yang menambah beban administrasi guru melebihi proses manual.
- Fitur yang menghasilkan data tidak terpakai (form panjang tanpa tindak lanjut).
- Rekap yang masih harus dihitung ulang di Excel.

---

## 4. Pengguna & peran

| Peran                   | Deskripsi                                        | Kebutuhan utama                                                             |
| ----------------------- | ------------------------------------------------ | --------------------------------------------------------------------------- |
| Admin / Koordinator PKL | Mengelola seluruh data dan pengaturan            | Kelola peserta, tempat, pembimbing, tahun ajaran, persetujuan, rekap        |
| Guru Pembimbing         | Membimbing dan memvalidasi siswa yang ditugaskan | Pantau status harian, validasi jurnal, setujui izin/koreksi, beri nilai     |
| Pembimbing Lapangan     | Membimbing siswa di tempat magang                | Lihat siswa binaan, baca/komentari jurnal, beri nilai lapangan              |
| Peserta (Siswa)         | Siswa PKL                                        | Ajukan tempat, check-in/out, isi jurnal, ajukan izin/koreksi, lihat progres |

Semua peran memiliki akun dan login. Detail hak akses ada di Lampiran A.

---

## 5. Lingkup

### Fase 1 — Monitoring inti

- [x] **Autentikasi & manajemen peran** (SELESAI: login username, RBAC dinamis, Kokonut UI hold-to-delete user & role, banner emerald kredensial, proteksi self-delete & admin)
- [x] Tahun ajaran dan data master (peserta, tempat magang, pembimbing)
- [x] Penempatan siswa (pengajuan → persetujuan)
- [ ] Absensi harian + validasi GPS + izin + koreksi
- [ ] Jurnal harian + validasi guru + target minimal
- [ ] Dashboard monitoring, notifikasi dalam aplikasi, ekspor rekap

### Fase 2 — Administrasi & penilaian

7. Penilaian dua komponen berbobot
8. Dokumen otomatis (surat, keterangan selesai, sertifikat PDF)
9. Laporan lanjutan dan arsip tahunan

### Di luar lingkup (untuk saat ini)

- Integrasi Dapodik
- Portal mandiri untuk perusahaan/mitra (kuota, pendaftaran)
- Notifikasi WhatsApp/email
- Aplikasi mobile native
- Tanda tangan digital

---

## 6. Alur utama

### 6.1 Alur harian siswa

```
Buka e-PKL di HP
   → Check-in (ambil lokasi GPS)
       ├─ Dalam radius  → tercatat hadir
       ├─ Luar radius   → ajukan koreksi + alasan
       └─ GPS gagal     → ajukan koreksi + alasan
   → Isi jurnal (kegiatan + foto opsional)
   → Check-out sebelum pulang
        ↓
Guru melihat dashboard: 🟢 hadir & jurnal  🟡 belum jurnal  🔴 alpha  ⚪ izin
Guru memvalidasi jurnal dan menyetujui koreksi/izin
```

### 6.2 Alur penempatan

```
Admin menyiapkan tempat magang + kuota
   → Siswa memilih tempat dari daftar dan mengajukan
   → Guru/Koordinator menyetujui atau menolak (+ catatan)
   → Penempatan aktif; siswa & pembimbing terhubung
```

### 6.3 Alur penilaian (fase 2)

```
Pembimbing lapangan mengisi nilai lapangan
Guru pembimbing mengisi nilai sekolah
   → Sistem menghitung nilai akhir sesuai bobot
   → Rekap nilai per siswa/kelas/jurusan
```

---

## 7. Kebutuhan fungsional

Prioritas: **P0** wajib fase 1, **P1** penting fase 1, **P2** fase 2.

### 7.1 Autentikasi & peran

| ID    | Kebutuhan                                               | Prioritas |
| ----- | ------------------------------------------------------- | --------- |
| FR-A1 | Login dengan username/email + password                  | P0        |
| FR-A2 | Empat peran dengan hak akses berbeda (Lampiran A)       | P0        |
| FR-A3 | Ganti password; admin dapat mereset password pengguna   | P0        |
| FR-A4 | Akun peserta dibuat otomatis dari import/tambah manual  | P0        |
| FR-A5 | Sesi login aman, logout, dan pembatasan percobaan login | P0        |

### 7.2 Tahun ajaran & data master

| ID    | Kebutuhan                                                                                                           | Prioritas |
| ----- | ------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-B1 | CRUD tahun ajaran/periode; satu periode aktif                                                                       | P0        |
| FR-B2 | Import peserta dari Excel (template); validasi format dan **duplikat NISN**; laporan baris gagal                    | P0        |
| FR-B3 | CRUD peserta manual (NISN, nama, jenis kelamin, kelas, jurusan, kontak)                                             | P0        |
| FR-B4 | CRUD tempat magang (nama, alamat, koordinat, radius, kuota, kontak)                                                 | P0        |
| FR-B5 | CRUD pembimbing lapangan dan hubungkan ke tempat magang                                                             | P0        |
| FR-B6 | CRUD guru pembimbing                                                                                                | P0        |
| FR-B7 | Hubungkan guru pembimbing dan pembimbing lapangan ke peserta                                                        | P0        |
| FR-B8 | Peta pemilih koordinat tempat magang (Leaflet + OpenStreetMap, pencarian lokasi Nominatim, deteksi lokasi pengguna) | P1        |

### 7.3 Penempatan

| ID    | Kebutuhan                                                               | Prioritas |
| ----- | ----------------------------------------------------------------------- | --------- |
| FR-C1 | Siswa melihat daftar tempat magang yang tersedia dan mengajukan pilihan | P0        |
| FR-C2 | Guru/Koordinator menyetujui atau menolak pengajuan + catatan            | P0        |
| FR-C3 | Status penempatan: diajukan, aktif, ditolak, ditarik, selesai           | P0        |
| FR-C4 | Satu siswa hanya boleh punya satu penempatan aktif per tahun ajaran     | P0        |
| FR-C5 | Kuota tempat magang dicek saat persetujuan                              | P0        |
| FR-C6 | Riwayat pengajuan dan keputusan tersimpan (audit)                       | P1        |

### 7.4 Absensi, izin, dan koreksi

| ID     | Kebutuhan                                                                        | Prioritas |
| ------ | -------------------------------------------------------------------------------- | --------- |
| FR-D1  | Check-in dan check-out dari HP dengan geolocation browser                        | P0        |
| FR-D2  | Hitung jarak ke koordinat tempat magang; bandingkan dengan radius                | P0        |
| FR-D3  | Status absensi: hadir, terlambat, izin, sakit, alpha, luar radius, perlu koreksi | P0        |
| FR-D4  | Satu check-in per hari kerja; cegah duplikasi                                    | P0        |
| FR-D5  | Siswa mengajukan koreksi absensi (tanggal, alasan, lampiran opsional)            | P0        |
| FR-D6  | Guru menyetujui/menolak koreksi + catatan                                        | P0        |
| FR-D7  | Siswa mengajukan izin/sakit (rentang tanggal, alasan, lampiran)                  | P0        |
| FR-D8  | Guru menyetujui/menolak izin; hari izin disetujui dihitung hadir pada rekap      | P0        |
| FR-D9  | Guru melihat rekap kehadiran harian dan per siswa                                | P0        |
| FR-D10 | Pengaturan hari kerja, jam masuk/pulang, radius default                          | P1        |
| FR-D11 | Guru/admin dapat menambah absensi manual dengan jejak audit                      | P1        |

### 7.5 Jurnal / logbook

| ID    | Kebutuhan                                                                               | Prioritas |
| ----- | --------------------------------------------------------------------------------------- | --------- |
| FR-E1 | Siswa membuat entri jurnal: tanggal, judul kegiatan, deskripsi, foto (opsional, maks 3) | P0        |
| FR-E2 | Boleh lebih dari satu entri per hari                                                    | P0        |
| FR-E3 | Guru memvalidasi atau menolak entri + komentar                                          | P0        |
| FR-E4 | Entri yang ditolak dapat diperbaiki dan diajukan ulang                                  | P0        |
| FR-E5 | Progres jumlah entri terhadap target periode ditampilkan                                | P1        |
| FR-E6 | Admin mengatur target minimal entri per periode                                         | P1        |
| FR-E7 | Pembimbing lapangan dapat membaca dan berkomentar (tanpa validasi)                      | P1        |
| FR-E8 | Filter jurnal per siswa, tanggal, status                                                | P1        |

### 7.6 Dashboard, notifikasi, dan laporan

| ID    | Kebutuhan                                                                                       | Prioritas |
| ----- | ----------------------------------------------------------------------------------------------- | --------- |
| FR-F1 | Dashboard guru: daftar siswa binaan + status hari ini                                           | P0        |
| FR-F2 | Dashboard admin: ringkasan kehadiran, jurnal, penempatan                                        | P0        |
| FR-F3 | Notifikasi dalam aplikasi: jurnal divalidasi/ditolak, koreksi/izin diputuskan, pengingat harian | P0        |
| FR-F4 | Ekspor rekap absensi dan jurnal ke Excel                                                        | P0        |
| FR-F5 | Filter rekap per kelas, jurusan, tempat magang, dan periode                                     | P1        |
| FR-F6 | Pencarian siswa dan tempat magang                                                               | P1        |

### 7.7 Penilaian (fase 2)

| ID    | Kebutuhan                                                                                | Prioritas |
| ----- | ---------------------------------------------------------------------------------------- | --------- |
| FR-G1 | Form nilai lapangan oleh pembimbing lapangan (beberapa aspek + bobot aspek)              | P2        |
| FR-G2 | Form nilai sekolah oleh guru pembimbing                                                  | P2        |
| FR-G3 | Nilai akhir = komponen lapangan + sekolah dengan bobot yang dapat diatur (default 60/40) | P2        |
| FR-G4 | Validasi total bobot = 100%                                                              | P2        |
| FR-G5 | Rekap nilai per siswa/kelas/jurusan; ekspor                                              | P2        |
| FR-G6 | Riwayat perubahan nilai (audit)                                                          | P2        |

### 7.8 Dokumen otomatis (fase 2)

| ID    | Kebutuhan                                    | Prioritas |
| ----- | -------------------------------------------- | --------- |
| FR-H1 | Surat pengantar PKL (PDF, kop sekolah)       | P2        |
| FR-H2 | Surat keterangan selesai PKL                 | P2        |
| FR-H3 | Sertifikat PKL (template dapat diubah admin) | P2        |
| FR-H4 | Nomor surat otomatis dan arsip dokumen       | P2        |

---

## 8. Aturan bisnis

| ID    | Aturan                                                                                                           |
| ----- | ---------------------------------------------------------------------------------------------------------------- |
| BR-01 | Satu peserta hanya memiliki satu penempatan aktif per tahun ajaran.                                              |
| BR-02 | Penempatan berstatus aktif setelah disetujui guru/koordinator dan kuota tempat mencukupi.                        |
| BR-03 | Check-in/out hanya dapat dilakukan pada hari kerja dan jam yang diatur admin.                                    |
| BR-04 | Jarak dihitung dengan formula Haversine antara koordinat check-in dan koordinat tempat magang.                   |
| BR-05 | Radius default 100 m dan dapat diubah per tempat magang.                                                         |
| BR-06 | Jika di luar radius, akurasi GPS > 100 m, atau GPS gagal, siswa dapat mengajukan koreksi; keputusan ada di guru. |
| BR-07 | Koreksi dan izin yang disetujui menyimpan siapa yang memutuskan dan kapan (audit).                               |
| BR-08 | Hari dengan izin/sakit disetujui dihitung hadir pada rekap, bukan alpha.                                         |
| BR-09 | Jurnal boleh lebih dari satu entri per hari; target minimal diatur admin per periode.                            |
| BR-10 | Target jurnal bersifat informatif pada fase 1 dan tidak otomatis memblokir nilai.                                |
| BR-11 | Nilai akhir fase 2 = (nilai lapangan × bobot lapangan) + (nilai sekolah × bobot sekolah); default 60/40.         |
| BR-12 | Semua waktu menggunakan zona Asia/Jakarta dan format tanggal dd/mm/yyyy.                                         |
| BR-13 | Data dikelompokkan per tahun ajaran; periode lama bersifat arsip (read-only).                                    |
| BR-14 | Data lokasi hanya diambil saat check-in/check-out, bukan pelacakan berkelanjutan.                                |

---

## 9. Kebutuhan non-fungsional & batasan teknis

### 9.1 Platform & UX

- Web responsif **mobile-first**, nyaman pada layar 360 px ke atas.
- Bahasa Indonesia; label jelas dan konsisten.
- Aksi harian siswa (check-in + jurnal) maksimal 3 layar.
- Status divisualkan dengan warna **dan** teks/ikon (tidak mengandalkan warna saja).
- Form memiliki label, pesan error yang jelas, dan dapat dioperasikan dengan keyboard.

### 9.2 Batasan hosting (shared hosting cPanel)

Hosting produksi adalah **shared hosting cPanel**, sehingga:

- Stack wajib berjalan di **PHP 8.4 dan MySQL 8 / MariaDB**.
- Tidak ada Node.js server, Docker, atau worker queue permanen.
- Tugas terjadwal memakai **cron cPanel**; notifikasi diproses langsung (sinkron) atau lewat cron.
- Penyimpanan file memakai disk lokal cPanel; ukuran upload dibatasi.
- **HTTPS wajib aktif** karena geolocation browser hanya berjalan di HTTPS.

**Stack final (disepakati 3 Desember 2026):**

| Lapisan  | Teknologi                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | Laravel 13, PHP 8.4 (Laravel 13 mendukung PHP 8.3–8.5; 8.6 tidak dipakai)                                                                 |
| UI       | Inertia 3 + React 19 + TypeScript                                                                                                         |
| Styling  | Tailwind CSS v4 + shadcn/ui + Kokonut UI (registry shadcn)                                                                                |
| Animasi  | Motion                                                                                                                                    |
| Build    | Vite (`vp build`); aset di-build di lokal dan `public/build` di-commit karena cPanel tidak menjalankan Node; dijalankan lewat `start.bat` |
| Peta     | Leaflet + OpenStreetMap (pemilih koordinat di form tempat magang; pencarian alamat via Nominatim, butuh internet)                         |
| Excel    | `maatwebsite/excel`                                                                                                                       |
| PDF      | `spatie/laravel-pdf` dengan driver DOMPDF (Browsershot tidak bisa di shared hosting)                                                      |
| Database | MySQL 8 / MariaDB                                                                                                                         |
| Lokal    | Laragon 8.8, PHP 8.4.28, MySQL 8.4, Node 26                                                                                               |

### 9.3 Performa

- Halaman utama tampil < 3 detik pada jaringan 3G.
- Mendukung ± 500 peserta per tahun ajaran.
- Mendukung ± 100 check-in bersamaan pada jam masuk tanpa error.

### 9.4 Keamanan

- Password di-hash; tidak ada password plaintext.
- RBAC di server untuk setiap aksi, bukan hanya menyembunyikan menu.
- Perlindungan CSRF pada semua form.
- Rate limit percobaan login.
- Validasi upload: hanya jpg/png/pdf, maksimal 5 MB per file, nama file diacak.
- File upload tidak dapat diakses langsung tanpa otorisasi.
- Audit trail untuk persetujuan, koreksi, dan perubahan nilai.

### 9.5 Privasi data

- Koordinat check-in dan foto jurnal hanya dapat diakses guru, admin, dan pembimbing terkait.
- Tidak ada pelacakan lokasi di luar waktu check-in/check-out.
- Data disimpan selama periode berjalan dan diarsipkan sesuai tahun ajaran.
- Sistem mengikuti prinsip UU PDP: minimal, terbatas, dan dapat dihapus saat tidak diperlukan.

### 9.6 Keandalan & pemeliharaan

- Backup database harian melalui cPanel; backup file upload berkala.
- Log error tersimpan dan dapat diperiksa admin.
- Migrasi database berversi agar pembaruan aman.

### 9.7 Kompatibilitas

- Chrome Android (versi 2 tahun terakhir), Safari iOS 15+, Chrome/Edge/Firefox desktop.
- Geofence memerlukan izin lokasi; tersedia panduan singkat saat pertama kali.

---

## 10. Model data ringkas

| Entitas                  | Atribut inti                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `users`                  | id, nama, username/email, password, peran, aktif                                                                             |
| `academic_years`         | id, nama, tanggal_mulai, tanggal_selesai, aktif                                                                              |
| `students`               | id, user_id, nisn, nis, nama, jenis_kelamin, kelas, jurusan, kontak                                                          |
| `places`                 | id, nama, alamat, latitude, longitude, radius_m, kuota, kontak                                                               |
| `placements`             | id, student_id, place_id, academic_year_id, guru_id, pembimbing_lapangan_id, status, diajukan_pada, diputuskan_oleh, catatan |
| `attendances`            | id, placement_id, tanggal, check_in_at, check_in_lat, check_in_lng, check_in_distance, check_in_status, check_out_at, sumber |
| `attendance_corrections` | id, attendance_id, alasan, lampiran, status, diputuskan_oleh, catatan                                                        |
| `leaves`                 | id, placement_id, jenis, mulai, selesai, alasan, lampiran, status, diputuskan_oleh                                           |
| `journals`               | id, placement_id, tanggal, judul, deskripsi, foto, status, divalidasi_oleh, catatan                                          |
| `journal_targets`        | id, academic_year_id, target_jumlah                                                                                          |
| `notifications`          | id, user_id, jenis, pesan, dibaca, created_at                                                                                |
| `settings`               | key, value (hari kerja, jam, radius default, bobot nilai)                                                                    |
| `assessments` (fase 2)   | id, placement_id, jenis (lapangan/sekolah), aspek, nilai, dinilai_oleh                                                       |
| `documents` (fase 2)     | id, jenis, nomor, peserta, file, created_at                                                                                  |

---

## 11. Asumsi & keputusan terbuka

### Asumsi

- Satu sekolah, satu koordinator PKL, data peserta diimpor dari Excel.
- Siswa memiliki HP Android dan koneksi internet saat check-in.
- Koordinat tempat magang diketahui dan diisi admin.
- Tahun ajaran mengikuti kalender sekolah.

### Keputusan terbuka (perlu konfirmasi sebelum pengembangan)

| ID    | Pertanyaan                                                                       | Usulan                                                                       |
| ----- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| OQ-01 | Login peserta memakai apa? Banyak siswa tidak punya email.                       | Username = NISN, password awal dibuat sistem, wajib ganti saat login pertama |
| OQ-02 | Apakah foto jurnal wajib?                                                        | Opsional, maksimal 3 foto; guru dapat meminta                                |
| OQ-03 | Jam masuk/pulang dan hari efektif per tempat?                                    | Default Senin–Jumat 07.00–15.00, dapat diubah admin                          |
| OQ-04 | Pembimbing lapangan melihat semua siswa di tempatnya atau hanya yang ditugaskan? | Hanya siswa yang ditugaskan                                                  |
| OQ-05 | Nama resmi sekolah dan daftar jurusan?                                           | Diisi saat implementasi                                                      |
| OQ-06 | Apakah target jurnal memengaruhi nilai di fase 2?                                | Tidak otomatis; ditampilkan sebagai data pendukung                           |
| OQ-07 | Apakah nilai lapangan perlu disetujui koordinator?                               | Tidak; langsung final setelah dikirim                                        |
| OQ-08 | Format resmi surat dan sertifikat?                                               | Mengikuti template sekolah, disiapkan fase 2                                 |

---

## 12. Roadmap

### Fase 1 — Monitoring inti

1. **Fondasi:** [x] autentikasi, peran dinamis, manajemen pengguna, Kokonut UI hold-to-delete & password banner (SELESAI).
2. **Data master:** [x] import peserta, [x] tempat magang, [x] pembimbing, [x] tahun ajaran.
3. **Penempatan:** [x] pengajuan siswa, pemilihan pembimbing, pengecekan kuota, dan persetujuan guru.
4. **Absensi:** check-in/out GPS, izin, koreksi.
5. **Jurnal:** entri, validasi guru, target.
6. **Monitoring:** dashboard, notifikasi dalam aplikasi, ekspor Excel.

### Fase 2 — Administrasi & penilaian

7. Penilaian dua komponen berbobot.
8. Dokumen otomatis (surat, keterangan, sertifikat).
9. Laporan lanjutan dan arsip tahunan.

---

## 13. Risiko

| Risiko                                           | Dampak                              | Mitigasi                                                               |
| ------------------------------------------------ | ----------------------------------- | ---------------------------------------------------------------------- |
| Pembimbing lapangan enggan memakai sistem        | Nilai lapangan tidak masuk          | Onboarding singkat, tampilan sederhana, pengingat dalam aplikasi       |
| GPS tidak akurat di dalam gedung                 | Check-in gagal                      | Radius dapat diatur, akurasi diabaikan dengan toleransi, jalur koreksi |
| Siswa lupa mengisi jurnal                        | Data tidak lengkap                  | Pengingat harian, progres target terlihat, rekap guru                  |
| Batasan shared hosting                           | Fitur terjadwal/notifikasi terbatas | Arsitektur sederhana, cron cPanel, notifikasi sinkron                  |
| Scope melebar ke fase 2 saat fase 1 belum stabil | Fase 1 terlambat                    | Kunci lingkup fase 1; perubahan lewat persetujuan                      |
| Kebocoran data pribadi/foto                      | Risiko hukum & reputasi             | RBAC, file terproteksi, akses terbatas, backup aman                    |

---

## 14. Definisi selesai (fase 1)

Fase 1 dinyatakan selesai jika:

1. Admin dapat mengimpor peserta dan membuat tahun ajaran tanpa error duplikat.
2. Siswa dapat mengajukan tempat dan guru dapat menyetujuinya.
3. Siswa dapat check-in/out dengan GPS; status luar radius dan GPS gagal dapat dikoreksi dan diputuskan guru.
4. Siswa dapat mengisi jurnal; guru dapat memvalidasi/menolak dengan catatan.
5. Guru melihat status harian seluruh siswa binaan dalam satu dashboard.
6. Admin/guru dapat mengekspor rekap absensi dan jurnal ke Excel.
7. Notifikasi dalam aplikasi berfungsi untuk validasi, keputusan, dan pengingat.
8. Data terpisah per tahun ajaran dan periode lama dapat diakses sebagai arsip.
9. Pengujian dasar keamanan (RBAC, CSRF, upload) dan performa (100 check-in bersamaan) lulus.
10. Backup harian berjalan dan prosedur pemulihan terdokumentasi.

---

## 15. Status implementasi

Per 4 Desember 2026:

| Item                                       | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scaffold aplikasi                          | Selesai — Laravel 13.45.0, PHP 8.4.28, Inertia 3, React 19, TypeScript, Tailwind CSS v4, shadcn/ui                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Database lokal                             | Selesai — MySQL 8.4, database `e_pkl`, migrasi bawaan berjalan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Aset frontend                              | Selesai — `npm run build` sukses, `public/build` di-commit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Skrip lokal                                | Selesai — `start.bat` (build + server), `start.bat serve` (tanpa build)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Test suite                                 | Lulus — 240 test, 1.822 assertion (6 Desember 2026, setelah perbaikan cast tanggal `AcademicYear` menjadi `date:Y-m-d` + 2 regression test), Pint clean; PHPStan level 7 pada file tersentuh lulus; `tsc --noEmit` exit 0; `npm run build` tidak diulang pada perbaikan backend tersebut (build Fase 1.5/2A terakhir lulus 5 Desember 2026)                                                                                                                                                                                                                                                                                   |
| Fase 1 (Autentikasi & RBAC)                | **Selesai & terverifikasi browser** — login username, akun staf, peran dinamis, katalog permission, Kokonut UI hold-to-delete user & role, banner emerald kredensial, `php artisan pkl:admin`                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Fase 1.2 (Data Master & Peserta)           | **Selesai & terverifikasi browser** — Tahun ajaran aktif otomatis/manual, master kelas & jurusan terpisah, CRUD peserta dengan akun login otomatis, import spreadsheet Excel (Maatwebsite) per baris atomik & pelaporan error, Kokonut UI StatusBadge & SmoothSwitch                                                                                                                                                                                                                                                                                                                                                          |
| Fase 1.3a (Master Tempat Magang)           | **Selesai & terverifikasi browser** — CRUD DUDI/tempat magang dengan alamat, kontak, kuota, koordinat, radius absensi (default 100 m), status aktif, dan peta pemilih koordinat Leaflet/OpenStreetMap dengan pencarian lokasi Nominatim serta deteksi lokasi pengguna lewat izin browser; permission `places.view`/`places.manage`                                                                                                                                                                                                                                                                                            |
| Fase 1.3b (Penempatan)                     | **Selesai & terverifikasi browser** — pengajuan peserta/staf, validasi periode/tempat/kuota, approval langsung menjadi aktif, reject, withdraw, selesai, pembimbing guru/lapangan, histori, koreksi admin, permission, dan halaman `/placements`/`/my-placement`                                                                                                                                                                                                                                                                                                                                                              |
| Verifikasi browser                         | Selesai 4 Desember 2026 di Chromium — akun admin `harry`, guru `gurutest`, peserta `0051234567`; konsol bersih tanpa error JavaScript atau HTTP 500. Retest live admin 6 Desember 2026 pada data asli `e_pkl` (input reversibel): settings tersimpan dan ter-restore, ekspor terfilter menghasilkan workbook yang cocok, input nilai tidak tersimpan tidak mengubah skor asli, dan dialog Ubah tahun ajaran terverifikasi pasca-perbaikan bug tanggal; integritas data akhir cocok kondisi awal. Eksekusi S1–S15 di staging, viewport 360 px, dan login live non-admin masih gap (lihat `docs/PANDUAN-PENGUJIAN.md` bagian 7) |
| Fase 1.4 (Absensi GPS & Jurnal Harian)     | **Selesai & Terverifikasi** — check-in/out GPS & radius, izin & koreksi absensi, jurnal harian dengan unggah foto & review/komentar pembimbing, serta dashboard monitoring harian dan rekap 30 hari; ditambah pengaturan operasional, notifikasi in-app, ekspor rekap `.xlsx`, dan target jurnal per penempatan                                                                                                                                                                                                                                                                                                               |
| Fase 1.5 / 2A (Penilaian, Laporan & Arsip) | **Selesai & terverifikasi otomatis** �?" penilaian dua komponen 60/40 dengan status draft/final, bobot tervalidasi 100%, audit riwayat, laporan lanjutan ber-scope, dan arsip tahun ajaran read-only ber-audit                                                                                                                                                                                                                                                                                                                                                                                                                |
| Settings profil dari menu pengguna         | **Implementasi selesai** — modal Stack Panel Kokonut UI, profil, keamanan, admin berbasis permission, konfirmasi password, dan scroll internal; build final dan verifikasi browser lulus                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Skema database                             | Selesai untuk akun, master peserta/tempat, dan penempatan (`users`, `roles`, `permissions`, `academic_years`, `classrooms`, `majors`, `students`, `places`, `placements`, `settings`); absensi, jurnal, penilaian, notifikasi, target jurnal, dan arsip sudah dimigrasikan                                                                                                                                                                                                                                                                                                                                                    |
| Dependensi UI & Animasi                    | Selesai — Kokonut UI (`HoldButton`, `GeneratedPasswordBanner`, `StatusBadge`, `SmoothSwitch`), `motion`, `lucide-react`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Dependensi Lanjutan                        | `maatwebsite/excel` dan `leaflet` selesai terpasang; `spatie/laravel-pdf` + DOMPDF terpasang untuk dokumen PDF Fase 2B                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Fase 2B (Dokumen PDF)                      | **Selesai & terverifikasi otomatis** — surat pengantar, surat keterangan selesai, dan sertifikat (landscape) dari template usulan `template-dokumen-pkl.docx`; nomor per jenis per tahun terbit, snapshot data + hash SHA-256, file privat, terbit ulang membuat versi dan nomor baru, audit penerbitan dan unduhan; `DocumentManagementTest` 8 test lulus. Identitas sekolah (kop, penanda tangan, NIP) diisi dari Pengaturan Admin; placeholder berlaku sampai sekolah menetapkan aset resmi.                                                                                                                               |

Dokumentasi setup dan deploy ada di `README.md`.

---

## Lampiran A — Matriks hak akses

| Aksi                             | Admin |   Guru    | Pembimbing Lapangan |   Peserta    |
| -------------------------------- | :---: | :-------: | :-----------------: | :----------: |
| Kelola tahun ajaran & pengaturan |  ✅   |     —     |          —          |      —       |
| Import/kelola peserta            |  ✅   |   Lihat   |    Lihat binaan     |      —       |
| Kelola tempat magang & kuota     |  ✅   |   Lihat   |   Lihat miliknya    | Lihat daftar |
| Kelola pembimbing                |  ✅   |     —     |          —          |      —       |
| Setujui penempatan               |  ✅   |    ✅     |          —          |      —       |
| Ajukan penempatan                |   —   |     —     |          —          |      ✅      |
| Check-in/out                     |   —   |     —     |          —          |      ✅      |
| Ajukan izin/koreksi              |   —   |     —     |          —          |      ✅      |
| Putuskan izin/koreksi            |  ✅   |    ✅     |          —          |      —       |
| Tulis jurnal                     |   —   |     —     |          —          |      ✅      |
| Validasi jurnal                  |   —   |    ✅     |      Komentar       |      —       |
| Lihat dashboard monitoring       |  ✅   | ✅ binaan |      ✅ binaan      |  ✅ sendiri  |
| Ekspor rekap                     |  ✅   | ✅ binaan |          —          |      —       |
| Input nilai lapangan (fase 2)    |   —   |     —     |         ✅          |      —       |
| Input nilai sekolah (fase 2)     |   —   |    ✅     |          —          |      —       |

---

## Lampiran B — Template import peserta (kolom wajib)

| Kolom         | Wajib | Contoh                           |
| ------------- | :---: | -------------------------------- |
| NISN          |  ✅   | 0012345678                       |
| NIS           |  ✅   | 12345                            |
| Nama Lengkap  |  ✅   | Budi Santoso                     |
| Jenis Kelamin |  ✅   | L / P                            |
| Kelas         |  ✅   | XII                              |
| Jurusan       |  ✅   | TKJ                              |
| No. HP        |   —   | 0812xxxxxxx                      |
| Username      |   —   | (otomatis dari NISN bila kosong) |
| Password awal |   —   | (dibuat sistem bila kosong)      |

Aturan import: NISN duplikat dalam file atau database ditolak; baris gagal dilaporkan tanpa membatalkan baris yang valid (kecuali admin memilih mode "semua atau tidak sama sekali").
