// 購入画面：仮押さえ（Idempotency-Key つき）→ 残り時間 → サンプルペイへ。購入の確認：支払いの通知を待つ
const $ = (sel) => document.querySelector(sel);
const skew = Number(document.body.dataset.now || Date.now()) - Date.now(); // アプリの時計との差（開発用の時計）
const now = () => Date.now() + skew;
const yen = (n) => n.toLocaleString('ja-JP') + ' 円';
const hms = (ms) => new Date(ms).toLocaleTimeString('ja-JP', { hour12: false });

const form = $('#buy');
const shown = new Set(); // 表示した仮押さえ（同じ申込の再送で返ってきたものは数えない）
let key = null;
if (form) {
  form.addEventListener('change', () => { key = null; }); // 内容を変えたら別の申込
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    key ??= crypto.randomUUID(); // 同じ申込の再送（二度押し・通信のやり直し）は同じキー
    const btn = $('#holdBtn');
    btn.disabled = true;
    try {
      const res = await fetch('/api/holds', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': key },
        body: JSON.stringify({ classId: Number(form.class.value), qty: Number(form.qty.value) }),
      });
      const body = await res.json();
      if (!res.ok) {
        message(body.error, 'err');
        key = null;
        return;
      }
      showHold(body);
    } catch {
      message('通信できませんでした。もう一度「仮押さえする」を押してください（同じ申込として扱います）', 'err');
    } finally {
      btn.disabled = false;
    }
  });
}

function message(text, cls) {
  const el = $('#msg');
  el.textContent = text;
  el.className = 'msg ' + cls;
  el.hidden = false;
}

function showHold(h) {
  $('#msg').hidden = true;
  const box = $('#hold');
  const seats = h.seats && h.seats.length ? `（${h.seats.join('・')}）` : '';
  box.innerHTML = `<p class="badge wait">仮押さえしました</p>
    <p class="what"><b>${h.className} ${h.qty} 枚</b>${seats}</p>
    <p class="amount">${yen(h.amount)}</p>
    <p class="limit">お支払いの期限 <span data-expires="${Date.parse(h.expiresAt)}"></span></p>
    <a class="btn pay" href="${h.payUrl}">サンプルペイで支払う</a>`;
  box.hidden = false;
  if (shown.has(h.id)) return;
  shown.add(h.id);
  const left = document.querySelector(`tr[data-id="${h.classId}"] .left`);
  if (left) {
    left.dataset.left = Number(left.dataset.left) - h.qty;
    left.textContent = `${left.dataset.left} / ${left.dataset.cap}`;
  }
  for (const s of h.seats || []) document.querySelector(`[data-seat="${s}"]`)?.classList.replace('free', 'mine');
  tick();
}

function tick() {
  for (const el of document.querySelectorAll('[data-expires]')) {
    const end = Number(el.dataset.expires);
    const left = Math.max(0, end - now());
    const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    el.textContent = `${hms(end)}（あと ${m}:${String(s).padStart(2, '0')}）`;
  }
}
setInterval(tick, 1000);

// 購入の確認：支払いの確認中は、確定するまで 1 秒ごとに確かめる
const waiting = document.querySelector('[data-status="held"]');
if (waiting) {
  const poll = setInterval(async () => {
    const res = await fetch(`/api/holds/${waiting.dataset.hold}`);
    if (res.ok && (await res.json()).status !== 'held') {
      clearInterval(poll);
      location.reload();
    }
  }, 1000);
}
