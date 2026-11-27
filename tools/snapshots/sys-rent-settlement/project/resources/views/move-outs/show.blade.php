@extends('layouts.app')

@section('title', $m->lease->room->property->name.' '.$m->lease->room->number)

@section('content')
    <p class="crumb"><a href="{{ route('move-outs.index') }}">退去一覧</a> › {{ $m->lease->code }}</p>
    <h1>{{ $m->lease->room->property->name }} {{ $m->lease->room->number }} <small>{{ $m->lease->room->layout }}・{{ $m->lease->room->area }} ㎡</small></h1>
    <dl class="facts">
        <div><dt>入居者</dt><dd class="tenant">{{ $m->lease->tenant->name }} 様</dd></div>
        <div><dt>入居 〜 退去</dt><dd>{{ $m->lease->starts_on->isoFormat('YYYY/MM/DD') }} 〜 {{ $m->moves_out_on->isoFormat('YYYY/MM/DD') }}</dd></div>
        <div><dt>家賃 ＋ 共益費</dt><dd>{{ number_format($m->lease->rent) }} 円 ＋ {{ number_format($m->lease->common_fee) }} 円</dd></div>
        <div><dt>敷金</dt><dd>{{ number_format($m->lease->deposit) }} 円</dd></div>
        <div><dt>日割り</dt><dd>{{ $m->lease->proration === 'thirty' ? '30 日で割る' : '月の実日数で割る' }}</dd></div>
    </dl>

    <section class="card">
        <h2>原状回復（部位ごと・工事費は税抜）</h2>
        <table class="items">
            <thead>
                <tr><th>部位</th><th>場所と状態</th><th>原因</th><th class="num">工事費</th><th>経過 / 耐用年数</th><th class="num">借主負担</th></tr>
            </thead>
            <tbody>
                @forelse ($s->lines as $l)
                    <tr class="c-{{ $l['item']->cause }}">
                        <td>{{ $l['item']->partLabel() }}</td>
                        <td>{{ $l['item']->detail }}</td>
                        <td><span class="cause">{{ $l['item']->causeLabel() }}</span></td>
                        <td class="num">{{ number_format($l['item']->cost) }}</td>
                        <td class="life">
                            @if ($l['months'] !== null)
                                {{ $l['months'] }} か月 / {{ $l['life'] }} 年（残り {{ round($l['ratio'] * 100, 1) }}%）
                            @elseif ($l['item']->cause === 'wear')
                                貸主の負担
                            @else
                                経過年数を考慮しない
                            @endif
                        </td>
                        <td class="num amt">{{ number_format($l['amount']) }}</td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="empty">まだ項目がありません</td></tr>
                @endforelse
            </tbody>
        </table>
        <form class="add" method="post" action="{{ route('move-outs.items.store', $m) }}">
            @csrf
            <select name="part" id="part">
                @foreach ($parts as $key => $p)
                    <option value="{{ $key }}">{{ $p['label'] }}</option>
                @endforeach
            </select>
            <input name="detail" id="detail" placeholder="場所と状態（例：寝室 東面 落書き）">
            <select name="cause" id="cause">
                @foreach ($causes as $key => $label)
                    <option value="{{ $key }}">{{ $label }}</option>
                @endforeach
            </select>
            <input name="cost" id="cost" inputmode="numeric" placeholder="工事費（税抜）">
            <button id="add">追加</button>
        </form>
    </section>

    <section class="card sum">
        <h2>敷金の精算</h2>
        <table class="calc">
            <tr><th>敷金</th><td class="num">{{ number_format($s->deposit) }} 円</td></tr>
            <tr><th>退去月の家賃の返金（{{ $s->rent['days'] }} / {{ $s->rent['base'] }} 日分との差額）</th><td class="num">＋ {{ number_format($s->rentRefund) }} 円</td></tr>
            <tr><th>原状回復の借主負担</th><td class="num">− {{ number_format($s->subtotal) }} 円</td></tr>
            <tr><th>消費税（工事費の 10%）</th><td class="num">− {{ number_format($s->tax) }} 円</td></tr>
            @include('move-outs._balance')
        </table>
        <a class="btn" id="pdf" href="{{ route('move-outs.pdf', $m) }}">精算書 PDF</a>
    </section>
@endsection
