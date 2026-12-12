import { describe, expect, it } from 'vitest';
import type { Row } from '../src/csv';
import { diff, toAmount, toRecord } from '../src/record';

const row: Row = {
  取引先コード: 'C-10457', 取引先名: '株式会社ひだまり工務店', 住所: '虹ヶ丘市栄町 2-11-5', 与信限度額: '5000000',
  支払条件: '月末締め翌月末払い', 取引区分: '取引中', 担当者コード: 'ito', 更新日: '2026/06/13',
};

describe('toRecord', () => {
  it('CSV の 1 行を取引先マスタのレコードに', () => {
    expect(toRecord(row).record).toEqual({
      取引先コード: { value: 'C-10457' }, 取引先名: { value: '株式会社ひだまり工務店' }, 住所: { value: '虹ヶ丘市栄町 2-11-5' },
      与信限度額: { value: '5000000' }, 支払条件: { value: '月末締め翌月末払い' }, 取引区分: { value: '取引中' }, 基幹更新日: { value: '2026-06-13' },
    });
  });
});

describe('toAmount', () => {
  it('全角・桁区切りのカンマ・「円」を直す', () => {
    expect(toAmount('1,200,000')).toBe('1200000');
    expect(toAmount('３，０００，０００')).toBe('3000000');
    expect(toAmount('800,000円')).toBe('800000');
  });
  it('空は空のまま、読めない値は null（送らない）', () => {
    expect(toAmount('')).toBe('');
    expect(toAmount('要確認')).toBeNull();
    expect(toRecord({ ...row, 与信限度額: '要確認' }).errors).toEqual(['与信限度額「要確認」']);
  });
});

describe('diff', () => {
  it('変わった項目だけ。担当営業は送らない', () => {
    const current = { ...toRecord(row).record, 担当営業: { value: [{ code: 'takahashi' }] } };
    const { record } = toRecord({ ...row, 住所: '虹ヶ丘市栄町 3-1-8' });
    expect(diff(current, record)).toEqual({ 住所: { value: '虹ヶ丘市栄町 3-1-8' } });
    expect(diff(current, toRecord(row).record)).toEqual({});
  });
});
