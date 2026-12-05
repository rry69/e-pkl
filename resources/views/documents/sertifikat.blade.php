<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: 'times new roman', times, serif; color: #000; font-size: 12pt; line-height: 1.4; }
        p { margin: 0; }
        table.bingkai { width: 100%; border-collapse: collapse; border: double 3pt #000; }
        table.bingkai > tr > td { padding: 16px 28px; }
        .tengah { text-align: center; }
        .sekolah { font-size: 14pt; font-weight: bold; margin-bottom: 10px; }
        .judul { font-size: 30pt; font-weight: bold; letter-spacing: 4px; margin-bottom: 2px; }
        .subjudul { font-size: 15pt; font-weight: bold; margin-bottom: 12px; }
        .nomor { font-size: 11pt; margin-bottom: 16px; }
        .diberikan { margin-bottom: 6px; }
        .nama { font-size: 20pt; font-weight: bold; text-decoration: underline; margin-bottom: 8px; }
        .identitas { font-size: 11pt; margin-bottom: 12px; }
        .isi { margin-bottom: 12px; }
        table.nilai { border-collapse: collapse; width: 52%; margin: 0 auto 14px auto; }
        table.nilai td { padding: 2px 4px; vertical-align: top; }
        table.nilai td.label { width: 45%; }
        table.nilai td.titik { width: 5%; }
        table.nilai tr.akhir td { font-weight: bold; }
        table.ttd { width: 100%; border-collapse: collapse; }
        table.ttd td { vertical-align: top; }
        table.ttd td.kiri { width: 55%; }
        table.ttd td.kanan { width: 45%; text-align: center; }
        table.ttd p { margin-bottom: 2px; }
        .ttd .jarak { height: 48px; }
        .ttd .nama-ttd { font-weight: bold; text-decoration: underline; margin-bottom: 0; }
    </style>
</head>
<body>
    <table class="bingkai">
        <tr>
            <td>
                <p class="tengah sekolah">{{ $snapshot['school']['name'] }}</p>
                <p class="tengah judul">SERTIFIKAT</p>
                <p class="tengah subjudul">PRAKTIK KERJA LAPANGAN (PKL)</p>
                <p class="tengah nomor">Nomor: {{ $snapshot['document']['number'] }}</p>

                <p class="tengah diberikan">Diberikan kepada:</p>
                <p class="tengah nama">{{ $snapshot['student']['name'] }}</p>
                <p class="tengah identitas">NISN {{ $snapshot['student']['nisn'] }} | NIS {{ $snapshot['student']['nis'] }} | Kelas {{ $snapshot['student']['classroom'] }} | Jurusan {{ $snapshot['student']['major'] }}</p>

                <p class="tengah isi">Telah menyelesaikan Praktik Kerja Lapangan di {{ $snapshot['placement']['place_name'] }}, {{ $snapshot['placement']['place_address'] }}, pada tanggal {{ $snapshot['placement']['start_date'] }} sampai dengan {{ $snapshot['placement']['end_date'] }}, Tahun Ajaran {{ $snapshot['student']['academic_year'] }}.</p>

                <table class="nilai">
                    <tr>
                        <td class="label">Nilai Lapangan</td><td class="titik">:</td>
                        <td>{{ $snapshot['assessment']['field_score'] }} (bobot {{ $snapshot['assessment']['field_weight'] }}%)</td>
                    </tr>
                    <tr>
                        <td class="label">Nilai Sekolah</td><td class="titik">:</td>
                        <td>{{ $snapshot['assessment']['school_score'] }} (bobot {{ $snapshot['assessment']['school_weight'] }}%)</td>
                    </tr>
                    <tr class="akhir">
                        <td class="label">Nilai Akhir</td><td class="titik">:</td>
                        <td>{{ $snapshot['assessment']['final_score'] }}</td>
                    </tr>
                    <tr>
                        <td class="label">Status Final</td><td class="titik">:</td>
                        <td>{{ $snapshot['assessment']['final_status'] }}</td>
                    </tr>
                </table>

                <table class="ttd">
                    <tr>
                        <td class="kiri"></td>
                        <td class="kanan">
                            <p>{{ $snapshot['school']['city'] }}, {{ $snapshot['document']['issued_date'] }}</p>
                            <p>{{ $snapshot['signer']['title'] }},</p>
                            <div class="jarak"></div>
                            <p class="nama-ttd">{{ $snapshot['signer']['name'] }}</p>
                            <p>NIP. {{ $snapshot['signer']['nip'] }}</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
