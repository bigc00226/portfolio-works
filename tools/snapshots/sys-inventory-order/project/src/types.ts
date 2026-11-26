/** 日付は 'YYYY-MM-DD'（日本時間の暦日） */
export type ISODate = string;

export type Supplier = {
  id: string;
  name: string;
  leadDays: number;   // リードタイム（営業日）
};

export type Item = {
  sku: string;
  name: string;
  storage: '冷蔵' | '冷凍' | '常温';
  unit: string;       // 在庫・出荷の単位（本・袋・パック）
  caseQty: number;    // 入数
  caseCost: number;   // 仕入単価（円／ケース・税抜）
  minRemainDays: number;
  supplierId: string;
};

export type Lot = {
  lotNo: string;
  sku: string;
  qty: number;
  mfgDate: ISODate;
  bestBefore: ISODate;
};

export type Suggestion = {
  sku: string;
  usable: number;       // 有効在庫（単位：item.unit）
  mean: number;         // 平均出荷（1 営業日あたり）
  safety: number;       // 安全在庫
  reorderPoint: number; // 発注点
  cases: number;        // 発注数（ケース）
};
