<table class="kv">
    <tr>
        <td class="label">Nama</td><td class="titik">:</td>
        <td>{{ $snapshot['student']['name'] }}</td>
    </tr>
    <tr>
        <td class="label">NISN</td><td class="titik">:</td>
        <td>{{ $snapshot['student']['nisn'] }}</td>
    </tr>
    <tr>
        <td class="label">NIS</td><td class="titik">:</td>
        <td>{{ $snapshot['student']['nis'] }}</td>
    </tr>
    <tr>
        <td class="label">Kelas</td><td class="titik">:</td>
        <td>{{ $snapshot['student']['classroom'] }}</td>
    </tr>
    <tr>
        <td class="label">Jurusan / Kompetensi Keahlian</td><td class="titik">:</td>
        <td>{{ $snapshot['student']['major'] }}</td>
    </tr>
    <tr>
        <td class="label">Tahun Ajaran</td><td class="titik">:</td>
        <td>{{ $snapshot['student']['academic_year'] }}</td>
    </tr>
</table>
