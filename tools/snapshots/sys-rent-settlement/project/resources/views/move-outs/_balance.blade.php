@if ($s->charge() > 0)
    <tr class="total charge"><th>追加請求額（敷金で足りない分）</th><td class="num">{{ number_format($s->charge()) }} 円</td></tr>
@else
    <tr class="total"><th>返還額</th><td class="num">{{ number_format($s->refund()) }} 円</td></tr>
@endif
