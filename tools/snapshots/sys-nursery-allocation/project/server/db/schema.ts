import { boolean, date, integer, jsonb, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import type { Guardian } from '../../shared/score.ts';

/** 保育所（園） */
export const nurseries = pgTable('nurseries', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind').notNull(), // 公立・私立
});

/** 園 × クラスの受け入れ可能数（4 月） */
export const seats = pgTable('seats', {
  nurseryId: text('nursery_id').notNull().references(() => nurseries.id),
  classAge: integer('class_age').notNull(), // 0〜5 歳児クラス
  vacancies: integer('vacancies').notNull(),
}, (t) => [primaryKey({ columns: [t.nurseryId, t.classAge] })]);

/** 世帯（保護者の状況と、調整指数・同点時に使う項目） */
export const households = pgTable('households', {
  id: text('id').primaryKey(),
  guardians: jsonb('guardians').$type<Guardian[]>().notNull(),
  singleParent: boolean('single_parent').notNull().default(false),
  siblingEnrolled: boolean('sibling_enrolled').notNull().default(false),
  returnFromLeave: boolean('return_from_leave').notNull().default(false),
  unlicensedCare: boolean('unlicensed_care').notNull().default(false),
  grandparentAtHome: boolean('grandparent_at_home').notNull().default(false),
  incomeTax: integer('income_tax').notNull(), // 市民税の所得割額（円）
});

/** 申込（子ども 1 人ずつ）：第 1〜第 5 希望と、きょうだい同時入所の希望 */
export const children = pgTable('children', {
  id: text('id').primaryKey(),
  householdId: text('household_id').notNull().references(() => households.id),
  receiptNo: integer('receipt_no').notNull().unique(),
  name: text('name').notNull(),
  birth: date('birth').notNull(),
  appliedOn: date('applied_on').notNull(),
  prefs: jsonb('prefs').$type<string[]>().notNull(),
  together: boolean('together').notNull().default(false),
});

/** 選考の結果（内定の園。null は保留） */
export const decisions = pgTable('decisions', {
  childId: text('child_id').primaryKey().references(() => children.id),
  rankNo: integer('rank_no').notNull(),
  nurseryId: text('nursery_id').references(() => nurseries.id),
  prefRank: integer('pref_rank'),
});
