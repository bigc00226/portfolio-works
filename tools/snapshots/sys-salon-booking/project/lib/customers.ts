import type pg from 'pg';

/** 電話番号でお客様を探し、なければ登録する（お名前は最新に） */
export async function upsertCustomer(tx: pg.ClientBase, name: string, phone: string): Promise<number> {
  const { rows } = await tx.query<{ id: number }>(
    `INSERT INTO customers (name, phone) VALUES ($1, $2)
     ON CONFLICT (phone) DO UPDATE SET name = excluded.name
     RETURNING id`,
    [name, phone],
  );
  return rows[0].id;
}
