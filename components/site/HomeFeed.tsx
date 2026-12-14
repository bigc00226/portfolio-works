'use client';
/*
 * The home page: the chips (すべて, the fields, then the stacks — of the chosen field, else all of them) over the grid of
 * videos, newest first. With no chip chosen, two shelves of tall cards sit between the rows: the live sites and
 * demos, and the games (each opens the live preview).
 * The choice is kept in the URL: ?field=system, ?stack=laravel (a stack implies its field). The addresses of the
 * earlier one-page list still work: #general / #demo open /sites, #game opens /games.
 */
import { useEffect, useState } from 'react';
import type { FieldNav, SiteCard, Tile } from './types';
import { VideoTile } from './VideoTile';
import { ShortCard } from './SiteTiles';
import { PreviewProvider } from './Preview';
import { Scroller } from './Scroller';
import { Browser, Game } from './icons';

type Filter = { field: string; stack: string };
const NONE: Filter = { field: 'all', stack: 'all' };

function fromUrl(fields: FieldNav[]): Filter {
  const q = new URLSearchParams(location.search), s = q.get('stack'), f = q.get('field');
  const g = s ? fields.find((x) => x.stacks.some((y) => y.key === s)) : undefined;
  if (g && s) return { field: g.key, stack: s };
  return f && fields.some((x) => x.key === f) ? { field: f, stack: 'all' } : NONE;
}
function toUrl(f: Filter) {
  const q = new URLSearchParams(location.search);
  q.delete('field');
  q.delete('stack');
  if (f.stack !== 'all') q.set('stack', f.stack);
  else if (f.field !== 'all') q.set('field', f.field);
  const qs = q.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}`);
}

/** where the shelves go in the grid (after this many videos); the grid packs the rows around them (site.css) */
const SHELF_AT = { sites: 8, games: 20 };

function Shelf({ title, icon, list, more }: { title: string; icon: React.ReactNode; list: SiteCard[]; more: string }) {
  return (
    <section className="shelf" aria-label={title}>
      <h2 className="shelf-h">{icon}<span>{title}</span><a href={more}>すべて表示</a></h2>
      <Scroller className="shelf-row">
        {list.map((_, i) => <ShortCard key={list[i].id} list={list} i={i} />)}
      </Scroller>
    </section>
  );
}

export function HomeFeed({ tiles, fields, sites, games }: { tiles: Tile[]; fields: FieldNav[]; sites: SiteCard[]; games: SiteCard[] }) {
  const [filter, setFilter] = useState<Filter>(NONE);
  useEffect(() => {
    const h = location.hash.slice(1);
    if (h === 'general' || h === 'demo') { location.replace(h === 'demo' ? '/sites?tab=demo' : '/sites'); return; }
    if (h === 'game') { location.replace('/games'); return; }
    if (h) history.replaceState(null, '', location.pathname + location.search);
    const f = fromUrl(fields);
    if (f === NONE) {
      if (/[?&](field|stack)=/.test(location.search)) toUrl(NONE); // a category that no longer exists
      return;
    }
    const raf = requestAnimationFrame(() => setFilter(f));
    return () => cancelAnimationFrame(raf);
  }, [fields]);

  const pick = (f: Filter) => { setFilter(f); toUrl(f); scrollTo({ top: 0 }); };
  const field = fields.find((f) => f.key === filter.field);
  const stacks = field ? field.stacks : fields.flatMap((f) => f.stacks).sort((a, b) => b.n - a.n);
  const shown = filter.stack !== 'all' ? tiles.filter((t) => t.stack === filter.stack)
    : filter.field !== 'all' ? tiles.filter((t) => t.field === filter.field) : tiles;
  const all = filter === NONE || (filter.field === 'all' && filter.stack === 'all');

  const items: React.ReactNode[] = shown.map((t, i) => <VideoTile key={t.id} t={t} priority={i < 4} />);
  if (all) {
    if (games.length) items.splice(Math.min(SHELF_AT.games, items.length), 0, <Shelf key="games" title="ゲーム" icon={<Game />} list={games} more="/games" />);
    if (sites.length) items.splice(Math.min(SHELF_AT.sites, items.length), 0, <Shelf key="sites" title="公開中のサイト・デモ" icon={<Browser />} list={sites} more="/sites" />);
  }

  return (
    <PreviewProvider>
      <div className="chips-bar">
        <Scroller className="chips" label="絞り込み">
          <button type="button" className="chip" aria-pressed={all} onClick={() => pick(NONE)}>すべて</button>
          {fields.map((f) => (
            <button key={f.key} type="button" className="chip" aria-pressed={filter.field === f.key}
              onClick={() => pick(filter.field === f.key && filter.stack === 'all' ? NONE : { field: f.key, stack: 'all' })}>{f.label}</button>
          ))}
          <span className="chip-sep" aria-hidden="true" />
          {stacks.map((s) => (
            <button key={s.key} type="button" className="chip" aria-pressed={filter.stack === s.key}
              onClick={() => pick(filter.stack === s.key ? { field: s.field!, stack: 'all' } : { field: s.field!, stack: s.key })}>{s.label}</button>
          ))}
        </Scroller>
      </div>
      <div className="grid feed">{items}</div>
    </PreviewProvider>
  );
}
