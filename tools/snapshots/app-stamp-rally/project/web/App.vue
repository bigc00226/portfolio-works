<script setup lang="ts">
import liff from '@line/liff';
import { computed, onMounted, ref } from 'vue';

type Spot = { id: number; code: string; name: string; radius: number; stampedAt: string | null; method: string | null };
type Reply = { status: number; data: Record<string, any> };

const me = ref<{ userId: string; displayName: string } | null>(null);
const spots = ref<Spot[]>([]);
const count = ref(0);
const open = ref<Spot | null>(null);
const busy = ref(false);
const note = ref<{ kind: 'ok' | 'err'; text: string } | null>(null);
const result = ref<Record<string, any> | null>(null);
const done = computed(() => spots.value.filter((s) => s.stampedAt).length);

async function api(path: string, body?: unknown): Promise<Reply> {
  const res = await fetch('/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', 'x-line-user': me.value!.userId, 'x-line-name': encodeURIComponent(me.value!.displayName) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}
async function load() {
  const { data } = await api('/spots');
  spots.value = data.spots;
  count.value = data.count;
}
onMounted(async () => {
  me.value = await liff.getProfile();
  await load();
});

const MESSAGE: Record<string, string> = {
  stamped: 'スタンプを押しました',
  already: 'このスポットは押してあります',
  'too-far': 'スポットから離れています。近くで押してください',
  'low-accuracy': '位置の誤差が大きく、判定できません。スポットの QR コードを読み取ってください',
  'too-fast': '前のスポットからの移動が速すぎます',
  expired: 'QR コードの期限が切れています',
  'bad-signature': 'この QR コードは使えません',
};
async function after(r: Reply, spot: Spot) {
  const s = String(r.data.status);
  const extra = s === 'low-accuracy' ? `（誤差 ${r.data.accuracy} m）` : '';
  note.value = { kind: r.status < 300 ? 'ok' : 'err', text: (MESSAGE[s] ?? s) + extra };
  await load();
  open.value = spots.value.find((x) => x.id === spot.id) ?? null;
}
/** 位置情報で押す：スマホの位置と、その誤差（accuracy）をサーバーへ */
async function byGps(spot: Spot) {
  busy.value = true;
  try {
    const p = await new Promise<GeolocationPosition>((ok, ng) =>
      navigator.geolocation.getCurrentPosition(ok, ng, { enableHighAccuracy: true, timeout: 10_000 }),
    );
    await after(await api('/checkins', { spotId: spot.id, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }), spot);
  } finally {
    busy.value = false;
  }
}
/** QR コードで押す：LINE のカメラで読み取る（liff.scanCodeV2） */
async function byQr(spot: Spot) {
  const { value } = await liff.scanCodeV2();
  if (value) await after(await api('/checkins', { spotId: spot.id, qr: value }), spot);
}
async function enter() {
  result.value = (await api('/draw', {})).data;
}
</script>

<template>
  <main class="app">
    <section class="head" v-if="me">
      <p class="hello">{{ me.displayName }} さんのスタンプ帳</p>
      <p class="count"><b>{{ count }}</b> / {{ spots.length }} 個</p>
      <div class="bar"><i :style="{ width: (done / Math.max(1, spots.length)) * 100 + '%' }"></i></div>
    </section>
    <ol class="grid">
      <li v-for="s in spots" :key="s.id" :class="{ on: s.stampedAt, sel: open?.id === s.id }" :data-spot="s.code" @click="open = s; note = null">
        <span class="mark">{{ s.stampedAt ? '♨' : s.id }}</span>
        <small>{{ s.name }}</small>
      </li>
    </ol>
    <section class="sheet" v-if="open">
      <h2>{{ open.name }}</h2>
      <p class="hint" v-if="open.stampedAt">押しました（{{ open.method === 'qr' ? 'QR コード' : '位置情報' }}）</p>
      <p class="hint" v-else>スポットの半径 {{ open.radius }} m 以内で押せます</p>
      <button class="btn green" type="button" :disabled="busy" @click="byGps(open)">ここでスタンプを押す</button>
      <button class="btn line" type="button" @click="byQr(open)">QR コードを読み取る</button>
      <p v-if="note" :class="['note', note.kind]">{{ note.text }}</p>
    </section>
    <section class="draw" v-if="spots.length && done === spots.length">
      <button class="btn gold" type="button" v-if="!result" @click="enter">8 か所そろいました！ 抽選に応募する</button>
      <p class="win" v-else-if="result.status === 'win'">当選！ {{ result.prize }}<small>観光案内所で、この画面を見せてください</small></p>
      <p class="lose" v-else>ざんねん、はずれです<small>ご参加ありがとうございました</small></p>
    </section>
  </main>
</template>
