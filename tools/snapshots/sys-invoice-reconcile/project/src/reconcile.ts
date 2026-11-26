/*
 * 入金 1 件を、その得意先の未消込の請求に割り当てる案を作る（金額はすべて円・整数）
 *   請求 1 件と一致 → 振込手数料の差引 → まとめ払い（2〜4 件の組み合わせ）→ それ以外は確認へ（一部入金・過入金）
 */
export type OpenInvoice = { id: string; dueOn: string; open: number };
export type Line = { invoiceId: string; amount: number };
export type Option = { lines: Line[]; fee: number; excess: number };
export type Plan = { status: 'matched' | 'review'; options: Option[]; note: string };

/** よくある振込手数料（先方が差し引いて振り込むことがある額） */
export const FEES = [110, 165, 220, 330, 440, 550, 660, 770, 880];

const full = (invs: OpenInvoice[]): Line[] => invs.map((i) => ({ invoiceId: i.id, amount: i.open }));
const yen = (n: number) => n.toLocaleString('ja-JP');

export function plan(amount: number, invoices: OpenInvoice[]): Plan {
  // 支払期日の古い順に、多くても 12 件まで（組み合わせの数を抑える）
  const open = [...invoices].sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.id.localeCompare(b.id)).slice(0, 12);

  // 請求 1 件とぴったり
  const same = open.filter((i) => i.open === amount);
  if (same.length === 1) return { status: 'matched', options: [{ lines: full(same), fee: 0, excess: 0 }], note: '請求と一致' };

  // 先方が振込手数料を差し引いて振り込んだもの
  const fees = open.flatMap((i) => FEES.filter((f) => i.open - f === amount).map((f) => ({ i, f })));
  if (fees.length === 1) return { status: 'matched', options: [{ lines: full([fees[0].i]), fee: fees[0].f, excess: 0 }], note: `振込手数料 ${fees[0].f} 円を差し引いて入金` };

  // 複数の請求のまとめ払い：合計がぴったりになる組み合わせ（2〜4 件）。2 通り以上なら担当者が選ぶ
  const combos = combinations(open, amount, 4);
  if (combos.length === 1) return { status: 'matched', options: [{ lines: full(combos[0]), fee: 0, excess: 0 }], note: `${combos[0].length} 件のまとめ払い` };
  if (combos.length > 1 || same.length > 1) {
    const all = [...same.map((i) => [i]), ...combos];
    return { status: 'review', options: all.map((c) => ({ lines: full(c), fee: 0, excess: 0 })), note: `組み合わせが ${all.length} 通り` };
  }

  // 一部入金・過入金：古い請求から順に充てる案を作って、確認へ
  const lines: Line[] = [];
  let rest = amount;
  for (const i of open) {
    if (rest === 0) break;
    const a = Math.min(rest, i.open);
    lines.push({ invoiceId: i.id, amount: a });
    rest -= a;
  }
  const last = lines[lines.length - 1];
  const left = (open.find((i) => i.id === last?.invoiceId)?.open ?? 0) - (last?.amount ?? 0);
  return {
    status: 'review',
    options: [{ lines, fee: 0, excess: rest }],
    note: rest > 0 ? `過入金（${yen(rest)} 円）` : `一部入金（${last.invoiceId} の残り ${yen(left)} 円）`,
  };
}

/** 合計が target になる請求の組み合わせ（2〜max 件）。見つかった分すべて */
function combinations(invs: OpenInvoice[], target: number, max: number): OpenInvoice[][] {
  const found: OpenInvoice[][] = [];
  const walk = (start: number, picked: OpenInvoice[], sum: number) => {
    if (sum === target && picked.length >= 2) found.push(picked);
    if (picked.length === max || sum >= target) return;
    for (let k = start; k < invs.length; k++) walk(k + 1, [...picked, invs[k]], sum + invs[k].open);
  };
  walk(0, [], 0);
  return found;
}
