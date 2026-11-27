<script setup lang="ts">
const route = useRoute();
const { data } = await useFetch(`/api/notices/${route.params.id}`);
const ymd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${y} 年 ${m} 月 ${d} 日`;
};
</script>

<template>
  <div v-if="data" class="paper">
    <p class="no">サ保第 {{ 1000 + data.child.receiptNo }} 号<br>{{ ymd(data.today) }}</p>
    <p class="to">保護者 様</p>
    <p class="from">サンプル市長<br><small>（こども未来課 保育入所担当）</small></p>
    <h1>保育所等の利用（入所）内定通知書</h1>
    <p>2027 年 4 月 1 日からの保育所等の利用について、次のとおり内定しましたのでお知らせします。</p>
    <table class="notice">
      <tr><th>お子さん</th><td class="child-name">{{ data.child.name }}</td></tr>
      <tr><th>生年月日・クラス</th><td>{{ ymd(data.child.birth) }}（{{ data.child.classAge }} 歳児クラス）</td></tr>
      <tr><th>利用する園</th><td>{{ data.nursery.name }}（第 {{ data.prefRank }} 希望）</td></tr>
      <tr><th>利用開始日</th><td>2027 年 4 月 1 日</td></tr>
      <tr><th>指数</th><td>基準指数 {{ data.child.base }} ＋ 調整指数 {{ data.child.adjust }} ＝ {{ data.child.total }}</td></tr>
    </table>
    <ol class="notes">
      <li>入所の前に、園での面談と健康診断があります。日程は園からご連絡します。</li>
      <li v-if="data.child.together">きょうだい同時入所のご希望どおり、同じ園にそろって内定しています。</li>
      <li>辞退するときは、2027 年 2 月 26 日までにこども未来課へお知らせください。</li>
    </ol>
  </div>
</template>
