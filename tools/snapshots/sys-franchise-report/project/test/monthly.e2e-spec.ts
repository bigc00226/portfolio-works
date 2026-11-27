import { INestApplication } from '@nestjs/common';
import { gql, startApp } from './app.js';

const MONTHLY = `query Monthly($month: String!) {
  stores {
    code name
    franchisee { name }
    sv { name }
    month(month: $month) { days netSales royalty minimumApplied closed }
  }
}`;

describe('本部の月次一覧（GraphQL 1 回）', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startApp();
  });
  afterAll(() => app.close());

  it('12 店の売上とロイヤリティ（最低額・開店月の日割り）', async () => {
    const res = await gql(app, 'mori', MONTHLY, { month: '2026-10' });
    const rows = res.body.data.stores;
    expect(rows).toHaveLength(12);
    // みほん町店：4% が 80,000 円に届かない
    expect(rows.find((s: { code: string }) => s.code === 'S07').month).toMatchObject({ days: 31, royalty: 80_000, minimumApplied: true });
    // 丘の上店：10/16 開店 → 最低額は 16 日分
    expect(rows.find((s: { code: string }) => s.code === 'S05').month).toMatchObject({ days: 16, royalty: 41_290, minimumApplied: true });
  });

  it('SQL は店の数によらず 5 本以内（N+1 にしない）', async () => {
    const res = await gql(app, 'mori', MONTHLY, { month: '2026-10' });
    expect(res.body.extensions.sql).toBeLessThanOrEqual(5);
  });
});
