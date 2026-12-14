'use client';
/* /sites and /games: a short head, the chips (on /sites: すべて / 制作実績 / デモ, kept in ?tab=demo) and the grid of site
   cards; every card opens the live preview, whose ‹ › go through the cards shown. */
import { useEffect, useState } from 'react';
import type { SiteCard } from './types';
import { SiteTile } from './SiteTiles';
import { PreviewProvider } from './Preview';

type Group = { key: string; label: string; list: SiteCard[] };

export function SitesFeed({ title, lead, groups }: { title: string; lead: string; groups: Group[] }) {
  const [tab, setTab] = useState('all');
  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (!t || !groups.some((g) => g.key === t)) return;
    const raf = requestAnimationFrame(() => setTab(t));
    return () => cancelAnimationFrame(raf);
  }, [groups]);
  const pick = (k: string) => {
    setTab(k);
    const q = new URLSearchParams(location.search);
    if (k === 'all') q.delete('tab'); else q.set('tab', k);
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  };
  const list = tab === 'all' ? groups.flatMap((g) => g.list) : groups.find((g) => g.key === tab)?.list ?? [];
  return (
    <PreviewProvider>
      <header className="feed-head">
        <h1>{title}</h1>
        <p>{lead}</p>
      </header>
      {groups.length > 1 && (
        <div className="chips-bar">
          <div className="chips static">
            <button type="button" className="chip" aria-pressed={tab === 'all'} onClick={() => pick('all')}>すべて<small>{groups.reduce((n, g) => n + g.list.length, 0)}</small></button>
            {groups.map((g) => (
              <button key={g.key} type="button" className="chip" aria-pressed={tab === g.key} onClick={() => pick(g.key)}>{g.label}<small>{g.list.length}</small></button>
            ))}
          </div>
        </div>
      )}
      <div className="grid sites" key={tab}>
        {list.map((s, i) => <SiteTile key={s.id} list={list} i={i} />)}
      </div>
    </PreviewProvider>
  );
}
