import { INestApplication } from '@nestjs/common';
import { gql, startApp } from './app.js';

describe('マルチテナント：見える範囲（RLS）', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await startApp();
  });
  afterAll(() => app.close());

  const codes = async (login: string) =>
    (await gql(app, login, '{ stores { code } }')).body.data.stores.map((s: { code: string }) => s.code);

  it('本部は全店（12 店）', async () => {
    expect(await codes('mori')).toHaveLength(12);
  });

  it('オーナーは自社の店だけ（みほんフーズ：5 店）', async () => {
    expect(await codes('aoki')).toEqual(['S01', 'S02', 'S03', 'S04', 'S05']);
  });

  it('SV は担当の店だけ（田中：6 店）', async () => {
    expect(await codes('tanaka')).toEqual(['S01', 'S02', 'S03', 'S09', 'S10', 'S12']);
  });

  it('店長は自店だけ（北町店）', async () => {
    expect(await codes('nakamura')).toEqual(['S01']);
  });

  it('ほかの店の日報は、店舗 id を指定しても読めない', async () => {
    const res = await gql(app, 'nakamura', '{ dailyReports(month: "2026-10", storeId: 8) { id } }');
    expect(res.body.data.dailyReports).toEqual([]);
  });

  it('月次の締めは本部だけ', async () => {
    const res = await gql(app, 'aoki', 'mutation { closeMonth(month: "2026-10") { month } }');
    expect(res.body.errors[0].message).toBe('この操作は 本部 だけです');
  });
});
