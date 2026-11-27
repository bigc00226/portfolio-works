/** 店舗の列（GraphQL の Store の形で） */
export const STORE = `id, code, name, to_char(opened_on, 'YYYY-MM-DD') AS "openedOn", franchisee_id AS "franchiseeId", sv_id AS "svId"`;

export interface MonthRow {
  storeId: number;
  openedOn: string;
  days: number;
  netSales: number;
  customers: number;
  closed: boolean;
}

/** 店舗ごとの月の合計（$1: 店舗 id の配列、$2: 'YYYY-MM'）。日報も締めも RLS で見える分だけ */
export const MONTH_SQL = `
  SELECT s.id AS "storeId", to_char(s.opened_on, 'YYYY-MM-DD') AS "openedOn",
         count(r.id)::int AS days,
         coalesce(sum(r.net_sales), 0)::int AS "netSales",
         coalesce(sum(r.customers), 0)::int AS customers,
         EXISTS (SELECT FROM monthly_closes c WHERE c.store_id = s.id AND c.month = $2) AS closed
    FROM stores s
    LEFT JOIN daily_reports r ON r.store_id = s.id AND to_char(r.business_date, 'YYYY-MM') = $2
   WHERE s.id = ANY($1)
   GROUP BY s.id
   ORDER BY s.code`;
