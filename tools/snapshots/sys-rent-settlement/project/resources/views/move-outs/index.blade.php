@extends('layouts.app')

@section('title', '退去一覧')

@section('content')
    <h1>退去一覧</h1>
    <table class="list">
        <thead>
            <tr><th>退去日</th><th>物件・部屋</th><th>入居者</th><th>契約</th><th class="num">敷金</th><th class="num">原状回復の項目</th><th></th></tr>
        </thead>
        <tbody>
            @foreach ($moveOuts as $m)
                <tr data-id="{{ $m->id }}">
                    <td>{{ $m->moves_out_on->isoFormat('YYYY/MM/DD（ddd）') }}</td>
                    <td>{{ $m->lease->room->property->name }} {{ $m->lease->room->number }}</td>
                    <td class="tenant">{{ $m->lease->tenant->name }}</td>
                    <td>{{ $m->lease->code }}</td>
                    <td class="num">{{ number_format($m->lease->deposit) }} 円</td>
                    <td class="num">{{ $m->items->count() }} 件</td>
                    <td><a class="go" href="{{ route('move-outs.show', $m) }}">精算する</a></td>
                </tr>
            @endforeach
        </tbody>
    </table>
@endsection
