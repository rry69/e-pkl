# Kontrak Template Dokumen PKL (Gerbang Task 6)

**Tanggal:** 5 Desember 2026
**Status:** Draf template usulan dibuat 6 Desember 2026: `template-dokumen-pkl.docx` (root repo; tiga dokumen + lampiran keputusan, ter-commit `133e3da`). Fase 2B diimplementasikan 6 Desember 2026 berdasarkan template usulan tersebut atas instruksi pemilik produk: penomoran per jenis per tahun terbit, identitas sekolah dari Pengaturan Admin (placeholder sampai sekolah menetapkan aset resmi), file privat, snapshot + hash, terbit ulang berversi, audit terbit/unduh. Checklist Bab 2 untuk aset resmi sekolah tetap terbuka dan dapat disesuaikan tanpa mengubah skema.

Dokumen ini adalah gerbang Task 6 pada `docs/superpowers/plans/2026-12-05-fase-1-5-2-gabungan-plan.md`.
Implementasi PDF baru dimulai setelah sekolah mengisi checklist dan menyerahkan aset template.

## 1. Jenis dokumen

| Kode              | Dokumen                      | Pemicu                                       | Penerima               |
| ----------------- | ---------------------------- | -------------------------------------------- | ---------------------- |
| `surat_pengantar` | Surat pengantar PKL          | Penempatan disetujui                         | Instansi tempat magang |
| `surat_selesai`   | Surat keterangan selesai PKL | Penempatan berstatus selesai                 | Peserta / orang tua    |
| `sertifikat`      | Sertifikat PKL               | Penempatan berstatus selesai dan nilai final | Peserta                |

## 2. Aset dan aturan yang wajib diserahkan sekolah

- [ ] Contoh PDF jadi untuk setiap jenis dokumen (bukan hanya gambar).
- [ ] Kop surat, logo sekolah, dan logo instansi (PNG/SVG resolusi cetak).
- [ ] Font resmi beserta lisensi, atau izin memakai font pengganti.
- [ ] Ukuran kertas (A4/F4/Letter), orientasi, margin, dan posisi kop.
- [ ] Format nomor surat: contoh nyata, urutan segmen, dan siapa yang menentukan nomor urut.
- [ ] Cakupan nomor: per tahun ajaran, per jenis, per instansi, atau gabungan — pilih satu.
- [ ] Penomoran ulang saat dokumen diterbitkan ulang: nomor baru atau nomor lama dengan versi.
- [ ] Pejabat penanda tangan: jabatan, nama, NIP/NUPTK, dan urutan tanda tangan.
- [ ] Tanda tangan: basah (scan), stempel scan, atau tanda tangan digital. Jika digital, jelaskan
      penyedia dan validasi yang diharapkan.
- [ ] Bahasa baku, gelar, dan format tanggal yang dipakai sekolah.
- [ ] Apakah sertifikat memakai QR/tautan verifikasi. Jika ya, alamat publik dan isi verifikasinya.
- [ ] Aturan penerbitan ulang: siapa yang berwenang, alasan wajib, dan apakah versi lama disimpan.
- [ ] Data mana saja yang boleh berubah setelah dokumen terbit (mis. nilai, tanggal selesai).

## 3. Field data minimum

Semua dokumen menyimpan snapshot data berikut saat diterbitkan agar perubahan data induk tidak
mengubah dokumen lama.

**Peserta:** nama, NISN, NIS, kelas, jurusan, tahun ajaran.
**Penempatan:** nama instansi, alamat instansi, tanggal mulai, tanggal selesai, guru pembimbing,
pembimbing lapangan.
**Penilaian (khusus sertifikat):** nilai lapangan, nilai sekolah, bobot, nilai akhir, status final.
**Dokumen:** jenis, nomor, tanggal terbit, penerbit, pejabat penanda tangan, versi, hash file.

## 4. Aturan teknis yang sudah ditetapkan plan

- Renderer: `spatie/laravel-pdf` dengan driver DOMPDF. Tidak boleh memakai Browsershot/Node di
  server produksi (shared hosting/cPanel).
- File disimpan di disk privat, diunduh lewat route ber-otorisasi, bukan URL publik.
- Nomor dokumen unik pada cakupan yang dipilih; penerbitan ulang membuat versi baru yang terlacak,
  bukan menimpa riwayat.
- Setiap penerbitan dan unduhan tercatat di audit trail.
- Penempatan `diajukan`, `ditolak`, atau `ditarik` tidak boleh menerima dokumen.
- Dokumen yang sudah terbit bersifat read-only; koreksi hanya lewat aksi terbit ulang.

## 5. Keputusan yang belum boleh ditebak

Area berikut sengaja belum diimplementasikan sampai sekolah menjawab checklist di atas:

1. Tata letak kop, logo, margin, dan font.
2. Format serta cakupan nomor surat.
3. Pejabat penanda tangan dan mekanisme tanda tangan.
4. Isi dan format QR/verifikasi.
5. Aturan versi saat terbit ulang dan data yang boleh dikoreksi.

## 6. Dampak setelah gerbang terbuka

1. Tambah migration `documents` dan `document_versions` (snapshot + hash).
2. Tambah enum jenis/status dokumen, service penomoran, policy otorisasi, dan route privat.
3. Tambah view PDF sesuai aset resmi, lalu smoke test render DOMPDF tanpa Node.
4. Tambah UI admin untuk terbit, terbit ulang, unduh, dan riwayat.
5. Jalankan `DocumentManagementTest` dan smoke test PDF sebelum commit `feat: tambah dokumen pkl`.
