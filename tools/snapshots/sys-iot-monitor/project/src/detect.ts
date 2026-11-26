import type { Alert, Reading, Sensor } from './types.ts';

/** 指数移動平均の重み（新しい値ほど重い。1 秒ごとの値で、だいたい直近 50 秒） */
export const ALPHA = 0.02;
/** z（平均からのずれ ÷ 標準偏差）がこれ以上で警報 */
export const ENTER = 5;
/** 復旧：z が EXIT より小さい状態が CLEAR_SEC 秒つづいたら（ヒステリシス） */
export const EXIT = 2;
export const CLEAR_SEC = 60;
/** 復旧のあと、同じセンサーで次の警報を出さない時間 */
export const COOLDOWN_SEC = 600;
/** 最初の 120 件は平均・ばらつきを学ぶだけ（警報を出さない） */
export const WARMUP = 120;
/** ゆっくりした変化：学び終えたときの平均（正常時の基準）から、これだけ離れたら警報 */
export const DRIFT: Record<Sensor, number> = { vib: 3, temp: 8, cur: 4 };

interface State {
  n: number;
  mean: number;
  var: number;
  base: number;
  below: number;
  lastEnd: number;
  /** 警報が出たときの平均（いちばん外れた値をはかる基準） */
  ref: number;
  alert: Alert | null;
}

/** センサーごとの異常検知 */
export class Detector {
  private states = new Map<string, State>();

  /** 測定値 1 件 → 発生・復旧した警報 */
  push(r: Reading): Alert[] {
    const key = `${r.machine}/${r.sensor}`;
    let s = this.states.get(key);
    if (!s) this.states.set(key, (s = { n: 0, mean: r.value, var: 0, base: r.value, below: 0, lastEnd: -Infinity, ref: 0, alert: null }));
    const z = s.var > 0 ? (r.value - s.mean) / Math.sqrt(s.var) : 0; // 平均から標準偏差いくつぶん離れたか
    if (s.n < WARMUP || Math.abs(z) < ENTER) {
      // 外れ値では平均もばらつきも更新しない
      const d = r.value - s.mean;
      s.mean += ALPHA * d;
      s.var = (1 - ALPHA) * (s.var + ALPHA * d * d);
    }
    s.n++;
    if (s.n === WARMUP) s.base = s.mean; // 学び終えたときの平均を、正常時の基準に
    if (s.n <= WARMUP) return [];
    const drift = Math.abs(s.mean - s.base) >= DRIFT[r.sensor]; // ゆっくりした変化
    const out: Alert[] = [];
    if (!s.alert) {
      if ((Math.abs(z) >= ENTER || drift) && r.ts - s.lastEnd >= COOLDOWN_SEC * 1000) {
        s.alert = { machine: r.machine, sensor: r.sensor, kind: drift ? 'drift' : 'spike', start: r.ts, end: null, peak: r.value };
        s.below = 0;
        s.ref = s.mean;
        out.push(s.alert);
      }
    } else {
      if (Math.abs(r.value - s.ref) > Math.abs(s.alert.peak - s.ref)) s.alert.peak = r.value;
      s.below = Math.abs(z) < EXIT && !drift ? s.below + 1 : 0; // 落ち着いた状態がつづいたら復旧
      if (s.below >= CLEAR_SEC) {
        s.alert.end = r.ts;
        s.lastEnd = r.ts;
        out.push(s.alert);
        s.alert = null;
      }
    }
    return out;
  }
}
