import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: '加盟店（店舗を運営する会社）' })
export class Franchisee {
  @Field(() => Int) id: number;
  @Field() name: string;
}

@ObjectType({ description: '利用者' })
export class User {
  @Field(() => Int) id: number;
  @Field() name: string;
  @Field({ description: 'hq（本部）・sv・owner（オーナー）・manager（店長）' }) role: string;
}

@ObjectType({ description: '店舗' })
export class Store {
  @Field(() => Int) id: number;
  @Field() code: string;
  @Field() name: string;
  @Field({ description: '開店日' }) openedOn: string;
  franchiseeId: number;
  svId: number | null;
}

@ObjectType({ description: '店舗の月次：日報の合計とロイヤリティ' })
export class StoreMonth {
  @Field(() => Int) storeId: number;
  @Field({ description: 'YYYY-MM' }) month: string;
  @Field(() => Int, { description: '日報の日数' }) days: number;
  @Field(() => Int, { description: '税抜売上の合計（円）' }) netSales: number;
  @Field(() => Int, { description: '客数の合計' }) customers: number;
  @Field(() => Int, { description: 'ロイヤリティ（円・税抜）' }) royalty: number;
  @Field({ description: '最低額を適用した' }) minimumApplied: boolean;
  @Field({ description: '締め済み' }) closed: boolean;
}

@ObjectType({ description: '日報' })
export class DailyReport {
  @Field(() => Int) id: number;
  @Field(() => Int) storeId: number;
  @Field({ description: '営業日 YYYY-MM-DD' }) businessDate: string;
  @Field(() => Int, { description: '税抜売上（円）' }) netSales: number;
  @Field(() => Int) customers: number;
  @Field(() => String, { nullable: true }) note: string | null;
  @Field() updatedAt: Date;
}

@InputType({ description: '日報の入力（店舗はログイン中の店長の店）' })
export class DailyReportInput {
  @Field() businessDate: string;
  @Field(() => Int) netSales: number;
  @Field(() => Int) customers: number;
  @Field(() => String, { nullable: true }) note?: string | null;
}

@ObjectType({ description: '請求書の明細（店舗ごとのロイヤリティ）' })
export class InvoiceLine {
  @Field() storeCode: string;
  @Field() storeName: string;
  @Field(() => Int) netSales: number;
  @Field(() => Int) royalty: number;
  @Field() minimumApplied: boolean;
}

@ObjectType({ description: '請求書（加盟店 × 月）' })
export class Invoice {
  @Field(() => Int) id: number;
  @Field() number: string;
  @Field() month: string;
  @Field() franchiseeName: string;
  @Field(() => [InvoiceLine]) lines: InvoiceLine[];
  @Field(() => Int, { description: '小計（税抜）' }) subtotal: number;
  @Field(() => Int, { description: '消費税 10%' }) tax: number;
  @Field(() => Int) total: number;
  @Field() issuedAt: Date;
}

@ObjectType({ description: '月次の締めの結果' })
export class CloseResult {
  @Field() month: string;
  @Field(() => Int) stores: number;
  @Field(() => [Invoice]) invoices: Invoice[];
}
