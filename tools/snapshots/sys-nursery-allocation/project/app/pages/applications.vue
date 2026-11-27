<script setup lang="ts">
const { data } = await useFetch('/api/applications');
const short = (id: string) => data.value?.nurseries.find((n) => n.id === id)?.name.replace('保育園', '') ?? id;
</script>

<template>
  <h1>申込と指数 <small>{{ data?.applicants.length }} 人・選考の順番</small></h1>
  <table class="list">
    <thead>
      <tr>
        <th class="num">順番</th><th>受付</th><th>子ども</th><th>クラス</th>
        <th class="num">基準</th><th class="num">調整</th><th class="num">合計</th><th>希望（第 1 から）</th><th></th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="a in data?.applicants" :key="a.id" :data-id="a.id">
        <td class="num">{{ a.rankNo }}</td>
        <td>{{ a.receiptNo }}</td>
        <td class="child-name">{{ a.name }}</td>
        <td>{{ a.classAge }} 歳児</td>
        <td class="num">{{ a.base }}</td>
        <td class="num">{{ a.adjust > 0 ? '+' : '' }}{{ a.adjust }}</td>
        <td class="num total">{{ a.total }}</td>
        <td class="prefs"><span v-for="(p, i) in a.prefs" :key="p">{{ i + 1 }}. {{ short(p) }}</span></td>
        <td><span v-if="a.together" class="badge">きょうだい同時</span></td>
      </tr>
    </tbody>
  </table>
</template>
