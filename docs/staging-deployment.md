# Persiapan & Validasi Deployment Staging — Shared Hosting (Tanpa Redis)

Dokumen ini adalah runbook staging setelah implementasi P0, P1, P2, dan final
audit dashboard. **Tidak ada perubahan arsitektur atau fitur** di sini: Redis
tetap opsional dan tidak diaktifkan; seluruh pemeriksaan dilakukan terhadap
konfigurasi database-driver yang memang sudah menjadi jalur utama aplikasi.

> **Status:** persiapan selesai di lingkungan lokal. **Belum production-ready** —
> belum ada pengujian di server staging shared hosting, belum ada load test
> dengan dataset produksi-like, dan k6 tidak tersedia di mesin pengembangan.
> Bagian 7 mencatat persis pengukuran yang berhasil dilakukan di sini;
> sisanya adalah skenario yang harus dijalankan di staging (Bagian 6).

---

## 1. Audit Konfigurasi Production

### 1.1 Driver penyimpanan (tanpa Redis)

| Komponen           | Nilai staging yang direkomendasikan | Bukti/alasan                                                                                                                                                                                                          |
| ------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESSION_DRIVER`   | `database`                          | Tabel `sessions` ada (migrasi bawaan Laravel). Default `config/session.php` juga `database`.                                                                                                                          |
| `CACHE_STORE`      | `database`                          | Tabel `cache` + `cache_locks` ada. `Cache::flexible` + lock single-flight tervalidasi di store database pada audit final.                                                                                             |
| `QUEUE_CONNECTION` | `database`                          | Lihat §1.2 — tidak ada job yang di-dispath saat ini, jadi tidak ada worker yang wajib berjalan.                                                                                                                       |
| Redis              | **Tidak dipakai**                   | Tidak ada satu pun referensi `Redis`/`Predis` di `app/`. Paket `predis/predis` terpasang tetapi tidak pernah dimuat selama driver bukan `redis`. Jangan menyalin nilai `REDIS_*` ke server tanpa Redis yang berjalan. |

`.env.example` telah diselaraskan: ketiga driver kini default `database`
sehingga hasil `cp .env.example .env` di shared hosting langsung aman tanpa
Redis. Nilai `REDIS_*` dibiarkan ada sebagai opsi masa depan.

### 1.2 Queue, scheduler, cron

- **Queue: tidak diperlukan worker.** Pencarian di `app/` tidak menemukan
  `ShouldQueue`, `dispatch(`, atau `Mail::`. Notifikasi hanya channel
  `database` (`PklNotification::via()`), ekspor Excel/PDF berjalan sinkron
  dalam request. Tabel `jobs` di DB lokal berisi 0 baris dan
  `php artisan queue:failed` kosong.
    - Karena itu `QUEUE_CONNECTION=database` aman dan cukup; **tidak perlu**
      `queue:work` daemon (shared hosting umumnya tidak mengizinkannya).
    - Bila kelak ada job antrean: jalankan dari cron secara berkala, mis.
      `* * * * * php artisan queue:work --stop-when-empty --tries=3` dan pantau
      tabel `jobs` tidak menumpuk. Jangan aktifkan sebelum ada job yang membutuhkannya.
- **Scheduler: hanya bila pengingat harian diaktifkan.** `routes/console.php`
  hanya mendaftarkan `pkl:daily-reminders` (08:00) bila
  `config('pkl.daily_reminder_enabled')` = `true`; default-nya `false` dan
  `php artisan schedule:list` lokal kosong. Bila diaktifkan, tambah satu cron:
  `* * * * * php artisan schedule:run >> /dev/null 2>&1`
- **Cache database tumbuh seiring waktu.** Baris kedaluwarsa dibersihkan saat
  akses; pantau ukuran tabel `cache` di staging. `php artisan cache:clear`
  hanya untuk keadaan darurat (dashboard akan cold-build pada request berikutnya).

### 1.3 Kebutuhan server shared hosting

- PHP **≥ 8.3** (`composer.json`), ekstensi Laravel standar terpenuhi di
  lingkungan audit: `pdo_mysql, mbstring, openssl, tokenizer, xml, ctype,
  json, bcmath, fileinfo`. Di staging verifikasi dengan `php -m` / halaman
  `phpinfo` panel hosting.
- `memory_limit` ≥ 256M disarankan; ekspor Excel/PDF dan dashboard scope
  `all` adalah konsumen RAM terbesar. Selaraskan `pm.max_children`
  (bila panel menyediakan) dengan `max_connections` MySQL — lihat risiko DB-03
  di `docs/dashboard-performance-analysis.md`.
- Direktori `storage/` dan `bootstrap/cache/` writable oleh user PHP-FPM;
  `public/` sebagai document root (atau `.htaccess`/rewrite ke `public/index.php`).
- `php artisan storage:link` diperlukan agar foto profil (disk `public`)
  dapat diakses; upload lain memakai disk `local` dan dilayani via controller.
- Build aset frontend (`public/build/manifest.json`) sudah ada di repo —
  di staging cukup pastikan aset ikut ter-deploy; rebuild (`npm run build`)
  hanya bila Node tersedia, tidak wajib di server.

---

## 2. Environment Staging yang Direkomendasikan

```dotenv
APP_NAME=e-PKL
APP_ENV=staging
APP_KEY=base64:...            # hasil php artisan key:generate (WAJIB, rahasia)
APP_DEBUG=false
APP_URL=https://staging.domain-sekolah.example

LOG_CHANNEL=stack
LOG_LEVEL=error

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=<db_staging>
DB_USERNAME=<user_staging>
DB_PASSWORD=<rahasia>

SESSION_DRIVER=database
SESSION_LIFETIME=120
QUEUE_CONNECTION=database
CACHE_STORE=database

DASHBOARD_CACHE_TTL=60
DASHBOARD_CACHE_SWR=120

# Jangan isi REDIS_*; driver redis tidak dipakai di staging ini.
# Opsional (default false): PKL daily reminder via scheduler.
```

Catatan:

- `APP_ENV=staging` tetap menolak `SimulationSeeder` hanya bila `production`;
  seeder simulasi **tidak** boleh dijalankan di staging yang memakai data
  produksi-like hasil restore — gunakan dump/anonymisasi (§5).
- `APP_DEBUG=false` wajib; `LOG_LEVEL=error` mengurangi volume log (dashboard
  menulis `Log::warning` hanya untuk data penilaian final yang tidak valid).

---

## 3. Checklist Deployment Shared Hosting

### Sebelum deploy

- [ ] Versi PHP hosting ≥ 8.3; ekstensi §1.3 terpenuhi (`php -v`, `php -m`).
- [ ] MySQL hosting: catat `max_connections`, ukuran buffer pool, dan versi
      (`SELECT @@max_connections, @@version`). Pastikan user aplikasi punya
      hak `CREATE INDEX`/`ALTER` untuk migrasi DB-01.
- [ ] Backup set database lama (bila upgrade) dan file `.env` lama.
- [ ] Salin `.env.example` → `.env`, isi sesuai §2, `APP_DEBUG=false`.
- [ ] Pastikan `storage/` + `bootstrap/cache/` dapat ditulis user PHP.

### Deploy

- [ ] `composer install --no-dev --optimize-autoloader --no-interaction`
- [ ] `php artisan key:generate` — **hanya** untuk instalasi baru; lewati bila
      `.env` sudah membawa `APP_KEY` produksi yang valid.
- [ ] `php artisan migrate --force` — termasuk migrasi index DB-01
      `2026_12_08_000001_add_dashboard_indexes` (guarded/idempoten, §4).
- [ ] `php artisan storage:link`
- [ ] `php artisan config:clear && php artisan route:clear && php artisan view:clear`
- [ ] Bila build aset diperbarui: `npm ci && npm run build` (di mesin build,
      lalu deploy `public/build/`).
- [ ] Aktifkan cron `schedule:run` **hanya** bila pengingat harian diaktifkan (§1.2).

### Sesudah deploy

- [ ] Smoke test §6.1 per role.
- [ ] `storage/logs/laravel.log` bebas error baru selama smoke test.
- [ ] Tabel `cache` terisi wajar; akses dashboard dua kali terasa lebih cepat
      (warm cache) dan data berubah setelah tulis operasional (invalidasi observer).
- [ ] Monitoring awal: slow query log / `SHOW PROCESSLIST` saat jam sibuk pertama.

---

## 4. Verifikasi Migrasi & Index (hasil lokal, ulangi di staging)

Fakta terverifikasi di MySQL lokal (audit final + sesi ini):

- `php artisan migrate:status`: seluruh migrasi `Ran`, termasuk DB-01.
- Migrasi DB-01 **idempoten dua arah**: `up()` guarded `Schema::hasIndex`,
  `down()` guarded termasuk cek FK `Schema::getForeignKeys()`; siklus
  up→down→up→down→up bersih di MySQL lokal, FK `teacher_id`/`supervisor_id`
  pulih (`nullOnDelete`), baris placement utuh. Ini menutup risiko retry
  setelah kegagalan DDL parsial (timeout shared hosting; DDL MySQL tidak transaksional).
- Tabel pendukung ada: `sessions`, `cache`, `cache_locks`, `jobs`,
  `job_batches`, `failed_jobs`, `notifications`, `migrations`.
- Index DB-01 terverifikasi hadir via `Schema::hasIndex`:
  `attendances(placement_id, check_in_status)`,
  `journals(placement_id, status)`, `placements(status)`,
  `placements(teacher_id, status)`, `placements(supervisor_id, status)`.

**Di staging ulangi:** `php artisan migrate:status`, lalu
`SHOW INDEX FROM placements;` (dan tabel lain) untuk memastikan kelima index
ada; jalankan `EXPLAIN` (§6.2) pada data produksi-like sebelum menganggap
index cukup — planner pada data kecil tidak menunjukkan apa pun.

---

## 5. Dataset Produksi-like untuk Staging

Urutan preferensi:

1. **Dump produksi yang dianonimkan** (disarankan): ekspor DB produksi,
   ganti nama/email/NISN/token, restore ke DB staging. Satu-satunya cara
   mengklaim hasil LT-* mewakili produksi.
2. **Generasi sintetis skala tier** dengan factory di server staging
   (bukan `SimulationSeeder` yang skenarionya tetap): buat placement +
   attendance harian + journal sesuai tier T1/T2/T3 di bawah.
3. Jangan gunakan DB lokal pengembangan (17 placement) untuk klaim performa.

| Tier | Placement | Attendance |   Journal | Leaves/Assessment             |
| ---- | --------: | ---------: | --------: | ----------------------------- |
| T1   |     1.000 |    250.000 |   100.000 | proporsional ±5% baris harian |
| T2   |     5.000 |  1.250.000 |   500.000 | proporsional                  |
| T3   |    10.000 |  2.500.000 | 1.000.000 | proporsional                  |

Pembuatan data sintetis T2/T3 di shared hosting harus bertahap (batch insert)
dan diawasi `max_allowed_packet`/timeout — lakukan di luar jam sibuk.
Akun uji per role minimal: 5 peserta, 3 guru, 2 pembimbing, 1 admin
(password acak khusus staging, hapus/nonaktifkan setelah pengujian).

---

## 6. Pengujian di Staging

### 6.1 Smoke test checklist (semua role & fitur utama)

**Umum**

- [ ] Login/logout semua role; user nonaktif tidak bisa masuk; guest ke
      `/dashboard` diarahkan ke login.
- [ ] Dashboard tampil per scope benar: admin `all`, guru/pembimbing
      `assigned` hanya placement sendiri, peserta `own`; user tanpa
      permission dashboard melihat scope kosong (bukan error, bukan data orang).
- [ ] Setelah check-in/approval, angka dashboard berubah (invalidasi observer),
      dan setelah refresh kedua tidak membeku pada nilai lama.
- [ ] Notifikasi muncul di bell; mark-read dan read-all bekerja.

**Peserta** — [ ] check-in (termasuk ditolak di luar radius/di luar jam),
check-out, pengajuan koreksi + lampiran, pengajuan cuti + lampiran,
tambah/edit jurnal + foto, halaman placement saya.

**Guru / pembimbing** — [ ] review koreksi & cuti (approve/reject),
validasi jurnal + komentar, monitoring harian, penilaian komponen sendiri
(`assessments.school`/`field`), laporan bila berhak.

**Admin** — [ ] CRUD user/role/permission, tahun ajaran, kelas, jurusan,
tempat, placement (approve/reject/complete), import siswa (template + manual),
bobot penilaian, dokumen (terbit/unduh), laporan + ekspor Excel/PDF,
pengaturan PKL (hari kerja/jam) — lalu pastikan dashboard mengikuti,
export download.

**Izin/isolasi** — [ ] guru A tidak melihat data guru B (termasuk setelah
ganti role guru↔pembimbing dan setelah permission dicabut — regresi audit
final), peserta A≠B, akun dinonaktifkan langsung ter-logout pada request berikutnya.

### 6.2 Skenario load test LT-01 … LT-10 (jalankan dengan k6 dari mesin operator)

> k6 dijalankan dari luar server (mesin operator), **bukan** di shared hosting.
> Campuran role default: 80% peserta, 15% guru, 4% pembimbing, 1% admin —
> sesuaikan dengan distribusi nyata. Metrik yang wajib dicatat tiap skenario:
> RPS, p50/p95/p99, error rate, TTFB; di server: CPU, RAM puncak per worker
> PHP (`memory_get_peak_usage` via log/slow-request, atau panel hosting),
> koneksi DB (`SHOW STATUS LIKE 'Threads_connected'`), slow query count,
> query per request dashboard (query log sampel).

| ID    | Skenario               | Setup                                                                                | Kriteria lulus (usulan — sepakati sebelum mulai)                                          |
| ----- | ---------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| LT-01 | Baseline per scope     | 1 VU/role, 5 menit, T1; catat cold (cache dibersihkan via `cache:clear`) lalu warm   | p95 `own` < 500 ms, `assigned` < 1 s, `all` < 1,5 s (warm); cold tercatat terpisah        |
| LT-02 | Ramp normal            | 10→100 VU/10 mnt, tahan 15 mnt, campuran role, T1                                    | p95 < 1 s; error < 1%; koneksi DB < 70% `max_connections`; tidak ada query > 2 s          |
| LT-03 | Stress sampai gagal    | Naik 50 VU/menit s.d. error > 5% / p95 > 5 s                                         | Titik knee diketahui; tidak ada 5xx dari kode; pulih setelah beban turun                  |
| LT-04 | Spike                  | 0→150 VU/30 dtk, tahan 2 mnt                                                         | Error < 5%; pulih < 2 menit                                                               |
| LT-05 | Soak                   | 70% kapasitas LT-03 selama 2 jam                                                     | Tidak ada pertumbuhan RAM monoton / koneksi bocor; drift p95 < 20%                        |
| LT-06 | Volume data            | Ulang LT-02 pada T1 → T2 → T3                                                        | Kurva p95 masih diterima; tidak ada error `IN`/placeholder                                |
| LT-07 | Konsistensi saat write | Check-in/approval cuti/validasi jurnal berjalan bersamaan dengan pembacaan dashboard | Selisih summary vs DB hanya dalam satu snapshot cache; tidak ada angka negatif/duplikat   |
| LT-08 | Isolasi keamanan       | VU multi-user: guru A/B, peserta A/B membuka dashboard bergantian cepat              | **0 kebocoran** data lintas user pada seluruh props                                       |
| LT-09 | Cache stampede         | `cache:clear`, lalu 100 request serentak ke dashboard hot key yang sama              | Lonjakan query analytics terbatas (single-flight/SWR); p95 < 1 s; tidak ada error lock    |
| LT-10 | Perubahan permission   | Cabut role/permission user yang sedang aktif                                         | Akses berubah < 1 menit (target disepakati); tidak ada data scope lama tersaji dari cache |

Kerangka skrip k6 (lengkapi URL & kredensial akun uji staging; login Fortify
memakai cookie + token CSRF dari halaman `/login`):

```js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
    scenarios: {
        dashboard_mix: {
            executor: 'ramping-arrival-rate',
            startRate: 10,
            timeUnit: '1s',
            stages: [
                { duration: '10m', target: 100 },
                { duration: '15m', target: 100 },
                { duration: '1m', target: 0 },
            ],
        },
    },
    thresholds: {
        http_req_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<1000'],
    },
};

const BASE = __ENV.STAGING_URL; // mis. https://staging.example.sch.id

function loginAs(email, password) {
    const jar = http.cookieJar();
    const page = http.get(`${BASE}/login`, { cookies: { jar } });
    const token = page.html().$('input[name="_token"]').attr('value');
    const res = http.post(
        `${BASE}/login`,
        { email, password, _token: token },
        { cookies: { jar }, redirects: 0 },
    );
    return { jar, ok: res.status === 302 };
}

export default function () {
    const account = JSON.parse(open(__ENV.ACCOUNTS_JSON)); // [{email,password,role}]
    const me = account[__VU % account.length];
    const { jar, ok } = loginAs(me.email, me.password);
    if (!ok) return;
    const res = http.get(`${BASE}/dashboard`, { cookies: { jar } });
    check(res, { 'dashboard 200/302': (r) => [200, 302].includes(r.status) });
}
```

Jalankan per skenario dengan opsi berbeda (VU/durasi/stages di atas), simpan
JSON ringkasan k6 (`k6 run --out json=lt02.json dashboard.js`) dan tangkapan
metrik server pada jendela waktu yang sama.

### 6.3 EXPLAIN wajib di staging (data produksi-like)

```sql
EXPLAIN SELECT check_in_status, COUNT(*) FROM attendances
WHERE placement_id IN (SELECT id FROM placements WHERE status='aktif')
GROUP BY check_in_status;
EXPLAIN SELECT COUNT(*) FROM placements WHERE teacher_id = ? AND status='aktif';
EXPLAIN SELECT COUNT(*) FROM journals
WHERE placement_id IN (SELECT id FROM placements WHERE status='aktif') AND status='tervalidasi';
```

Target: `key` menunjuk index komposit DB-01 (bukan full scan `ALL`), `rows`
jauh di bawah total tabel. Catat hasil per tier LT-06.

---

## 7. Hasil Pengukuran yang Benar-benar Dilakukan (lokal, bukan staging)

Diukur pada mesin pengembangan (PHP 8.4.28, MySQL lokal, data kecil:
17 placement, 270 attendance, 12 leave, 240 journal, 30 user) terhadap
`DashboardController` langsung — **bukan** HTTP, bukan konkurensi, bukan
shared hosting. Angka ini hanya membuktikan jalur warm/cold bekerja, bukan
klaim performa produksi:

| Role                    | Cold (ms / query) | Warm (ms / query) |
| ----------------------- | ----------------- | ----------------- |
| admin (`all`)           | 56,0 / 23         | 4,9 / 6           |
| guru (`assigned`)       | 25,1 / 23         | 6,6 / 9           |
| pembimbing (`assigned`) | 28,2 / 23         | 5,6 / 9           |
| peserta (`own`)         | 26,0 / 23         | 5,0 / 10          |

(Penurunan query warm adalah jejak cache analytics; query summary hari ini
memang tetap live.) Contoh `EXPLAIN` lokal: query agregat attendance/journal
memakai `placements_status_index` (ref), `teacher_id` memakai index FK —
pada 17 baris planner tidak informatif untuk skala.

Verifikasi lain yang berhasil di lingkungan ini:

- `php artisan test --filter=DashboardTest` → **25/25 lulus** (468 assertion).
- `php artisan migrate:status` → semua migrasi `Ran` termasuk DB-01;
  kelima index DB-01 hadir; tabel `sessions/cache/cache_locks/jobs/
  job_batches/failed_jobs/notifications` ada.
- Driver efektif lokal: `cache=database`, `session=database`,
  `queue=database`, TTL/SWR dashboard 60/120. Tabel `jobs` kosong,
  `queue:failed` kosong, `schedule:list` kosong (reminder nonaktif).
- k6 **tidak terinstal** di mesin ini (`Get-Command k6` kosong) dan tidak ada
  server staging yang dapat dijangkau dari sini — karena itu LT-01…LT-10
  **belum dijalankan**; skenario + skripnya disiapkan di §6.2.

---

## 8. Risiko & Pekerjaan yang Belum Terverifikasi

- **Belum ada bukti staging:** perilaku di panel/MySQL/PHP-FPM hosting nyata
  (batas `max_connections`, `pm.max_children`, timeout DDL index, disk quota
  `storage/`) belum teramati. Jangan nyatakan production-ready sebelum §6 lulus.
- **skala histori (SC-03/DB-02):** agregat kumulatif tetap membaca seluruh
  histori; pada T2/T3 atau multi-tahun wajib dibuktikan oleh LT-06 + `EXPLAIN`,
  bila gagal pertimbangkan ringkasan harian materialized (pekerjaan terpisah,
  di luar scope deployment ini).
- **Satu database untuk semuanya (CC-03/DB-03):** session+cache+queue+data
  pada MySQL yang sama. Pada LT-02/LT-05 pantau `Threads_connected` dan lock
  wait; bila penuh, mitigasi termurah adalah menaikkan batas koneksi/worker
  yang selaras — bukan langsung mengaktifkan Redis.
- **Pertumbuhan tabel `cache`/`sessions`** di shared hosting: pantau ukuran;
  lottery GC session bawaan Laravel cukup, tetapi cache database tidak punya
  janitor terjadwal — pertimbangkan `cache:prune-stale-tags` dari cron mingguan
  hanya bila tabel terbukti membesar (saat ini tidak diperlukan).
- **Cold-miss ganda (`shortcut:` terdokumentasi):** race sempit antara
  `has()` dan `flexible()` masih dapat menghitung dua kali; dampaknya beban
  ekstra sesaat pada LT-09, bukan kebocoran data.
- **Anomali data lama** (baris akhir pekan dihitung dashboard/report tetapi
  "Libur" di monitoring) tidak diubah — keputusan produk, catat di staging
  bila ditemukan baris seperti itu pada dump.
- **Setelah pengujian:** hapus akun uji staging, rotasi password DB, dan
  pastikan `SimulationSeeder`/factory data uji tidak tertinggal di staging
  yang akan dipromosikan.

---

## 9. Perintah Deployment Ringkas

```bash
# di server staging (setelah file & .env terpasang)
composer install --no-dev --optimize-autoloader --no-interaction
php artisan key:generate            # hanya instalasi baru
php artisan migrate --force
php artisan storage:link
php artisan config:clear && php artisan route:clear && php artisan view:clear
php artisan migrate:status          # pastikan DB-01 = Ran
php artisan schedule:list           # kosong kecuali reminder diaktifkan

# verifikasi index
php -r "require 'vendor/autoload.php'; \$a=require 'bootstrap/app.php'; \$a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); var_dump(Illuminate\Support\Facades\Schema::hasIndex('placements','placements_teacher_id_status_index'));"
```
