<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') | 退去精算 DEMO</title>
    <link rel="stylesheet" href="{{ asset('css/app.css') }}">
</head>
<body>
    <header class="hd">
        <a class="logo" href="{{ route('move-outs.index') }}">退去精算 <b>DEMO</b></a>
        <nav><a href="{{ route('move-outs.index') }}">退去一覧</a></nav>
        <span class="hd-co">サンプル住宅管理 ・ {{ \Carbon\CarbonImmutable::parse(config('settlement.today') ?? 'today')->isoFormat('YYYY/MM/DD（ddd）') }}</span>
    </header>
    <main class="wrap">
        @if (session('status'))
            <p class="flash">{{ session('status') }}</p>
        @endif
        @yield('content')
    </main>
</body>
</html>
