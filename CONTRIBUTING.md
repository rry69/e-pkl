# Contributing to e-PKL

Terima kasih telah tertarik berkontribusi pada e-PKL! / Thank you for your interest in contributing to e-PKL!

Dokumen ini memuat panduan kontribusi kode, pelaporan masalah, dan standar kualitas proyek. Proyek ini mengutamakan kode yang bersih, terdokumentasi, aman, dan mudah dirawat.

---

## Daftar Isi / Table of Contents

- [Kode Etik / Code of Conduct](#kode-etik--code-of-conduct)
- [Alur Kontribusi / How to Contribute](#alur-kontribusi--how-to-contribute)
    - [1. Melaporkan Bug](#1-melaporkan-bug)
    - [2. Mengajukan Fitur Baru](#2-mengajukan-fitur-baru)
    - [3. Mengirimkan Pull Request](#3-mengirimkan-pull-request)
- [Standar Koding / Coding Standards](#standar-koding--coding-standards)
    - [Backend (PHP / Laravel)](#backend-php--laravel)
    - [Frontend (React / TypeScript / Tailwind)](#frontend-react--typescript--tailwind)
- [Pesan Commit / Commit Messages](#pesan-commit--commit-messages)
- [Checklist Sebelum Kirim PR](#checklist-sebelum-kirim-pr)

---

## Kode Etik / Code of Conduct

Kami berkomitmen menciptakan lingkungan kolaborasi yang terbuka, inklusif, dan saling menghormati. Semua kontributor diharapkan:

- Berkomunikasi secara konstruktif dan profesional.
- Terbuka terhadap masukan dan kritik teknis.
- Menghargai perbedaan sudut pandang dan latar belakang sesama kontributor.

---

## Alur Kontribusi / How to Contribute

### 1. Melaporkan Bug

Sebelum membuka issue baru:

1. Pastikan bug belum pernah dilaporkan di [GitHub Issues](https://github.com/rry69/e-pkl/issues).
2. Sertakan informasi berikut:
    - Deskripsi ringkas masalah.
    - Langkah-langkah untuk mereproduksi bug (_steps to reproduce_).
    - Perilaku yang diharapkan vs perilaku aktual.
    - Tangkapan layar (_screenshot_) atau log error jika ada.
    - Versi PHP, Node.js, dan browser yang digunakan.

> **Pemberitahuan Keamanan:** Jangan melaporkan celah keamanan publik melalui GitHub Issues. Laporkan secara privat melalui [GitHub Security Advisories](https://github.com/rry69/e-pkl/security/advisories).

### 2. Mengajukan Fitur Baru

Untuk perubahan arsitektur atau fitur baru berskala besar:

- Buka issue bertipe _Feature Request_ terlebih dahulu agar dapat didiskusikan bersama tim pengembang sebelum Anda menginvestasikan waktu untuk menulis kode.

### 3. Mengirimkan Pull Request

1. **Fork** repositori ini ke akun GitHub Anda.
2. **Clone** hasil fork ke komputer lokal:
    ```bash
    git clone https://github.com/<username>/e-pkl.git
    cd e-pkl
    ```
3. **Buat branch baru** dari `main` dengan nama deskriptif:
    ```bash
    # Fitur baru
    git checkout -b feat/nama-fitur

    # Perbaikan bug
    git checkout -b fix/deskripsi-perbaikan

    # Dokumentasi
    git checkout -b docs/perubahan-dokumen
    ```
4. **Siapkan environment lokal**:
    ```bash
    composer install
    npm install
    cp .env.example .env
    php artisan key:generate
    php artisan migrate --seed
    ```
5. Lakukan perubahan kode secara terarah dan terfokus. Hindari menggabungkan beberapa tugas yang tidak berhubungan dalam satu PR.
6. Pastikan seluruh pengujian dan pemeriksaan statis lolos (lihat bagian [Checklist](#checklist-sebelum-kirim-pr)).
7. Commit perubahan dan push branch ke fork Anda:
    ```bash
    git push origin feat/nama-fitur
    ```
8. Buka **Pull Request** ke branch `main` di repositori `rry69/e-pkl`. Jelaskan tujuan perubahan, solusi teknis yang dipilih, dan pengujian yang sudah dilakukan.

---

## Standar Koding / Coding Standards

### Backend (PHP / Laravel)

- Ikuti standar PSR-12 dan panduan resmi Laravel.
- Gunakan **Laravel Pint** untuk memformat kode:
    ```bash
    ./vendor/bin/pint
    ```
- Validasi seluruh input melalui **Form Request**, bukan langsung di Controller.
- Otorisasi akses menggunakan **Spatie Permission** dan Laravel Policy / Gate.
- Jangan melakukan query langsung di dalam loop (hindari masalah _N+1 query_).
- Setiap fungsionalitas baru wajib dilengkapi dengan **Feature Test** (menggunakan Pest / PHPUnit):
    ```bash
    php artisan test
    ```

### Frontend (React / TypeScript / Tailwind)

- Gunakan **TypeScript strictly typed** — hindari tipe `any` tanpa alasan teknis yang kuat.
- Pastikan tidak ada type error:
    ```bash
    npx tsc --noEmit
    ```
- Gunakan Tailwind CSS v4 dengan semantic token yang konsisten dengan tema desain (`anti-slop`).
- Pastikan komponen mendukung responsivitas perangkat bergerak (_mobile-first_) dan aksesibilitas (label ARIA, keyboard navigation).
- Tangani state pemuatan (_loading_), error, dan data kosong (_empty state_) pada setiap tampilan asinkron.

---

## Pesan Commit / Commit Messages

Gunakan format [Conventional Commits](https://www.conventionalcommits.org/):

```text
<tipe>(<lingkup opsional>): <deskripsi ringkas>

[penjelasan opsional mengenai latar belakang dan dampak perubahan]
```

Contoh:

- `feat(attendance): tambah validasi radius geolokasi toleransi GPS`
- `fix(auth): tangani akun non-aktif tanpa membocorkan status pengguna`
- `docs(readme): perbarui panduan instalasi lokal`
- `refactor(penilaian): sederhanakan kalkulasi bobot nilai akhir`
- `test(error-page): tambah pengujian respons JSON pada halaman error`

---

## Checklist Sebelum Kirim PR

Sebelum mengirimkan PR, pastikan langkah-langkah berikut sudah dijalankan dan lolos di lokal Anda:

- [ ] Menjalankan test suite: `php artisan test`
- [ ] Memeriksa tipe TypeScript: `npx tsc --noEmit`
- [ ] Memformat kode PHP: `./vendor/bin/pint`
- [ ] Memastikan build frontend berhasil: `npm run build`
- [ ] Menguji fitur langsung di browser pada mode desktop dan mobile
- [ ] Tidak menyertakan kredensial, API key, atau file konfigurasi pribadi (`.env`)
- [ ] Menambahkan pengujian otomatis baru jika menambahkan fitur baru atau memperbaiki bug
