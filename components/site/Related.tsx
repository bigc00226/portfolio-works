'use client';
/* Beside the player: the other videos — the same stack first, then the same field, then the rest (lib/feed.ts
   relatedTo) — with chips to keep only the same stack or field. */
import { useState } from 'react';
import type { Tile } from './types';
import { VideoCompact } from './VideoTile';

const FIRST = 20;

export function Related({ tiles, stack, field }: { tiles: Tile[]; stack: { key: string; label: string }; field: { key: string; label: string } }) {
  const [by, setBy] = useState<'all' | 'stack' | 'field'>('all');
  const [all, setAll] = useState(false);
  const list = by === 'stack' ? tiles.filter((t) => t.stack === stack.key) : by === 'field' ? tiles.filter((t) => t.field === field.key) : tiles;
  const chips = [['all', 'すべて'], ['stack', stack.label], ['field', field.label]] as const;
  return (
    <>
      <div className="chips static side-chips">
        {chips.map(([k, label]) => (
          <button key={k} type="button" className="chip" aria-pressed={by === k} onClick={() => { setBy(k); setAll(false); }}>{label}</button>
        ))}
      </div>
      <div className="side-list">
        {(all ? list : list.slice(0, FIRST)).map((t) => <VideoCompact key={t.id} t={t} />)}
        {!list.length && <p className="results-none">ほかの動画はありません。</p>}
      </div>
      {!all && list.length > FIRST && <button type="button" className="pill wide" onClick={() => setAll(true)}>さらに表示（{list.length - FIRST}）</button>}
    </>
  );
}
