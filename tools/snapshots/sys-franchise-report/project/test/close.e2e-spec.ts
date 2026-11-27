import { INestApplication } from '@nestjs/common';
import { gql, startApp } from './app.js';

type Inv = { number: string; subtotal: number; tax: number; total: number };

describe('月次の締め', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startApp();
  });
  afterAll(() => app.close());

  it('締めると加盟店ごとに請求書（消費税は請求書ごとに 1 回）', async () => {
    const res = await gql(app, 'mori', 'mutation { closeMonth(month: "2026-10") { stores invoices { number subtotal tax total } } }');
    const { stores, invoices } = res.body.data.closeMonth;
    expect(stores).toBe(12);
    expect(invoices.map((i: Inv) => i.number)).toEqual(['FC-202610-001', 'FC-202610-002', 'FC-202610-003']);
    for (const i of invoices as Inv[]) expect([i.tax, i.total]).toEqual([Math.floor(i.subtotal / 10), i.subtotal + Math.floor(i.subtotal / 10)]);
  });

  it('締めた月の日報は、店長でも変更できない', async () => {
    const res = await gql(app, 'nakamura', 'mutation { submitDailyReport(input: { businessDate: "2026-10-31", netSales: 99999, customers: 1 }) { netSales } }');
    expect(res.body.errors?.[0]?.extensions?.code).toBe('MONTH_CLOSED');
  });

  it('締めていない月（11 月）の日報は出せる', async () => {
    const res = await gql(app, 'nakamura', 'mutation { submitDailyReport(input: { businessDate: "2026-11-02", netSales: 123450, customers: 140 }) { netSales } }');
    expect(res.body.data.submitDailyReport.netSales).toBe(123450);
  });
});
