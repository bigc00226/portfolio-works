<script setup lang="ts">
const { data, refresh } = await useFetch('/api/allocation');
const running = ref(false);

async function run() {
  running.value = true;
  await $fetch('/api/allocation', { method: 'POST' });
  await refresh();
  running.value = false;
}

const nameOf = (id: string | null) => data.value?.nurseries.find((n) => n.id === id)?.name ?? '';
const seatsOf = (n: string, c: number) => data.value?.seats.find((s) => s.nurseryId === n && s.classAge === c)?.vacancies ?? 0;
const usedOf = (n: string, c: number) => data.value?.rows.filter((r) => r.decision?.nurseryId === n && r.classAge === c).length ?? 0;
</script>

<template>
  <h1>選考結果 <button id="run" :disabled="running" @click="run">{{ running ? '選考中…' : '選考を実行' }}</button></h1>
  <template v-if="data?.ran">
    <table class="seats">
      <thead>
        <tr><th>園（内定 / 受け入れ可能数）</th><th v-for="c in 6" :key="c">{{ c - 1 }} 歳児</th></tr>
      </thead>
      <tbody>
        <tr v-for="n in data.nurseries" :key="n.id">
          <th>{{ n.name }}</th>
          <td v-for="c in 6" :key="c" :class="{ full: seatsOf(n.id, c - 1) > 0 && usedOf(n.id, c - 1) === seatsOf(n.id, c - 1) }">
            {{ usedOf(n.id, c - 1) }} / {{ seatsOf(n.id, c - 1) }}
          </td>
        </tr>
      </tbody>
    </table>
    <table class="list results">
      <thead>
        <tr><th class="num">順番</th><th>子ども</th><th>クラス</th><th class="num">合計</th><th>結果</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="r in data.rows" :key="r.id" :data-id="r.id" :class="{ pending: !r.decision?.nurseryId, together: r.together }">
          <td class="num">{{ r.rankNo }}</td>
          <td class="child-name">{{ r.name }}</td>
          <td>{{ r.classAge }} 歳児</td>
          <td class="num">{{ r.total }}</td>
          <td>
            <span v-if="r.decision?.nurseryId" class="ok">内定：{{ nameOf(r.decision.nurseryId) }}（第 {{ r.decision.prefRank }} 希望）</span>
            <span v-else class="ng">保留</span>
            <span v-if="r.together" class="badge">きょうだい同時（{{ r.householdId }}）</span>
          </td>
          <td><NuxtLink v-if="r.decision?.nurseryId" :to="`/notices/${r.id}`">通知書</NuxtLink></td>
        </tr>
      </tbody>
    </table>
  </template>
  <p v-else class="empty">まだ選考していません。「選考を実行」で、選考の順番に希望の園を決めます。</p>
</template>
