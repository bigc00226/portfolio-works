import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';

/** 基幹システムの取引先 CSV の 1 行（見出しは基幹のまま。値はすべて文字列） */
export interface Row {
  取引先コード: string;
  取引先名: string;
  住所: string;
  与信限度額: string;
  支払条件: string;
  取引区分: string;
  担当者コード: string;
  更新日: string;
}

/** UTF-8（BOM 付き）・1 行目が見出しの CSV を読む */
export function readRows(file: string): Row[] {
  return parse(readFileSync(file), { columns: true, bom: true, skip_empty_lines: true }) as Row[];
}
