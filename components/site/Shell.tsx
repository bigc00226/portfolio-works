'use client';
/*
 * The frame of every page of the site, like a video site's: the masthead on top, the guide on the left, the page.
 *
 *   the guide          ≥ 1313 px: the full guide (240 px), or the mini guide (72 px) once the visitor folds it with the
 *                      ☰ button (kept in localStorage "pp-guide", set on <html data-guide> before the first paint)
 *                      792–1312 px: the mini guide; ☰ opens the full guide as a drawer over the page
 *                      < 792 px, and the player page at any width: no guide; ☰ opens the drawer
 *   the bottom bar     < 600 px (not on the player page): ホーム / 制作実績 / ゲーム / チャンネル
 *
 * Every link is a full page load on purpose: the visitor statistics count one view per page load (lib/track-client.ts).
 */
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { FieldNav, Suggestion } from './types';
import { Masthead } from './Masthead';
import { Logo } from './Avatar';
import { Browser, ChevDown, ChevUp, FieldIconOf, Game, Heart, Home, Info, Menu, Next, User } from './icons';
import { CHANNEL } from '@/lib/brand';

type Page = 'home' | 'sites' | 'games' | 'about' | 'other';
const MAIN: { key: Page; href: string; label: string; short: string; icon: React.ReactNode }[] = [
  { key: 'home', href: '/', label: 'ホーム', short: 'ホーム', icon: <Home /> },
  { key: 'sites', href: '/sites', label: '制作実績・デモ', short: '制作実績', icon: <Browser /> },
  { key: 'games', href: '/games', label: 'ゲーム', short: 'ゲーム', icon: <Game /> },
  { key: 'about', href: '/about', label: 'チャンネル', short: 'チャンネル', icon: <User /> },
];
const pageOf = (path: string): Page =>
  path === '/' ? 'home' : path.startsWith('/sites') ? 'sites' : path.startsWith('/games') ? 'games' : path.startsWith('/about') ? 'about' : 'other';

const STACKS_SHOWN = 7;

function GuideItems({ page, fields, note, year }: { page: Page; fields: FieldNav[]; note: string; year: number }) {
  const [more, setMore] = useState(false);
  const stacks = fields.flatMap((f) => f.stacks).sort((a, b) => b.n - a.n);
  return (
    <>
      <section className="g-sec">
        {MAIN.slice(0, 3).map((m) => (
          <a key={m.key} className="g-item" href={m.href} aria-current={page === m.key ? 'page' : undefined}>{m.icon}<span>{m.label}</span></a>
        ))}
      </section>
      <section className="g-sec">
        <h3><a href="/about">チャンネル<Next /></a></h3>
        <a className="g-item" href="/about" aria-current={page === 'about' ? 'page' : undefined}><User /><span>{CHANNEL.name}</span></a>
        <a className="g-item" href="/about#profile"><Heart /><span>自己紹介</span></a>
        <a className="g-item" href="/about#process"><Info /><span>収録している工程</span></a>
      </section>
      <section className="g-sec">
        <h3>分野</h3>
        {fields.map((f) => (
          <a key={f.key} className="g-item" href={`/?field=${f.key}`}>
            <span className="g-cat" style={{ '--c': f.color } as React.CSSProperties}><FieldIconOf field={f.key} /></span>
            <span>{f.label}</span><small>{f.n}</small>
          </a>
        ))}
      </section>
      <section className="g-sec">
        <h3>スタック</h3>
        {(more ? stacks : stacks.slice(0, STACKS_SHOWN)).map((s) => (
          <a key={s.key} className="g-item" href={`/?stack=${s.key}`}>
            <span className="g-dot" style={{ '--c': s.color } as React.CSSProperties}>{s.label.slice(0, 1)}</span>
            <span>{s.label}</span><small>{s.n}</small>
          </a>
        ))}
        {stacks.length > STACKS_SHOWN && (
          <button type="button" className="g-item" onClick={() => setMore((m) => !m)} aria-expanded={more}>
            {more ? <ChevUp /> : <ChevDown />}<span>{more ? '一部を表示' : `もっと見る（${stacks.length - STACKS_SHOWN}）`}</span>
          </button>
        )}
      </section>
      <footer className="g-foot">
        <p><a href="/about#profile">自己紹介</a><a href="/about">概要</a><a href="/sites">制作実績</a><a href="/sites?tab=demo">デモ</a><a href="/games">ゲーム</a></p>
        {note && <p>{note}</p>}
        <p>© {year} {CHANNEL.name}</p>
      </footer>
    </>
  );
}

export function Shell({ fields, suggest, note, year, children }: { fields: FieldNav[]; suggest: Suggestion[]; note: string; year: number; children: React.ReactNode }) {
  const path = usePathname();
  const page = pageOf(path);
  const watch = path.startsWith('/watch/');
  const [drawer, setDrawer] = useState(false);

  const toggleGuide = () => {
    // wide screens (not the player page): fold / unfold the guide in place, and remember it
    if (!watch && matchMedia('(min-width: 1313px)').matches) {
      const d = document.documentElement, mini = d.dataset.guide !== 'mini';
      d.dataset.guide = mini ? 'mini' : 'full';
      try { localStorage.setItem('pp-guide', d.dataset.guide); } catch { /* private mode */ }
      return;
    }
    setDrawer((o) => !o);
  };
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    const onWide = () => { if (!watch && matchMedia('(min-width: 1313px)').matches) setDrawer(false); };
    document.addEventListener('keydown', onKey);
    addEventListener('resize', onWide);
    document.documentElement.classList.add('drawer-lock');
    return () => { document.removeEventListener('keydown', onKey); removeEventListener('resize', onWide); document.documentElement.classList.remove('drawer-lock'); };
  }, [drawer, watch]);

  return (
    <div className={`app${watch ? ' is-watch' : ''}`}>
      <Masthead suggest={suggest} onGuide={toggleGuide} />
      {!watch && (
        <>
          <nav className="guide" aria-label="メニュー"><GuideItems page={page} fields={fields} note={note} year={year} /></nav>
          <nav className="mini-guide" aria-label="メニュー">
            {MAIN.map((m) => (
              <a key={m.key} href={m.href} aria-current={page === m.key ? 'page' : undefined}>{m.icon}<span>{m.short}</span></a>
            ))}
          </nav>
        </>
      )}
      <div className={`drawer${drawer ? ' open' : ''}`} inert={!drawer} aria-hidden={!drawer}>
        <div className="drawer-head">
          <button type="button" className="ib" aria-label="ガイドを閉じる" onClick={() => setDrawer(false)}><Menu /></button>
          <Logo />
        </div>
        <nav className="drawer-body" aria-label="メニュー"><GuideItems page={page} fields={fields} note={note} year={year} /></nav>
      </div>
      <div className={`scrim${drawer ? ' on' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />
      <main className="page" id="content">{children}</main>
      {!watch && (
        <nav className="pivot" aria-label="メニュー">
          {MAIN.map((m) => (
            <a key={m.key} href={m.href} aria-current={page === m.key ? 'page' : undefined}>{m.icon}<span>{m.short}</span></a>
          ))}
        </nav>
      )}
    </div>
  );
}
