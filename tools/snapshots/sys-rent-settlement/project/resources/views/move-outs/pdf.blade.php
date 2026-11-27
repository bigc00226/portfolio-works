<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<style>
    @font-face { font-family: 'BIZ UDPGothic'; src: url('{{ storage_path('fonts/BIZUDPGothic-Regular.ttf') }}') format('truetype'); }
    @font-face { font-family: 'BIZ UDPGothic'; font-weight: bold; src: url('{{ storage_path('fonts/BIZUDPGothic-Bold.ttf') }}') format('truetype'); }
    @page { margin: 16mm 15mm; }
    body { font-family: 'BIZ UDPGothic'; font-size: 9.5pt; color: #222; }
    h1 { font-size: 18pt; text-align: center; letter-spacing: 6pt; margin: 6mm 0 6mm; }
    .from { position: absolute; top: 0; right: 0; text-align: right; font-size: 8.5pt; line-height: 1.6; }
    .to { font-size: 13pt; border-bottom: 1px solid #222; padding-bottom: 1mm; width: 80mm; }
    table { width: 100%; border-collapse: collapse; margin-top: 4mm; }
    th, td { border: 1px solid #9aa3ad; padding: 1.4mm 2mm; }
    th { background: #eef1f5; font-weight: bold; text-align: left; }
    .num { text-align: right; white-space: nowrap; }
    .calc { width: 60%; margin-left: 40%; }
    .total th, .total td { font-size: 12pt; font-weight: bold; background: #fff6d8; }
    .charge th, .charge td { background: #fde3e0; }
    .note { font-size: 7.5pt; color: #555; margin-top: 6mm; line-height: 1.7; }
</style>
</head>
<body>
    <div class="from">発行日 {{ \Carbon\CarbonImmutable::parse($today)->isoFormat('YYYY年M月D日') }}<br>サンプル住宅管理<br>サンプル市北町 1-1</div>
    <h1>敷金精算書</h1>
    <p class="to">{{ $m->lease->tenant->name }} 様</p>
    <table>
        <tr><th>物件</th><td>{{ $m->lease->room->property->name }} {{ $m->lease->room->number }}（{{ $m->lease->room->property->address }}）</td><th>契約番号</th><td>{{ $m->lease->code }}</td></tr>
        <tr><th>入居日</th><td>{{ $m->lease->starts_on->isoFormat('YYYY年M月D日') }}</td><th>退去日</th><td>{{ $m->moves_out_on->isoFormat('YYYY年M月D日') }}</td></tr>
    </table>
    <table>
        <tr><th>部位</th><th>場所と状態</th><th>原因</th><th class="num">工事費（税抜）</th><th class="num">ご負担</th></tr>
        @foreach ($s->lines as $l)
            <tr>
                <td>{{ $l['item']->partLabel() }}</td>
                <td>{{ $l['item']->detail }}</td>
                <td>{{ $l['item']->causeLabel() }}@if ($l['months'] !== null)（経過 {{ $l['months'] }} か月 / {{ $l['life'] }} 年）@endif</td>
                <td class="num">{{ number_format($l['item']->cost) }} 円</td>
                <td class="num">{{ number_format($l['amount']) }} 円</td>
            </tr>
        @endforeach
    </table>
    <table class="calc">
        <tr><th>敷金</th><td class="num">{{ number_format($s->deposit) }} 円</td></tr>
        <tr><th>退去月の家賃の返金（{{ $s->rent['days'] }} / {{ $s->rent['base'] }} 日分との差額）</th><td class="num">{{ number_format($s->rentRefund) }} 円</td></tr>
        <tr><th>原状回復のご負担（税抜）</th><td class="num">{{ number_format($s->subtotal) }} 円</td></tr>
        <tr><th>消費税（10%）</th><td class="num">{{ number_format($s->tax) }} 円</td></tr>
        @include('move-outs._balance')
    </table>
    <p class="note">
        原状回復のご負担は、国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」の考え方によります。<br>
        経年劣化・通常の使用による損耗は貸主の負担です。<br>
        故意・過失による損耗は、部位の耐用年数（クロス 6 年など）と経過した月数に応じてご負担を減らしています（耐用年数を過ぎた部位は 1 円）。<br>
        家賃・共益費は非課税、工事費には消費税 10% がかかります。
    </p>
</body>
</html>
