<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    @include('documents.partials.letter-styles')
</head>
<body>
    @include('documents.partials.kop')

    <p class="judul">SURAT KETERANGAN</p>
    <p class="nomor-tengah">Nomor: {{ $snapshot['document']['number'] }}</p>

    <p>Yang bertanda tangan di bawah ini, Kepala {{ $snapshot['school']['name'] }}, menerangkan bahwa:</p>

    @include('documents.partials.biodata')

    <p>Peserta didik tersebut telah menyelesaikan Praktik Kerja Lapangan (PKL) di {{ $snapshot['placement']['place_name'] }}, {{ $snapshot['placement']['place_address'] }}, terhitung mulai tanggal {{ $snapshot['placement']['start_date'] }} sampai dengan {{ $snapshot['placement']['end_date'] }}, dengan guru pembimbing sekolah {{ $snapshot['placement']['teacher_name'] }} dan pembimbing lapangan {{ $snapshot['placement']['supervisor_name'] }}.</p>

    <p>Surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.</p>

    @include('documents.partials.ttd')
</body>
</html>
