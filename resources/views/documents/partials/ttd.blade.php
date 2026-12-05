<table class="ttd">
    <tr>
        <td class="kiri"></td>
        <td class="kanan">
            <p>{{ $snapshot['school']['city'] }}, {{ $snapshot['document']['issued_date'] }}</p>
            <p>{{ $snapshot['signer']['title'] }},</p>
            <div class="jarak"></div>
            <div class="nama"><p>{{ $snapshot['signer']['name'] }}</p></div>
            <p>NIP. {{ $snapshot['signer']['nip'] }}</p>
        </td>
    </tr>
</table>
