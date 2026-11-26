'use client';

import { useEffect, useState } from 'react';

export type Menu = { id: string; name: string; minutes: number; price: number };
export type Stylist = { id: string; name: string; title: string };
export type Day = { date: string; label: string; closed: boolean };

type Step = 'select' | 'confirm' | 'done';

const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
const endOf = (start: string, minutes: number) => {
  const [h, m] = start.split(':').map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

export default function BookingForm({ menus, stylists, days }: { menus: Menu[]; stylists: Stylist[]; days: Day[] }) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const [stylistId, setStylistId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [starts, setStarts] = useState<string[] | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<Step>('select');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [reload, setReload] = useState(0);

  const menu = menus.find((m) => m.id === menuId);
  const stylist = stylists.find((s) => s.id === stylistId);
  const day = days.find((d) => d.date === date);

  // メニュー・スタイリスト・日にちが決まったら空き枠を読む
  useEffect(() => {
    if (!menuId || !stylistId || !date) return;
    let live = true;
    setStarts(null);
    fetch(`/api/availability?date=${date}&menu=${menuId}&stylist=${stylistId}`)
      .then((r) => r.json())
      .then((j) => { if (live) setStarts(j.starts ?? []); });
    return () => { live = false; };
  }, [menuId, stylistId, date, reload]);

  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); setStart(null); setError(null); };

  async function submit() {
    setSending(true);
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ menuId, stylistId, date, start, name, phone }),
    });
    setSending(false);
    if (res.ok) { setStep('done'); return; }
    const j = await res.json().catch(() => ({}));
    setError(j.error ?? '予約できませんでした。もう一度お試しください。');
    setStep('select');
    setStart(null);
    setReload((n) => n + 1);
  }

  const summary = menu && stylist && day && start && (
    <dl className="bk-sum">
      <div><dt>日時</dt><dd>{day.label} {start}〜{endOf(start, menu.minutes)}</dd></div>
      <div><dt>メニュー</dt><dd>{menu.name}（{menu.minutes}分）</dd></div>
      <div><dt>スタイリスト</dt><dd>{stylist.name}</dd></div>
      <div><dt>料金</dt><dd>{yen(menu.price)}</dd></div>
      <div><dt>お名前</dt><dd className="cust">{name} 様</dd></div>
      <div><dt>電話番号</dt><dd className="cust">{phone}</dd></div>
    </dl>
  );

  return (
    <div className="bk">
      <header className="bk-head">
        <div className="brand"><b>SALON</b> DEMO</div>
        <span className="bk-store">サンプル店</span>
        <span className="bk-title">Web予約</span>
      </header>

      <main className="bk-main">
        {step === 'done' && menu && stylist && day && start ? (
          <section className="bk-done">
            <div className="bk-check" aria-hidden>✓</div>
            <h1>ご予約を承りました</h1>
            <p>ご来店をお待ちしております。変更・キャンセルはお電話でご連絡ください。</p>
            {summary}
          </section>
        ) : step === 'confirm' ? (
          <section className="bk-card">
            <h2>予約内容の確認</h2>
            {summary}
            <div className="bk-actions">
              <button type="button" className="bk-btn ghost" id="back" onClick={() => setStep('select')}>戻る</button>
              <button type="button" className="bk-btn" id="submit" disabled={sending} onClick={submit}>{sending ? '送信中…' : '予約する'}</button>
            </div>
          </section>
        ) : (
          <>
            {error && <p className="bk-error" role="alert">{error}</p>}

            <section className="bk-card">
              <h2><span>1</span>メニュー</h2>
              <div className="bk-grid menus">
                {menus.map((m) => (
                  <button type="button" key={m.id} data-id={m.id} className={`bk-opt bk-menu${m.id === menuId ? ' on' : ''}`} onClick={() => pick(setMenuId)(m.id)}>
                    <b>{m.name}</b><span>{m.minutes}分</span><em>{yen(m.price)}</em>
                  </button>
                ))}
              </div>
            </section>

            <section className={`bk-card${menuId ? '' : ' off'}`}>
              <h2><span>2</span>スタイリスト</h2>
              <div className="bk-grid stylists">
                {stylists.map((s) => (
                  <button type="button" key={s.id} data-id={s.id} disabled={!menuId} className={`bk-opt bk-stylist${s.id === stylistId ? ' on' : ''}`} onClick={() => pick(setStylistId)(s.id)}>
                    <i className="bk-av">{s.name[0]}</i><b>{s.name}</b><span>{s.title}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className={`bk-card${stylistId ? '' : ' off'}`}>
              <h2><span>3</span>日時</h2>
              <div className="bk-days">
                {days.map((d) => (
                  <button type="button" key={d.date} data-date={d.date} disabled={!stylistId || d.closed} className={`bk-day${d.date === date ? ' on' : ''}`} onClick={() => pick(setDate)(d.date)}>
                    {d.label}{d.closed && <small>定休日</small>}
                  </button>
                ))}
              </div>
              {date && (
                <div className="bk-slots">
                  {starts === null ? <p className="bk-muted">空き状況を確認しています…</p>
                    : starts.length === 0 ? <p className="bk-muted">この日は空きがありません</p>
                    : starts.map((s) => (
                      <button type="button" key={s} data-start={s} className={`bk-slot${s === start ? ' on' : ''}`} onClick={() => setStart(s)}>{s}</button>
                    ))}
                </div>
              )}
            </section>

            <section className={`bk-card${start ? '' : ' off'}`}>
              <h2><span>4</span>お客様情報</h2>
              <div className="bk-fields">
                <label>お名前<input id="name" value={name} disabled={!start} onChange={(e) => setName(e.target.value)} placeholder="例）山田 花子" autoComplete="name" /></label>
                <label>電話番号<input id="phone" value={phone} disabled={!start} onChange={(e) => setPhone(e.target.value)} placeholder="例）090-1234-5678" inputMode="tel" autoComplete="tel" /></label>
              </div>
              <div className="bk-actions">
                <button type="button" className="bk-btn" id="toConfirm" disabled={!start || !name || !phone} onClick={() => setStep('confirm')}>内容を確認する</button>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
