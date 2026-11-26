'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Preview = { no: number; label: string; kind: 'one' | 'all'; approvers: { id: string; name: string; title: string; deputyFor: string | null; me: boolean }[] }[];
const CATS = [['purchase', '物品購入'], ['contract', '契約'], ['travel', '出張']] as const;

/** 新しい申請：入力に合わせて、承認ルートをサーバーで組み立てて見せる */
export function NewRequestForm() {
  const router = useRouter();
  const [category, setCategory] = useState('purchase');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [route, setRoute] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const value = Number(amount.replace(/[^\d]/g, '')) || 0;

  // 種類と金額が変わったら、承認ルートを出し直す（規程どおりの組み立てはサーバーで）
  useEffect(() => {
    const t = setTimeout(async () => {
      const res = await fetch('/api/route-preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ category, amount: value }) });
      if (res.ok) setRoute(await res.json());
    }, 250);
    return () => clearTimeout(t);
  }, [category, value]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ category, title, amount: value, reason }) });
    const j = await res.json();
    if (!res.ok) {
      setError(j.error ?? '申請できませんでした');
      setBusy(false);
      return;
    }
    router.push(`/requests/${j.id}`);
  }

  return (
    <form className="nf" onSubmit={submit}>
      <section className="card nf-main">
        <h1>新しい申請</h1>
        <div className="nf-cats" role="radiogroup" aria-label="種類">
          {CATS.map(([v, l]) => (
            <button type="button" key={v} role="radio" aria-checked={category === v} className={`nf-cat${category === v ? ' on' : ''}`} data-cat={v} onClick={() => setCategory(v)}>{l}</button>
          ))}
        </div>
        <label className="fld"><span>件名</span><input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="例：展示会用ディスプレイ一式" /></label>
        <label className="fld"><span>金額（税込・円）</span>
          <span className="nf-amount"><input id="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="例：1000000" /><em>{value ? `¥${value.toLocaleString('ja-JP')}` : ''}</em></span>
        </label>
        <label className="fld"><span>理由・内容</span><textarea id="reason" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        {error && <p className="err">{error}</p>}
        <button id="submit" className="btn primary" disabled={busy || !title.trim() || !route}>申請する</button>
      </section>
      <aside className="card nf-route">
        <h2>承認ルート<small>申請の内容から自動で決まります</small></h2>
        {route && (
          <ol className="rt">
            {route.map((s) => (
              <li key={s.no} className="rt-next" data-step={s.no}>
                <span className="rt-no">{s.no}</span>
                <div>
                  <b>{s.label}</b>{s.kind === 'all' && s.approvers.length > 1 && <span className="tag">全員の承認</span>}
                  <p>
                    {s.approvers.map((a) => (
                      <span key={a.id} className={`who${a.me ? ' me' : ''}`}>
                        {a.name}（{a.deputyFor ? `${a.title}・${a.deputyFor} の代理` : a.title}）{a.me && <i className="tag me">あなた</i>}
                      </span>
                    ))}
                  </p>
                </div>
              </li>
            ))}
            <li className="rt-end"><span className="rt-no">✓</span><div><b>決裁</b></div></li>
          </ol>
        )}
      </aside>
    </form>
  );
}
