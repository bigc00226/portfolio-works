import type { Reading, Sensor } from './types.ts';

/** 15 秒ごとの最大（直近 30 分 = 120 区間） */
interface Trend {
  bucket: number;
  max: number;
  xs: number[];
}

/** 画面用：センサーごとの最新値と直近 30 分の動き（15 秒ごとの最大）、受信件数 */
export class Live {
  latest = new Map<string, Reading>();
  trends = new Map<string, Trend>();
  clock = 0;
  received = 0;
  private window: number[] = [];

  push(r: Reading): void {
    const key = `${r.machine}/${r.sensor}`;
    this.latest.set(key, r);
    const b = Math.floor(r.ts / 15_000);
    const t = this.trends.get(key);
    if (!t) this.trends.set(key, { bucket: b, max: r.value, xs: [] });
    else if (b !== t.bucket) {
      t.xs.push(t.max);
      if (t.xs.length > 119) t.xs.shift();
      t.bucket = b;
      t.max = r.value;
    } else t.max = Math.max(t.max, r.value);
    this.clock = Math.max(this.clock, r.ts);
    this.received++;
    this.window.push(Date.now());
  }

  get(machine: string, sensor: Sensor) {
    const key = `${machine}/${sensor}`;
    const t = this.trends.get(key);
    return { latest: this.latest.get(key), recent: t ? [...t.xs, t.max] : [] };
  }

  /** 直近 1 秒の受信件数 */
  rate(): number {
    const now = Date.now();
    while (this.window.length && this.window[0]! < now - 1000) this.window.shift();
    return this.window.length;
  }

  reset(): void {
    this.latest.clear();
    this.trends.clear();
    this.clock = 0;
    this.received = 0;
  }
}
