<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    @include('documents.partials.letter-styles')
</head>
<body>
    @include('documents.partials.kop')

    <p class="judul">SURAT PENGANTAR</p>
    <table class="kv">
        <tr>
            <td class="label" style="width: 18%;">Nomor</td><td class="titik" style="width: 4%;">:</td>
            <td>{{ $snapshot['document']['number'] }}</td>
        </tr>
        <tr>
            <td class="label">Perihal</td><td class="titik">:</td>
            <td>Pengantar Praktik Kerja Lapangan (PKL)</td>
        </tr>
    </table>

    <p style="margin-bottom: 2px;">Kepada Yth.</p>
    <p style="margin-bottom: 2px;">Pimpinan {{ $snapshot['placement']['place_name'] }}</p>
    <p style="margin-bottom: 14px;">di {{ $snapshot['placement']['place_address'] }}</p>

    <p>Dengan hormat, dalam rangka pelaksanaan Praktik Kerja Lapangan (PKL) bagi peserta didik {{ $snapshot['school']['name'] }} Tahun Ajaran {{ $snapshot['student']['academic_year'] }}, kami bermaksud menempatkan peserta didik berikut:</p>

    @include('documents.partials.biodata')

    <p>Sehubungan dengan hal tersebut, kami mohon kesediaan Bapak/Ibu untuk menerima peserta didik di atas untuk melaksanakan PKL di {{ $snapshot['placement']['place_name'] }}, {{ $snapshot['placement']['place_address'] }}, terhitung mulai tanggal {{ $snapshot['placement']['start_date'] }} sampai dengan {{ $snapshot['placement']['end_date'] }}. Selama melaksanakan PKL, peserta didik dibimbing oleh guru pembimbing sekolah, {{ $snapshot['placement']['teacher_name'] }}, dan pembimbing lapangan dari instansi Bapak/Ibu, {{ $snapshot['placement']['supervisor_name'] }}.</p>

    <p>Demikian surat pengantar ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>

    @include('documents.partials.ttd')
</body>
</html>
