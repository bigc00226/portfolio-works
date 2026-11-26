import type { Metadata } from 'next';
import Link from 'next/link';
import { db } from '@/lib/db';
import { toMinutes } from '@/lib/availability';
import { addDays, clock, dayLabel } from '@/lib/time';

export const metadata: Metadata = { title: '予約台帳 | SALON DEMO' };
export const dynamic = 'force-dynamic';

const OPEN = 10 * 60, CLOSE = 20 * 60, SPAN = CLOSE - OPEN;
const pct = (min: number) => `${((min - OPEN) / SPAN) * 100}%`;
const len = (a: number, b: number) => `${((b - a) / SPAN) * 100}%`;

type Row = { stylist_id: string; starts_at: Date; ends_at: Date };
type Booking = Row & { id: number; menu: string; customer: string };

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date = '2026-11-05' } = await searchParams;
  const stylists = (await db.query<{ id: string; name: string; title: string }>('SELECT id, name, title FROM stylists ORDER BY sort')).rows;
  const shifts = (await db.query<{ stylist_id: string; start_time: string; end_time: string }>(
    'SELECT stylist_id, start_time::text, end_time::text FROM shifts WHERE work_date = $1', [date])).rows;
  const blocks = (await db.query<Row & { reason: string }>(
    `SELECT stylist_id, starts_at, ends_at, reason FROM blocks
      WHERE (starts_at AT TIME ZONE 'Asia/Tokyo')::date = $1`, [date])).rows;
  const bookings = (await db.query<Booking>(
    `SELECT b.id, b.stylist_id, b.starts_at, b.ends_at, m.name AS menu, c.name AS customer
       FROM bookings b JOIN menus m ON m.id = b.menu_id JOIN customers c ON c.id = b.customer_id
      WHERE b.status = 'confirmed' AND (b.starts_at AT TIME ZONE 'Asia/Tokyo')::date = $1
      ORDER BY b.starts_at`, [date])).rows;

  const span = (r: Row) => [toMinutes(clock(r.starts_at)), toMinutes(clock(r.ends_at))] as const;

  return (
    <div className="sf">
      <header className="sf-head">
        <div className="brand"><b>SALON</b> DEMO</div>
        <span className="sf-title">予約台帳</span>
        <span className="bk-store">サンプル店</span>
        <nav className="sf-date">
          <Link href={`/staff?date=${addDays(date, -1)}`} aria-label="前の日">‹</Link>
          <b>{dayLabel(date)}</b>
          <Link href={`/staff?date=${addDays(date, 1)}`} aria-label="次の日">›</Link>
        </nav>
        <span className="sf-count">予約 {bookings.length} 件</span>
      </header>

      <main className="sf-main">
        <section className="sf-board">
          <div className="sf-hours">
            <span />
            <div>{Array.from({ length: SPAN / 60 + 1 }, (_, i) => <i key={i} style={{ left: pct(OPEN + i * 60) }}>{10 + i}:00</i>)}</div>
          </div>
          {stylists.map((s) => {
            const sh = shifts.find((x) => x.stylist_id === s.id);
            const a = sh ? toMinutes(sh.start_time) : CLOSE, b = sh ? toMinutes(sh.end_time) : CLOSE;
            return (
              <div className="sf-row" key={s.id} data-stylist={s.id}>
                <div className="sf-who"><i className="bk-av">{s.name[0]}</i><b>{s.name}</b><span>{sh ? `${sh.start_time.slice(0, 5)}〜${sh.end_time.slice(0, 5)}` : '休み'}</span></div>
                <div className="sf-track">
                  {a > OPEN && <div className="sf-off" style={{ left: 0, width: len(OPEN, a) }} />}
                  {b < CLOSE && <div className="sf-off" style={{ left: pct(b), width: len(b, CLOSE) }} />}
                  {blocks.filter((x) => x.stylist_id === s.id).map((x, i) => {
                    const [p, q] = span(x);
                    return <div key={i} className="sf-block" style={{ left: pct(p), width: len(p, q) }}>{x.reason}</div>;
                  })}
                  {bookings.filter((x) => x.stylist_id === s.id).map((x) => {
                    const [p, q] = span(x);
                    return (
                      <div key={x.id} className="sf-bk" data-id={x.id} style={{ left: pct(p), width: len(p, q) }}>
                        <b>{clock(x.starts_at)}〜{clock(x.ends_at)}</b><span>{x.menu}</span><span className="cust">{x.customer} 様</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        <section className="sf-list">
          <h2>予約一覧</h2>
          <table>
            <thead><tr><th>時間</th><th>スタイリスト</th><th>メニュー</th><th>お客様</th></tr></thead>
            <tbody>
              {bookings.map((x) => (
                <tr key={x.id} data-id={x.id}>
                  <td className="t">{clock(x.starts_at)}〜{clock(x.ends_at)}</td>
                  <td>{stylists.find((s) => s.id === x.stylist_id)?.name}</td>
                  <td>{x.menu}</td>
                  <td className="cust">{x.customer} 様</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
