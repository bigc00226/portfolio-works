import { describe, expect, it } from 'vitest';
import { allocate } from '../shared/allocate.ts';
import { app } from './helpers.ts';

const where = (ds: ReturnType<typeof allocate>) => ds.map((d) => d.nurseryId);

describe('利用調整（指数優先・希望順）', () => {
  it('順番に、第 1 希望から空きのある園へ', () => {
    expect(where(allocate([app(1), app(2), app(3)], { 'N1:1': 2, 'N2:1': 1 }))).toEqual(['N1', 'N1', 'N2']);
  });

  it('どの希望にも空きがなければ保留（null）', () => {
    expect(where(allocate([app(1), app(2)], { 'N1:1': 1 }))).toEqual(['N1', null]);
  });

  it('きょうだい同時入所：2 人とも入れる園（第 2 希望）にそろって内定', () => {
    const a = app(1, { householdId: 'H9', together: true, classAge: 0 });
    const b = app(2, { householdId: 'H9', together: true, classAge: 2 });
    expect(where(allocate([a, b], { 'N1:0': 1, 'N2:0': 1, 'N2:2': 1 }))).toEqual(['N2', 'N2']);
  });

  it('きょうだい同時入所：そろって入れる園がなければ 2 人とも保留', () => {
    const a = app(1, { householdId: 'H9', together: true, classAge: 0 });
    const b = app(2, { householdId: 'H9', together: true, classAge: 2 });
    expect(where(allocate([a, b], { 'N1:0': 1, 'N2:0': 1 }))).toEqual([null, null]);
  });
});
