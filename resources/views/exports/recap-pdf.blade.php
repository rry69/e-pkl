<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Rekap PKL</title>
<style>
    @page { margin: 14mm 12mm 16mm 12mm; @bottom-right { content: "Halaman " counter(page) " dari " counter(pages); font-size: 8pt; color: #555; } }
    body { font-family: "DejaVu Sans", sans-serif; font-size: 9pt; color: #222; }
    h1 { font-size: 16pt; margin: 0 0 8pt 0; }
    .meta { margin: 0 0 14pt 0; font-size: 9pt; }
    .meta td { padding: 1pt 10pt 1pt 0; vertical-align: top; }
    h2 { font-size: 12pt; margin: 14pt 0 6pt 0; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th, table.data td { border: 0.5pt solid #bbb; padding: 3pt 4pt; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
    table.data th { background: #f0f0f0; }
    .summary { margin-top: 6pt; font-size: 9pt; }
    .empty { border: 0.5pt solid #bbb; padding: 6pt; background: #f7f7f7; }
    .page-break { page-break-before: always; }
</style>
</head>
<body>
    <h1>Rekap PKL</h1>
    <table class="meta">
        <tr><td><strong>Periode</strong></td><td>{{ $period }}</td></tr>
        <tr><td><strong>Filter</strong></td><td>{{ $filter }}</td></tr>
        <tr><td><strong>Dicetak</strong></td><td>{{ $printed_at }} WIB</td></tr>
    </table>

    @if ($attendance !== null)
        <h2>Absensi</h2>
        @if ($attendance['rows'] === [])
            <p class="empty">Tidak ada data absensi pada filter ini.</p>
        @else
            <table class="data">
                <thead>
                    <tr>
                        @foreach ($attendance_headings as $heading)
                            <th>{{ $heading }}</th>
                        @endforeach
                    </tr>
                </thead>
                <tbody>
                    @foreach ($attendance['rows'] as $row)
                        <tr>
                            @foreach ($row as $cell)
                                <td>{{ $cell === null || $cell === '' ? '-' : $cell }}</td>
                            @endforeach
                        </tr>
                    @endforeach
                </tbody>
            </table>
            <p class="summary">
                @foreach ($attendance_summary as $line)
                    {{ $line }}<br>
                @endforeach
            </p>
        @endif
    @endif

    @if ($journals !== null)
        <div class="{{ $attendance !== null ? 'page-break' : '' }}">
            <h2>Jurnal</h2>
            @if ($journals['rows'] === [])
                <p class="empty">Tidak ada data jurnal pada filter ini.</p>
            @else
                <table class="data">
                    <thead>
                        <tr>
                            @foreach ($journal_headings as $heading)
                                <th>{{ $heading }}</th>
                            @endforeach
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($journals['rows'] as $row)
                            <tr>
                                @foreach ($row as $cell)
                                    <td>{{ $cell === null || $cell === '' ? '-' : $cell }}</td>
                                @endforeach
                            </tr>
                        @endforeach
                    </tbody>
                </table>
                <p class="summary">
                    @foreach ($journal_summary as $line)
                        {{ $line }}<br>
                    @endforeach
                </p>
            @endif
        </div>
    @endif
</body>
</html>
