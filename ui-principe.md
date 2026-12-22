Modern UI Design Principles
Berikut versi yang lebih luas dengan format seperti daftar awalmu. Setiap poin dibuat sebagai aturan desain praktis yang bisa langsung dijadikan pedoman saat membangun UI.

1. Spacing & Layout
1. Gunakan spasi daripada garis pembatas: Ganti garis antargrup dengan jarak kosong agar elemen terasa terorganisasi secara alami.

1. Terapkan spacing hierarchy: Gunakan jarak berbeda berdasarkan hubungan antar elemen. Contohnya 8 px untuk elemen berdekatan, 16 px untuk elemen terkait, dan 24–32 px untuk kelompok berbeda.

1. Jangan menyamakan semua jarak: Elemen yang memiliki hubungan erat harus lebih dekat daripada elemen yang tidak berkaitan.

1. Gunakan whitespace sebagai elemen desain: Ruang kosong bukan ruang yang terbuang, melainkan alat untuk memberikan fokus dan meningkatkan keterbacaan.

1. Sejajarkan elemen yang saling berhubungan: Gunakan alignment horizontal dan vertikal untuk membentuk kelompok visual tanpa membutuhkan border.

1. Hindari container berlapis: Jangan menempatkan card di dalam card secara berlebihan. Gunakan satu container utama dan atur hierarki menggunakan spacing.

1. Gunakan konsistensi padding: Terapkan padding yang seragam pada komponen dengan fungsi dan tingkat hierarki yang sama.

1. Jangan memenuhi seluruh ruang: Biarkan konten memiliki ruang bernapas agar interface tidak terasa padat.
1. Border & Divider
1. Gunakan satu pemisah per level: Hindari menggabungkan border card dengan divider setiap baris karena menghasilkan garis ganda.

1. Prioritaskan background shift: Gunakan perbedaan warna permukaan untuk membedakan kelompok elemen daripada selalu mengandalkan border.

1. Turunkan opasitas garis: Jika divider diperlukan, gunakan opacity sekitar 6–8% agar tidak mendominasi tampilan.

1. Gunakan inset row dividers: Mulai garis pemisah dari posisi teks, bukan dari ikon, sehingga ikon terlihat sebagai satu kolom yang utuh.

1. Hindari vertical divider pada tabel: Gunakan alignment dan whitespace untuk memisahkan kolom secara visual.

1. Simpan border untuk status interaksi: Gunakan border khusus pada elemen yang sedang focus, selected, atau mengalami error.

1. Input wajib memiliki border: Berbeda dari card, input harus memiliki batas visual yang jelas dengan kontras memadai, minimal 3:1 terhadap warna sekitarnya.

1. Jangan menggunakan border sebagai dekorasi: Setiap garis harus memiliki tujuan yang jelas, bukan sekadar membuat komponen terlihat lebih terstruktur.

1. Hindari double border: Pastikan dua komponen yang bersebelahan tidak menghasilkan garis yang terlihat lebih tebal akibat border yang bertumpuk.

1. Gunakan partial border: Jika hanya satu sisi yang diperlukan untuk memberikan petunjuk visual, jangan membuat border mengelilingi seluruh komponen.
1. Color & Background
1. Gunakan warna untuk membangun hierarki: Bedakan background, surface, elevated surface, dan accent berdasarkan fungsi masing-masing.

1. Batasi jumlah warna dominan: Gunakan palet warna yang terkontrol agar interface tidak terlihat terlalu ramai.

1. Gunakan accent color secara selektif: Warna utama sebaiknya hanya digunakan untuk aksi penting, elemen aktif, dan informasi yang membutuhkan perhatian.

1. Jangan menggunakan warna yang terlalu kontras tanpa alasan: Kontras ekstrem dapat membuat elemen kecil lebih menonjol daripada konten utama.

1. Gunakan muted color untuk informasi sekunder: Metadata dan deskripsi tambahan sebaiknya memiliki intensitas visual lebih rendah daripada informasi utama.

1. Jangan mengandalkan warna sebagai satu-satunya indikator: Gunakan teks, ikon, atau bentuk tambahan untuk membedakan status.

1. Gunakan semantic color secara konsisten: Merah untuk error, hijau untuk success, kuning untuk warning, dan biru untuk informational.

1. Hindari terlalu banyak warna background: Tidak semua komponen membutuhkan warna permukaan berbeda. Gunakan variasi secukupnya untuk menunjukkan hierarki.

1. Gunakan tonal contrast: Perbedaan tone yang halus sering kali cukup untuk membedakan dua permukaan tanpa menambahkan border.

1. Jangan menggunakan shadow dan border secara berlebihan: Keduanya sering memiliki fungsi visual yang sama sehingga tidak selalu perlu digunakan bersamaan.
1. Typography
1. Gunakan typography sebagai alat hierarki: Bedakan informasi melalui ukuran, ketebalan, dan warna teks sebelum menambahkan elemen dekoratif.

1. Batasi penggunaan font weight: Gunakan beberapa variasi utama seperti Regular, Medium, Semibold, dan Bold.

1. Jangan membuat semua teks bold: Gunakan font weight yang lebih tebal hanya untuk informasi yang memang membutuhkan penekanan.

1. Gunakan ukuran teks secara proporsional: Heading, body, caption, dan metadata harus memiliki ukuran yang mencerminkan tingkat kepentingannya.

1. Jaga konsistensi line-height: Gunakan line-height yang nyaman agar teks mudah dibaca dan tidak terlihat terlalu rapat.

1. Hindari terlalu banyak uppercase: Gunakan uppercase hanya untuk label pendek, kategori, atau metadata tertentu.

1. Gunakan muted text secara bijak: Teks sekunder boleh lebih redup, tetapi tetap harus memiliki kontras yang memadai.

1. Jangan menggunakan terlalu banyak variasi font: Konsistensi tipografi lebih penting daripada variasi yang tidak diperlukan.

1. Gunakan tabular numerals: Angka pada tabel dan dashboard sebaiknya menggunakan angka dengan lebar karakter konsisten agar mudah dibandingkan.
1. Component Design
1. Pertahankan visual consistency: Button, input, dropdown, badge, dan card harus terasa berasal dari satu design system.

1. Jangan membuat setiap elemen terlihat seperti card: Gunakan container hanya ketika benar-benar diperlukan untuk mengelompokkan konten.

1. Gunakan border radius secara konsisten: Tetapkan skala radius untuk button, input, card, modal, dan komponen lainnya.

1. Jangan menggunakan radius berlebihan: Radius yang terlalu besar pada semua elemen dapat membuat interface terlihat tidak proporsional.

1. Gunakan padding berdasarkan ukuran komponen: Komponen kecil tidak membutuhkan padding sebesar panel atau container besar.

1. Standarkan tinggi komponen: Button, input, dan dropdown yang memiliki fungsi serupa sebaiknya memiliki tinggi yang konsisten.

1. Gunakan ikon dengan satu gaya visual: Hindari mencampurkan outline, filled, dan duotone tanpa alasan yang jelas.

1. Jangan menggunakan ikon hanya sebagai dekorasi: Setiap ikon harus membantu menjelaskan fungsi atau memberikan informasi tambahan.

1. Hindari penggunaan badge berlebihan: Jangan menjadikan setiap informasi sebagai badge karena akan mengurangi nilai penekanan visualnya.
1. Interaction & States
1. Bedakan setiap interaction state: Default, hover, focus, selected, active, disabled, error, dan success harus memiliki visual treatment yang jelas.

1. Gunakan hover yang subtil: Perubahan background atau opacity biasanya cukup untuk memberikan feedback ketika pointer diarahkan ke elemen.

1. Jangan menghilangkan focus indicator: Pengguna keyboard harus dapat mengetahui elemen mana yang sedang mendapatkan fokus.

1. Gunakan selected state yang jelas: Elemen terpilih harus mudah dikenali melalui background, border, atau indikator visual lainnya.

1. Jangan hanya mengandalkan perubahan warna pada selected state: Tambahkan indikator lain jika perbedaan warnanya terlalu halus.

1. Berikan feedback setelah interaksi: Gunakan loading indicator, toast, atau perubahan status untuk menginformasikan hasil tindakan pengguna.

1. Gunakan animasi untuk menjelaskan perubahan: Animasi harus membantu memahami transisi, bukan sekadar mempercantik tampilan.

1. Jaga konsistensi durasi animasi: Gunakan durasi yang relatif singkat dan konsisten untuk interaksi sederhana.

1. Hindari animasi berlebihan: Jangan menganimasikan setiap elemen karena dapat mengganggu fokus pengguna.
1. Form & Input
1. Jangan menggunakan placeholder sebagai pengganti label: Label harus tetap terlihat meskipun pengguna sudah mengisi input.

1. Tempatkan helper text dekat dengan input: Informasi tambahan harus mudah ditemukan tanpa membuat pengguna mencari penjelasan di tempat lain.

1. Gunakan error message yang spesifik: Jelaskan kesalahan dan cara memperbaikinya daripada hanya menampilkan pesan seperti "Invalid input".

1. Gunakan input height yang konsisten: Text input, select, dan date picker sebaiknya memiliki tinggi yang seragam.

1. Bedakan disabled dan readonly: Keduanya memiliki fungsi berbeda sehingga tidak seharusnya menggunakan visual treatment yang identik tanpa pertimbangan.

1. Jangan menggunakan border input terlalu samar: Input harus mudah dikenali sebagai elemen interaktif.

1. Tempatkan validasi dekat dengan input: Jangan menampilkan error di bagian halaman yang jauh dari field terkait.

1. Jangan mengandalkan warna untuk error state: Tambahkan pesan kesalahan atau ikon agar informasi tetap jelas.
1. Table & Data Display
1. Gunakan horizontal divider saja: Hindari garis vertikal yang membuat tabel terlihat seperti spreadsheet tradisional.

1. Gunakan alignment untuk membedakan kolom: Teks rata kiri, angka rata kanan, dan aksi konsisten di sisi kanan.

1. Gunakan zebra striping hanya jika diperlukan: Jangan otomatis memberikan background berbeda pada setiap baris jika whitespace sudah cukup.

1. Buat header tabel lebih subtle: Gunakan warna sekunder dan font weight medium agar header tidak bersaing dengan data.

1. Prioritaskan keterbacaan angka: Gunakan tabular numerals dan alignment yang konsisten.

1. Jangan membungkus setiap data dalam card: Tabel sederhana sering kali lebih mudah dibaca tanpa container tambahan.

1. Gunakan status badge secara selektif: Status seperti Active, Pending, dan Failed dapat menggunakan badge, tetapi jangan menjadikan semua kolom sebagai badge.

1. Gunakan row hover secara subtil: Background shift ringan cukup untuk menunjukkan baris yang sedang diarahkan pointer.

1. Jangan menampilkan semua informasi sekaligus: Prioritaskan data utama dan gunakan expandable row atau detail view untuk informasi tambahan.
1. Card & Container
1. Setiap card harus memiliki tujuan: Jangan membuat card hanya untuk membungkus konten yang sebenarnya sudah cukup jelas tanpa container.

1. Hindari card di dalam card: Gunakan spacing atau background shift untuk mengelompokkan informasi di dalam satu card.

1. Gunakan shadow hanya untuk elevation: Shadow harus menunjukkan kedalaman atau posisi elemen, bukan menjadi dekorasi.

1. Jangan menggabungkan shadow, border, dan background kontras secara berlebihan: Pilih treatment yang paling sesuai dengan kebutuhan visual.

1. Gunakan card padding secara konsisten: Card dengan tingkat hierarki yang sama harus memiliki padding seragam.

1. Jangan membuat semua card memiliki ukuran yang sama jika kontennya berbeda: Biarkan kebutuhan konten menentukan proporsi layout.

1. Gunakan background transparan jika memungkinkan: Tidak semua kelompok informasi membutuhkan permukaan dengan warna solid.
1. Navigation & Information Architecture
1. Buat navigasi mudah dipindai: Gunakan label yang singkat, jelas, dan familiar.

1. Bedakan active navigation secara jelas: Gunakan background shift, accent indicator, atau kombinasi keduanya.

1. Jangan menampilkan terlalu banyak item navigasi: Kelompokkan menu berdasarkan fungsi dan prioritaskan fitur yang paling sering digunakan.

1. Gunakan ikon dan label secara konsisten: Jangan mengubah pola navigasi tanpa alasan yang jelas.

1. Hindari terlalu banyak submenu: Struktur navigasi yang terlalu dalam membuat pengguna kesulitan menemukan fitur.

1. Gunakan progressive disclosure: Tampilkan informasi dan kontrol tambahan hanya ketika dibutuhkan.

1. Pertahankan konsistensi navigasi antarhalaman: Posisi dan perilaku navigasi harus dapat diprediksi.
1. Responsive Design
1. Jangan hanya mengecilkan layout desktop: Mobile membutuhkan penyesuaian struktur, bukan sekadar ukuran elemen.

1. Prioritaskan informasi penting pada layar kecil: Sembunyikan atau pindahkan informasi sekunder jika ruang terbatas.

1. Ubah layout horizontal menjadi vertikal jika diperlukan: Jangan memaksakan banyak kolom pada layar sempit.

1. Gunakan touch target yang memadai: Target interaksi idealnya sekitar 44 × 44 px untuk kenyamanan pengguna mobile.

1. Hindari horizontal scrolling tanpa alasan: Jika diperlukan, berikan petunjuk bahwa konten dapat digeser.

1. Jaga konsistensi spacing pada semua breakpoint: Sesuaikan ukuran spacing berdasarkan kebutuhan layout tanpa menghilangkan hierarki.
1. Accessibility & Usability
1. Jaga kontras teks: Gunakan minimal 4.5:1 untuk teks normal dan 3:1 untuk teks besar berdasarkan WCAG.

1. Pastikan elemen interaktif memiliki focus state: Semua fungsi penting harus dapat digunakan melalui keyboard.

1. Jangan mengandalkan warna saja: Gunakan ikon, teks, atau bentuk untuk menyampaikan status.

1. Gunakan label yang jelas: Nama tombol dan kontrol harus menjelaskan tindakan yang akan dilakukan.

1. Hormati prefers-reduced-motion: Kurangi animasi bagi pengguna yang memilih mengurangi gerakan.

1. Jangan mengorbankan usability demi minimalisme: Elemen penting tidak boleh dihilangkan hanya untuk membuat tampilan terlihat bersih.

1. Pastikan informasi sekunder tetap terbaca: Muted bukan berarti hampir tidak terlihat.

1. Design for scanning, not just viewing: Susun informasi agar pengguna dapat menemukan hal penting dengan cepat tanpa membaca seluruh halaman.
1. Visual Noise & Design Philosophy
1. Every visual element must earn its place: Setiap border, shadow, ikon, background, dan dekorasi harus memiliki alasan keberadaan.

1. Prefer grouping over separation: Lebih baik mengelompokkan elemen yang berkaitan daripada memisahkan semuanya menggunakan garis.

1. Prefer contrast over decoration: Gunakan perbedaan ukuran, warna, weight, dan spacing sebelum menambahkan ornamen.

1. One dominant element per section: Setiap section sebaiknya memiliki satu fokus visual utama.

1. Reduce competing visual signals: Jangan membuat terlalu banyak elemen terlihat penting secara bersamaan.

1. Consistency beats creativity in foundational components: Konsistensi lebih penting daripada eksperimen visual pada komponen dasar.

1. Clarity over density: Jangan memaksakan terlalu banyak informasi dalam satu area hanya demi efisiensi ruang.

1. Function over aesthetics: Jangan mengorbankan kemudahan penggunaan demi tampilan yang minimalis.

1. Less visual noise, more meaningful hierarchy: Kurangi elemen yang tidak diperlukan agar informasi penting lebih menonjol.

1. Minimalism is intentional reduction: Minimalisme bukan menghilangkan sebanyak mungkin elemen, tetapi mempertahankan hanya elemen yang benar-benar dibutuhkan.

Prinsip utama yang menyatukan semuanya:

UI yang baik tidak membutuhkan banyak garis untuk terlihat terstruktur, banyak warna untuk terlihat menarik, atau banyak card untuk terlihat profesional.

Gunakan spacing untuk grouping, contrast untuk hierarchy, typography untuk emphasis, dan interaction state untuk feedback. Setiap elemen visual harus punya fungsi.
