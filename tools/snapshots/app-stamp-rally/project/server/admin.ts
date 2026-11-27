import { db } from './db.ts';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

const CSS = `
body { margin: 0; font: 15px/1.6 "Yu Gothic UI", "Meiryo", sans-serif; color: #2b2622; background: #f6f2ec; }
header { display: flex; align-items: center; gap: 18px; height: 62px; padding: 0 32px; background: #fff; border-bottom: 3px solid #06c755; }
header b { font-size: 19px; }
header span { color: #786b5f; }
header a { margin-left: auto; background: #06c755; color: #fff; text-decoration: none; font-weight: 700; padding: 8px 18px; border-radius: 6px; }
main { max-width: 1240px; margin: 26px auto; padding: 0 32px; }
.cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px; }
.cards div { background: #fff; border-radius: 10px; padding: 14px 18px; box-shadow: 0 1px 2px rgba(0,0,0,.06); }
.cards span { display: block; font-size: 13px; color: #786b5f; }
.cards b { font-size: 28px; margin-right: 4px; }
table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 2px rgba(0,0,0,.06); }
th { text-align: left; font-size: 13px; color: #786b5f; background: #fbf8f4; padding: 9px 14px; }
td { padding: 8px 14px; border-top: 1px solid #f0e9e0; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
td.bar { width: 34%; }
td.bar i { display: block; height: 10px; border-radius: 5px; background: #e59a4c; }
`;

/** 運営（観光協会）の集計画面 */
export async function adminPage(now: Date) {
  const { rows: spots } = await db.query(
    `SELECT s.code, s.name,
            count(st.id) FILTER (WHERE st.method = 'gps')::int AS gps,
            count(st.id) FILTER (WHERE st.method = 'qr')::int AS qr,
            count(st.id)::int AS total
       FROM spots s LEFT JOIN stamps st ON st.spot_id = s.id
      GROUP BY s.id ORDER BY s.id`,
  );
  const { rows: [k] } = await db.query(
    `SELECT (SELECT count(*) FROM users)::int AS users, (SELECT count(*) FROM stamps)::int AS stamps,
            (SELECT count(*) FROM (SELECT user_id FROM stamps GROUP BY user_id
               HAVING count(DISTINCT spot_id) = (SELECT count(*) FROM spots)) c)::int AS complete`,
  );
  const { rows: prizes } = await db.query('SELECT name, won, cap FROM prizes ORDER BY id');
  const max = Math.max(1, ...spots.map((s) => s.total));
  const at = now.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>集計 | みほん温泉 湯めぐりスタンプ</title><style>${CSS}</style></head>
<body>
<header><b>みほん温泉 湯めぐりスタンプ</b><span>運営の集計（${esc(at)} 現在）</span><a href="/admin/stamps.csv" download>CSV をダウンロード</a></header>
<main>
<div class="cards">
  <div><span>参加者</span><b>${k.users}</b>人</div>
  <div><span>スタンプ</span><b>${k.stamps}</b>個</div>
  <div><span>8 か所達成</span><b>${k.complete}</b>人</div>
  ${prizes.map((p) => `<div class="prize"><span>${esc(p.name)}</span><b>${p.won}</b>/ ${p.cap} 人 当選</div>`).join('')}
</div>
<table>
  <thead><tr><th>スポット</th><th class="n">位置情報</th><th class="n">QR</th><th class="n">合計</th><th></th></tr></thead>
  <tbody>${spots.map((s) => `<tr data-spot="${s.code}"><td>${s.code} ${esc(s.name)}</td><td class="n">${s.gps}</td><td class="n">${s.qr}</td><td class="n">${s.total}</td><td class="bar"><i style="width:${Math.round((s.total / max) * 100)}%"></i></td></tr>`).join('')}</tbody>
</table>
</main>
</body></html>`;
}

/** スタンプの CSV（Excel で開けるよう BOM つき） */
export async function stampsCsv() {
  const { rows } = await db.query(
    `SELECT to_char(st.stamped_at AT TIME ZONE 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') AS at, st.user_id, s.code, s.name, st.method, st.accuracy
       FROM stamps st JOIN spots s ON s.id = st.spot_id ORDER BY st.stamped_at, st.id`,
  );
  const lines = rows.map((r) => [r.at, r.user_id, r.code, r.name, r.method === 'qr' ? 'QR' : '位置情報', r.accuracy ?? ''].join(','));
  return '﻿' + ['日時,利用者 ID,スポット,スポット名,方法,誤差(m)', ...lines].join('\r\n') + '\r\n';
}
