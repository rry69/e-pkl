# Analisis Potensi Bug, Performa, dan Skalabilitas Dashboard

## 1. Ringkasan Eksekutif

- Dashboard bersifat **read-only**: tidak ada operasi tulis di `DashboardController`. Karena itu dashboard sendiri **tidak menimbulkan deadlock atau race condition yang mengubah data**; risiko konkurensinya berupa beban baca, *read skew*, dan konsumsi koneksi.
- Bottleneck utama bukan CPU PHP, melainkan **query agregat berulang pada setiap request tanpa cache**. `buildAnalytics()` saja menjalankan sekitar **19–23 query**, dan total query inti per dashboard sekitar **25–32 query** (estimasi statis dari kode), belum termasuk query global Inertia, session, dan cache database.
- Scope **`own` (peserta)** adalah yang paling sering diakses, tetapi justru ikut menghitung seluruh analytics berat untuk satu placement; sebagian hasilnya, yaitu `dudi_compliance`, dihitung lalu **dibuang** karena tidak dikirim ke payload `own`.
- Tidak ada temuan **Critical** yang terbukti pada volume data saat ini. Data lokal saat ini kecil: **17 placement, 270 attendance, 12 leave, 240 journal, 26 assessment, 30 user, 7 place** (dibaca read-only dari database). Semua temuan skala di bawah ini bersifat **potensi risiko** yang perlu diuji dengan data dan trafik produksi.
- Tidak ada cache hasil dashboard saat ini, sehingga **belum ada risiko data tertukar antar-user dari cache**. Jika cache ditambahkan, pemilihan *cache key* yang salah adalah risiko kebocoran data **High**.

---

## 2. Metode, Sumber, dan Batas Analisis

| Aspek | Yang diperiksa | Status |
|---|---|---|
| Logika halaman | `app/Http/Controllers/DashboardController.php` | Dibaca penuh |
| Visibilitas data | `app/Models/Placement.php` (`scopeVisibleTo`) | Dibaca |
| Aturan domain | `AttendanceDay`, `JournalProgress`, `AssessmentCalculator`, `DailyStatus`, `PklSettings` | Dibaca |
| Middleware global | `bootstrap/app.php`, `HandleInertiaRequests`, `EnsureUserIsActive` | Dibaca |
| Route | `routes/web.php` | Dibaca |
| Index database | Migrasi + `SHOW INDEX` read-only pada DB lokal | Diverifikasi untuk tabel utama |
| Konfigurasi | `config/database.php`, `config/cache.php`, `config/session.php`, kunci `.env` yang relevan | Dibaca |
| Volume data | Hitungan baris DB lokal | Diverifikasi, tetapi bukan data produksi |
| Query plan | `EXPLAIN` pada data produksi-like | **Belum dilakukan** |
| Load test | k6/JMeter terhadap aplikasi | **Belum dilakukan** |

**Label yang dipakai:**

- **Fakta** — terlihat langsung dari kode/skema/konfigurasi.
- **Potensi** — risiko yang bergantung pada skala data, jumlah user, atau konfigurasi deployment.
- **Verifikasi** — belum bisa dipastikan dari sumber yang tersedia dan harus diuji.

---

## 3. Baseline Beban per Request

Perkiraan dari jumlah pemanggilan query di kode (bukan hasil profiling runtime):

| Scope | Penyusun query inti | Estimasi |
|---|---|---:|
| `assigned` | 6 query placement + relasi eager load, 2 query settings, 1 query pluck ID, 19–23 query analytics | **28–32** |
| `all` | 3 query placement aktif + relasi, 2 query settings, 1 query pluck ID, 19–23 query analytics | **25–29** |
| `own` | 7 query data pribadi, 2 query settings, 19–23 query analytics | **28–32** |

Rincian `buildAnalytics()`: 5 count placement, 5 count attendance, 2 count leave, 3 count journal, 1 count assessment, 1 query tren 60 hari, 2 query pemilihan place, dan maksimal 4 query attendance per place.

Tambahan di luar angka itu:

- Query global Inertia: role user, permission, jumlah notifikasi belum dibaca, 10 notifikasi terbaru, dan setting profil admin.
- `SESSION_DRIVER=database`, `CACHE_STORE=database`, dan `QUEUE_CONNECTION=database` pada `.env`; semuanya memakai MySQL yang sama dengan data PKL.
- Setiap request membaca/menulis session dan mengakses cache permission.

---

## 4. Temuan

### 4.1 Performance

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **PF-01** | **Fakta/Potensi:** seluruh analytics dihitung ulang tiap request; tidak ada pemakaian cache hasil dashboard di `app` (pencarian `Cache::` tidak menemukan apa pun). | Setiap pembukaan dashboard, terutama banyak user bersamaan. | Beban DB naik linear terhadap jumlah user; latency meningkat; DB mudah saturasi pada jam sibuk. | **High** | Cache hasil analytics per scope+tanggal dengan TTL pendek (30–120 detik) dan stale-while-revalidate; gunakan Redis, bukan cache database. | **P0** |
| **PF-02** | **Fakta/Potensi:** `Placement::pluck('id')` (scope `all`) dan `(clone $placementsQuery)->pluck('id')` (scope `assigned`) memuat seluruh ID ke PHP, lalu ID yang sama dipakai berulang di `whereIn`. | Ribuan placement atau lebih. | Query sangat panjang, biaya parsing dan memori naik; pada skala tertentu berpotensi menabrak batas placeholder/driver atau `max_allowed_packet`. | **High** | Gunakan subquery `whereIn('placement_id', Placement::...->select('id'))` atau join langsung; jangan materialisasi ID; batasi periode/tahun ajaran. | **P0** |
| **PF-03** | **Fakta/Potensi:** scope `all`/`assigned` memuat seluruh model placement aktif beserta `student.classroom`, `student.major`, `place`, `attendances`, dan `leaves` hanya untuk menghitung 6 angka ringkasan dan 5 nama siswa. | Banyak placement aktif; scope `all` dengan seluruh sekolah. | RAM per request tumbuh O(jumlah placement); hidrasi Eloquent, GC, dan serialisasi membebani worker; dengan banyak worker berisiko OOM. | **High** | Agregasi ringkasan di SQL; pilih kolom minimal; `cursor`/chunk bila tetap di PHP; query 5 siswa terbaru terpisah dengan `limit(5)`. | **P1** |
| **PF-04** | **Fakta:** agregat sejenis dipecah menjadi banyak query terpisah: 5 count placement, 5 count attendance, 2 leave, 3 journal, 1 assessment. | Setiap request. | Round-trip DB berulang, overhead optimizer, dan snapshot data berbeda-beda antar query. | **Medium** | Gabungkan dengan `groupBy`/conditional aggregation: satu query per domain (placement, attendance, leave, journal, assessment). | **P1** |
| **PF-05** | **Fakta:** N+1 terbatas: loop DUDI maksimal 4 query attendance; scope `own` melakukan lazy load attendance, leave, hitung journal, `journalTarget`, dan assessments. Khusus `own`, `dudi_compliance` dihitung tetapi tidak dipakai di payload. | Setiap request; `own` paling sering. | Latency tambahan dan pekerjaan sia-sia, terutama untuk peserta. | **Medium** | Eager load/join; lewati perhitungan DUDI untuk `own`; gabungkan metrik `own` ke satu query; pakai relasi yang sudah dimuat. | **P1** |
| **PF-06** | **Fakta:** `student.classroom` dan `student.major` di-eager load tetapi tidak dipakai di output; `whereDate('date', ...)` membungkus kolom dengan fungsi sehingga index tanggal tidak optimal. | Scope `assigned`/`all`, data besar. | Query dan payload ekstra; pemindaian index kurang efisien. | **Medium** | Hapus eager load yang tidak dipakai; ganti `whereDate('date', $x)` menjadi `where('date', $x)`; gunakan perbandingan range langsung untuk `start_date`/`end_date`. | **P2** |

---

### 4.2 Concurrency

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **CC-01** | **Fakta/Potensi:** controller menjalankan banyak query terpisah tanpa transaksi atau snapshot; data bisa berubah di antara query. | Check-in, approval cuti, validasi jurnal, atau perubahan status placement terjadi bersamaan dengan pembacaan dashboard. | Angka dalam satu tampilan bisa tidak konsisten: total placement tidak sama dengan jumlah per status, summary berbeda dengan cumulative. Tidak merusak data, tetapi menyesatkan pengambilan keputusan. | **Medium** | Satu query agregat per snapshot; bila butuh konsistensi ketat, gunakan transaksi read-only singkat; atau cache snapshot dengan timestamp “data per waktu X”. | **P1** |
| **CC-02** | **Potensi:** query panjang menahan koneksi DB selama request; tidak ada timeout query eksplisit di kode dashboard. | Banyak user bersamaan + data besar + jumlah worker PHP-FPM tinggi. | Connection pool penuh, request saling menunggu, muncul timeout/5xx, DB CPU tinggi. | **High** | Cache, konsolidasi query, statement timeout, read replica untuk analytics, penyelarasan `pm.max_children` dengan `max_connections` MySQL. | **P0** |
| **CC-03** | **Fakta:** `.env` memakai session, cache, dan queue berbasis database pada MySQL yang sama dengan data PKL. | Trafik dashboard tinggi; setiap request menulis session; cache permission diakses; worker queue berjalan. | DB menanggung beban baca dashboard sekaligus tulis session/cache/queue; potensi lock wait pada baris session user yang sama; koneksi bertambah. | **Medium–High** | Pindahkan session/cache/queue ke Redis (atau DB terpisah); monitor koneksi dan lock wait. | **P0/P1** |
| **CC-04** | **Fakta:** `EnsureUserIsActive` memeriksa status akun per request; request yang sudah berjalan saat akun dinonaktifkan tetap dapat selesai. | Admin menonaktifkan user ketika request dashboard sedang in-flight. | Data masih tampil sampai request selesai (hitungan detik), bukan kebocoran jangka panjang. | **Low** | Terima sebagai risiko read-only, atau cek ulang status di controller untuk aksi sensitif; dashboard tidak perlu tindakan khusus. | **P2** |

**Catatan deadlock:** Dashboard tidak melakukan `SELECT ... FOR UPDATE`, tidak menulis, dan tidak memulai transaksi yang mengunci baris. Karena itu dashboard bukan sumber deadlock. Deadlock yang mungkin terjadi berasal dari alur tulis lain (check-in, approval cuti/jurnal, approval placement) yang memakai transaksi dan `lockForUpdate`.

---

### 4.3 Scalability

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **SC-01** | **Potensi:** beban DB per user = biaya analytics × volume data; total beban = jumlah user × biaya itu, tanpa cache. Akar masalahnya sama dengan PF-01. | Banyak user membuka dashboard pada jam yang sama (pagi sebelum check-in, awal semester). | Latency meningkat tajam saat DB mendekati saturasi; antrean koneksi; timeout. | **High** | Cache, pre-agregasi, read replica, dan load test dengan beban realistis. | **P0** |
| **SC-02** | **Potensi:** konsumsi RAM per request O(jumlah placement aktif) dikalikan jumlah worker PHP-FPM. | Scope `all` dengan ribuan placement, banyak worker. | OOM, worker restart, 502/504. | **High** | Kurangi hidrasi model, cache, batasi scope/periode, atur `memory_limit` dan jumlah worker. | **P1** |
| **SC-03** | **Potensi:** data attendance dan journal tumbuh setiap hari; analitik kumulatif membaca seluruh histori tanpa filter tahun ajaran/periode. | Pergantian tahun ajaran; data lama menumpuk. | Query makin lambat tiap tahun, index membesar, buffer pool tertekan, storage naik. | **High jangka panjang** | Filter tahun/periode, buat tabel ringkasan harian per placement, arsipkan/partisi data lama. | **P2** |

---

### 4.4 Data Consistency

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **DC-01** | **Fakta:** `attendance_rate` memakai numerator baris attendance (`hadir + terlambat`), tetapi denominator mencampur baris attendance (`+ luar_radius`) dan baris leave (`izin`, `sakit`) serta tidak memasukkan `perlu_koreksi`. Satu pengajuan cuti multi-hari dihitung **1**, bukan jumlah hari. Cuti yang disetujui bisa tumpang tindih dengan attendance pada hari yang sama. | Cuti multi-hari, cuti overlap, koreksi absensi, luar radius. | Persentase kehadiran bias; keputusan pembinaan/penilaian bisa salah. | **Medium** | Definisikan formula resmi; hitung per hari resolved (`DailyStatus`) atau per hari kerja; hindari double count attendance+leave; uji kasus edge. | **P1** |
| **DC-02** | **Fakta:** definisi “present” berbeda antar widget: ringkasan harian memakai `countsAsPresent()` (Hadir/Terlambat/Izin/Sakit), rate hanya Hadir+Terlambat, tren memasukkan `luar_radius` ke segmen hadir, dan label “Izin & Sakit” dipakai untuk bucket status lainnya. | Ada izin, sakit, luar radius, atau perlu koreksi. | Widget saling bertentangan; user bingung membaca KPI. | **Medium** | Satu kamus KPI; label sesuai isi; test konsistensi antar widget. | **P1** |
| **DC-03** | **Fakta:** `leaves->first()` tanpa urutan; jika ada lebih dari satu cuti disetujui yang tumpang tindih (izin dan sakit), status harian non-deterministik. Cuti juga menang atas attendance. | Cuti overlap disetujui. | Status berubah antar request; summary dan cumulative tidak cocok. | **Low–Medium** | Validasi larangan overlap; tentukan prioritas status; tambahkan `orderBy` deterministik. | **P2** |
| **DC-04** | **Fakta:** kartu aktivitas “Penilaian Selesai” memakai `current` = jumlah assessment berstatus final (bisa 2 per siswa), sedangkan `target` = jumlah placement dan unit ditulis “siswa”. Target kehadiran memakai konstanta 24 hari dan `max(current, target)` sehingga ring bisa selalu 100% saat current melewati target. | Dua komponen penilaian sudah final; present melebihi target. | Progres capaian menyesatkan. | **Low** | Hitung placement yang memiliki 2 assessment final; ambil target dari konfigurasi; pisahkan nilai current dari target. | **P2** |
| **DC-05** | **Fakta:** `AssessmentCalculator::calculate()` dapat melempar `InvalidArgumentException` (total bobot ≠100, skor tidak valid), dan `DashboardController` tidak menangkapnya. | Data assessment final tidak konsisten (misalnya lewat import/manual DB). | Seluruh dashboard `own` untuk peserta tersebut menjadi HTTP 500. | **Medium** | `try/catch` → kembalikan `null`, catat log; validasi saat finalisasi; audit data. | **P2** |
| **DC-06** | **Fakta:** `Place::take(4)` tanpa `orderBy`; “compliance” hanya menghitung insiden dari record attendance, sehingga siswa alpha/tanpa record tidak dianggap insiden; `own` menghitung data ini lalu membuangnya. | Banyak DUDI; banyak siswa alpha. | Daftar DUDI tidak deterministik; DUDI dengan banyak ketidakhadiran bisa tampak patuh; kerja sia-sia. | **Low** | Tambahkan urutan bisnis eksplisit; masukkan alpha/tanpa record ke definisi kepatuhan bila relevan; lewati untuk `own`. | **P2** |

---

### 4.5 Security

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **SEC-01** | **Fakta:** tidak ditemukan kebocoran scope di kode: `assigned` memakai `visibleTo`, `own` memakai `student->placements`, `all` hanya dengan permission. Namun coverage test isolasi terbatas: test `assigned` hanya memeriksa summary/daftar, tidak memeriksa ID analytics; tidak ada test peserta A vs peserta B. | Perubahan query/scope di masa depan. | Regresi bisa menyebabkan data user lain muncul tanpa terdeteksi. | **Low saat ini** | Tambahkan test matrix role/scope yang meng-assert props tidak berisi data user lain, termasuk analytics dan `dudi_compliance`. | **P1** |
| **SEC-02** | **Fakta:** `scopeVisibleTo` memberi akses ke **semua** placement jika user memiliki permission `placements.manage`, meng-override filter role guru/pembimbing. | Permission tersebut diberikan ke guru/pembimbing. | Akses lebih luas dari yang diharapkan; risiko privasi data siswa. | **Low–Medium** | Review least privilege; pisahkan permission admin; test siapa saja yang memilikinya di produksi. | **P1** |
| **SEC-03** | **Fakta:** route `/dashboard` hanya memakai middleware `auth`, bukan `permission:dashboard.*`. User tanpa permission tetap bisa membuka halaman dengan `scope=null`. | Setiap user login. | Halaman kosong; bukan kebocoran data. | **Low** | Konfirmasi desain; tambahkan policy/middleware jika halaman seharusnya tertutup. | **P2** |
| **SEC-04** | **Verifikasi:** permission Spatie di-cache oleh Laravel. Jika cache tidak di-invalidate saat role/permission user berubah, akses lama bisa bertahan sementara. | Perubahan role/permission user. | User masih melihat data lama setelah hak akses dicabut; potensi over-permission. | **Medium (perlu verifikasi)** | Pastikan cache permission di-forget saat perubahan role; TTL pendek; test perubahan permission saat user aktif. | **P1** |

---

### 4.6 Caching

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **CA-01** | **Fakta/Desain:** belum ada cache hasil dashboard. Jika cache ditambahkan, key wajib memuat scope, user/placement, tanggal, dan versi data; key global untuk data `assigned` akan membocorkan data antar-guru. | Implementasi cache. | Data guru A tampil ke guru B; kebocoran privasi. | **High (risiko desain)** | Key eksplisit, misalnya `dashboard:v1:assigned:{userId}:{date}`; `all` boleh global per tanggal; test cache poisoning antar-user. | **P0** |
| **CA-02** | **Potensi:** invalidasi cache saat attendance, leave, journal, assessment, placement, atau setting berubah. Tanpa invalidasi, data tampil stale sampai TTL habis. | Update data operasional. | Statistik terlambat diperbarui; keputusan salah. | **Medium** | Observer model + version key; TTL pendek 30–120 detik; dokumentasikan sifat eventual consistency. | **P1** |
| **CA-03** | **Potensi:** stampede saat cache hot key kedaluwarsa dan banyak request serentak membangun ulang data. | Traffic tinggi tepat saat expiry. | Lonjakan query DB, timeout. | **Medium** | `Cache::flexible` (stale-while-revalidate) atau lock; warm-up cache. | **P1** |
| **CA-04** | **Fakta bersyarat:** `PklSettings` memakai static cache per proses. Di runtime long-running (Octane/RoadRunner) cache bisa stale setelah setting diubah oleh worker lain. Saat ini Octane tidak ada di `composer.json`, jadi belum aktif. | Migrasi ke Octane/RoadRunner di masa depan. | Aturan hari kerja/libur terlambat berubah. | **Low (bersyarat)** | Jika pindah runtime, gunakan cache dengan TTL/version, bukan static property. | **P2** |

---

### 4.7 Database

| ID | Temuan (masalah & penyebab) | Pemicu | Dampak | Risiko | Rekomendasi teknis | Prioritas |
|---|---|---|---|---|---|---|
| **DB-01** | **Fakta:** index komposit untuk pola analytics belum ada. Yang sudah terverifikasi: `attendances` unique `(placement_id, date)` + index `(date, check_in_status)`; `journals` `(placement_id, date)` + `status`; `leaves` `(placement_id, status)`; index FK `teacher_id`/`supervisor_id` otomatis ada di MySQL. Kandidat tambahan: `attendances(placement_id, check_in_status)`, `journals(placement_id, status)`, `leaves(placement_id, status, type)`, `placements(status)` dan `placements(teacher_id, status)`/`(supervisor_id, status)`. | Data besar dan filter status. | Lebih banyak baris dipindai/difilter; latency naik. | **Medium** | Jalankan `EXPLAIN` dengan data produksi-like sebelum menambah index; hindari index berlebihan karena memperlambat write. | **P1** |
| **DB-02** | **Potensi:** agregasi membaca seluruh histori attendance/journal pada setiap request, tanpa ringkasan/materialized view. Ditambah `whereDate()` yang non-sargable dan `IN` besar. | Data bertahun-tahun. | Tekanan buffer pool, IO, slow query, dan CPU DB. | **High** | Tabel ringkasan harian per placement/status yang diperbarui lewat event/job; dashboard membaca ringkasan; arsipkan data lama. | **P1/P2** |
| **DB-03** | **Potensi:** batas koneksi dan satu database untuk dashboard, session, cache, queue. Konfigurasi `max_connections` MySQL dan `pm.max_children` PHP-FPM belum diverifikasi. | Jumlah worker mendekati batas koneksi. | “Too many connections”, request gagal, antrean panjang. | **High** | Redis untuk session/cache/queue; selaraskan kapasitas worker dengan koneksi DB; pertimbangkan pooler/read replica. | **P0** |

---

## 5. Matriks Prioritas

| Prioritas | Temuan | Alasan |
|---|---|---|
| **P0** | PF-01, PF-02, CC-02, CC-03, CA-01, DB-03 | Berdampak langsung pada stabilitas dan keamanan saat trafik naik; cache dan koneksi adalah pengungkit terbesar. |
| **P1** | PF-03, PF-04, PF-05, CC-01, SC-02, DC-01, DC-02, SEC-01, SEC-02, SEC-04, CA-02, CA-03, DB-01, DB-02 | Menurunkan biaya query, memperbaiki akurasi KPI, dan menutup risiko isolasi data. |
| **P2** | PF-06, CC-04, SC-03, DC-03, DC-04, DC-05, DC-06, SEC-03, CA-04 | Perbaikan kualitas dan ketahanan jangka panjang; tidak mendesak pada data saat ini. |

---

## 6. Skenario Load/Stress Test

**Prinsip:** dataset uji harus menyerupai produksi (hasil anonimisasi), bukan data lokal saat ini yang masih kecil. Tiga tier volume berikut adalah **parameter uji hipotetis**, bukan data aktual:

| Tier | Placement | Attendance | Journal |
|---|---:|---:|---:|
| T1 | 1.000 | 250.000 | 100.000 |
| T2 | 5.000 | 1.250.000 | 500.000 |
| T3 | 10.000 | 2.500.000 | 1.000.000 |

**Campuran role (asumsi awal, sesuaikan dengan distribusi nyata):** 80% peserta (`own`), 15% guru (`assigned`), 4% pembimbing lapangan (`assigned`), 1% admin (`all`).

| ID | Skenario | Langkah | Metrik utama | Kriteria sukses (usulan, harus disepakati) |
|---|---|---|---|---|
| **LT-01** | Baseline per scope | 1 virtual user per role, 5 menit, T1 | p50/p95/p99, query per request | p95 `own` < 500 ms; `assigned` < 1 s; `all` < 1,5 s |
| **LT-02** | Ramp normal | 10→100 VU selama 10 menit, tahan 15 menit, campuran role | RPS, p95, error rate, DB CPU, koneksi | p95 < 1 s; error < 1%; DB CPU < 70%; koneksi < 70% batas; tidak ada query > 2 s |
| **LT-03** | Stress sampai gagal | Naikkan 50 VU/menit sampai error > 5% atau p95 > 5 s | Titik knee, error rate, recovery | Ketahui kapasitas maksimum; tidak ada 5xx akibat kode; sistem pulih setelah beban turun |
| **LT-04** | Spike | 0→150 VU dalam 30 detik, tahan 2 menit, turunkan | p95 saat spike, waktu recovery | Error < 5%; pulih < 2 menit |
| **LT-05** | Soak | 70% kapasitas maksimum selama 2 jam | RAM per worker, p95 drift, koneksi bocor | Tidak ada pertumbuhan memori monoton; p95 drift < 20%; tidak ada koneksi bocor |
| **LT-06** | Volume data | Ulangi LT-02 pada T1, T2, T3 | p95 per tier, slow query count | Kurva masih dapat diterima; tidak ada kegagalan query `IN`/placeholder |
| **LT-07** | Konsistensi saat write | Check-in, approval cuti, validasi jurnal bersamaan dengan pembacaan dashboard | Selisih summary vs DB, jumlah status vs total | Selisih hanya selama satu snapshot; tidak ada data negatif/duplikat; dokumentasikan toleransi |
| **LT-08** | Isolasi keamanan | Multi-user VU: guru A/B, peserta A/B | Jumlah kemunculan data lintas user | **0 kebocoran**; semua props sesuai scope |
| **LT-09** | Cache stampede (setelah cache ada) | Kedaluwarsakan hot key, 100 request serentak | Lonjakan query DB, p95 | Query DB setelah expiry tetap terbatas (lock/stale-while-revalidate), p95 < 1 s |
| **LT-10** | Perubahan permission | Cabut role user saat user aktif | Waktu sampai akses berubah | Perubahan berlaku dalam target yang disepakati (misalnya < 1 menit) |

**Metrik yang dikumpulkan:**

- Client: RPS, p50/p95/p99, error rate, TTFB.
- Server: CPU, RAM puncak per worker, PHP-FPM active/idle.
- Database: QPS, slow query count, koneksi aktif, CPU, InnoDB buffer pool hit ratio, lock wait, replication lag (jika ada replica).
- Aplikasi: query per request, cache hit ratio, ukuran payload Inertia.

---

## 7. Rekomendasi Implementasi (Urut Prioritas)

1. **P0 — Kurangi beban DB sekarang:** pindahkan session/cache/queue ke Redis; tambahkan cache analytics dengan key yang di-scope per user/scope dan TTL pendek; ganti `pluck('id')` + `whereIn` besar dengan subquery/join; konsolidasikan count menjadi query `groupBy`.
2. **P0/P1 — Amankan isolasi:** buat test matrix role/scope; pastikan cache key tidak pernah global untuk data `assigned`; review permission `placements.manage`.
3. **P1 — Perbaiki bentuk query:** agregasi ringkasan harian di SQL; eager load hanya kolom yang dipakai; `where()` untuk kolom date; lewati DUDI untuk scope `own`.
4. **P1 — Perbaiki definisi KPI:** satu formula resmi untuk `attendance_rate`, `present`, dan tren; tangani cuti multi-hari/overlap; bungkus `AssessmentCalculator` dengan error handling.
5. **P1/P2 — Database jangka panjang:** index komposit setelah `EXPLAIN`; tabel ringkasan harian; arsip/partisi attendance dan journal; read replica untuk analytics bila lag dapat diterima.
6. **P2 — Observability:** ukur query per request, slow query, cache hit ratio, dan p95 dashboard secara berkala; ulangi load test setiap perubahan scope/query.

---

## 8. Hal yang Masih Perlu Diverifikasi

- Volume dan pertumbuhan data **produksi**, bukan data lokal.
- Konfigurasi MySQL: `max_connections`, buffer pool, slow query log, versi.
- Konfigurasi PHP-FPM: jumlah worker dan `memory_limit`.
- Query plan (`EXPLAIN`) pada data produksi-like untuk query analytics.
- Distribusi role dan puncak konkurensi nyata.
- Konfigurasi cache permission Spatie dan apakah invalidasi berjalan benar.
- Apakah deployment memakai Octane/RoadRunner (saat ini tidak ada di dependency).
- Hasil load test aktual; semua angka latency di atas masih berupa target usulan.

---

**Kesimpulan:** pada volume data saat ini dashboard belum menunjukkan kegagalan yang terbukti. Risiko utamanya adalah pertumbuhan beban DB yang linear terhadap user dan data karena analytics dihitung ulang tanpa cache, materialisasi ID besar, hidrasi seluruh placement aktif, serta session/cache/queue pada database yang sama. Dashboard tidak menulis data, sehingga risiko deadlock/race condition yang merusak data tidak berasal dari halaman ini; risiko konkurensinya adalah beban baca, read skew, dan kehabisan koneksi.
