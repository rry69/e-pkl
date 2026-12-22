# Kontrak Metrik Dashboard

Satu halaman ini mencatat definisi setiap angka kehadiran di dashboard.
KPI kumulatif adalah kamus lama dan tidak diubah oleh audit remediasi ini;
perbedaan penyebut di bawah memang disengaja dan kini dilabeli di UI.

| Metrik                         | Sumber                                  | Pembilang                                                                                                                                     | Penyebut                                                                                                                                                | Periode & hari                                                                                                                                                             |
| ------------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kumulatif — `attendance_rate`  | `DashboardController::buildAnalytics()` | hadir + terlambat + izin/sakit disetujui (per hari kerja)                                                                                     | `total_presensi` = pembilang + anomali (luar radius/perlu koreksi); `0` bila tidak ada presensi                                                         | Semua baris presensi untuk placement dalam lingkup, tanpa batas periode placement maupun hari kerja (kamus lama)                                                           |
| Monitoring — `attendance.rate` | `ParticipantProgress::rows()`           | hadir + terlambat dalam periode PKL + izin/sakit disetujui pada hari kerja efektif dalam jendela berjalan                                     | `recorded_days` = pembilang + anomali; `null` bila tidak ada presensi tercatat                                                                          | Presensi di luar `start_date`–`end_date` atau setelah hari ini tidak dihitung. Alpha = hari kerja efektif berjalan − pembilang − anomali − hari ini yang belum jatuh tempo |
| Development — rate mingguan    | `ParticipantDevelopment::analyze()`     | Per tanggal kerja efektif yang jatuh tempo/terpenuhi: cuti disetujui atau hadir/terlambat (satu hitungan per tanggal; anomali tidak termasuk) | Hari kerja efektif yang jatuh tempo (hari lampau, hari ini setelah `work_end` terkonfigurasi, atau sudah terpenuhi oleh cuti/presensi); `null` bila nol | Hanya tanggal dalam periode placement dan rentang analisis; akhir pekan, hari libur, dan tanggal di luar periode tidak pernah masuk pembilang. Rate tidak bisa >100%       |
| Development — tren             | `ParticipantDevelopment::analyze()`     | Selisih poin persen rate dua minggu **tuntas** terakhir                                                                                       | —                                                                                                                                                       | Minggu berjalan yang belum tuntas selalu `data_belum_cukup`; peserta baru tanpa minggu pembanding juga `data_belum_cukup`. Ambang ±5 poin                                  |

Catatan lintas-metrik:

- "Jatuh tempo" memakai `PklSettings::workEnd()` lewat
  `AttendanceDay::isDue()` — tidak ada jam yang di-hardcode. Hari ini yang
  belum lewat `work_end` dan belum ada presensi/cuti bukan alpha dan tidak
  masuk penyebut mingguan.
- Cuti disetujui dihitung per hari kerja efektif. Di Development dan
  Monitoring, cuti yang overlap dan presensi pada tanggal yang sama hanya
  dihitung sekali (cuti diprioritaskan) dan presensi di hari non-kerja/libur
  tidak pernah menyelesaikan hari kerja; di kumulatif, tumpang-tindih lama
  masih dapat menggandakan hari (jalur persetujuan aplikasi mencegah
  overlap baru).
- Karena penyebut berbeda, persentase monitoring dan development untuk
  peserta yang sama memang dapat berbeda. UI melabelinya masing-masing
  "dari presensi tercatat" dan "hari kerja efektif".

Usulan perubahan terpisah (belum diterapkan): membatasi KPI kumulatif pada
presensi dalam periode placement dan hari kerja efektif agar rekonsiliasi
dengan monitoring/development persis. Dampaknya: angka kumulatif akan turun
sebanyak baris presensi akhir pekan/libur/di luar periode yang selama ini
terhitung, dan tren harian 60 hari ikut berubah — perlu keputusan produk
dan migrasi kamus KPI tersendiri, bukan perbaikan diam-diam.
