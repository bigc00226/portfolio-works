import type { Metadata } from 'next';
import { db } from '@/lib/db';
import { addDays, dayLabel, weekday } from '@/lib/time';
import BookingForm, { type Day, type Menu, type Stylist } from './BookingForm';

export const metadata: Metadata = { title: 'Web予約 | SALON DEMO' };
export const dynamic = 'force-dynamic';

/** 予約を受け付ける 7 日間（明日から）。火曜は定休日 */
function days(today: string): Day[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i + 1);
    return { date, label: dayLabel(date), closed: weekday(date) === 2 };
  });
}

export default async function BookPage() {
  const menus = (await db.query<Menu>('SELECT id, name, minutes, price FROM menus ORDER BY sort')).rows;
  const stylists = (await db.query<Stylist>('SELECT id, name, title FROM stylists ORDER BY sort')).rows;
  const today = process.env.APP_TODAY ?? new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  return <BookingForm menus={menus} stylists={stylists} days={days(today)} />;
}
