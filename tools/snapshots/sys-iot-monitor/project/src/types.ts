/** 振動（mm/s・実効値）・温度（℃）・電流（A） */
export type Sensor = 'vib' | 'temp' | 'cur';
export const SENSORS: Sensor[] = ['vib', 'temp', 'cur'];
export const LABEL: Record<Sensor, string> = { vib: '振動', temp: '温度', cur: '電流' };
export const UNIT: Record<Sensor, string> = { vib: 'mm/s', temp: '℃', cur: 'A' };

/** センサーの測定値 1 件（ts：ミリ秒） */
export interface Reading {
  machine: string;
  sensor: Sensor;
  ts: number;
  value: number;
}

export interface Alert {
  machine: string;
  sensor: Sensor;
  /** spike：急な変化（z スコア）・drift：ゆっくりした変化（正常時の基準からのずれ） */
  kind: 'spike' | 'drift';
  start: number;
  end: number | null;
  /** いちばん外れた値 */
  peak: number;
}
