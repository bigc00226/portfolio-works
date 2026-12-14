'use client';
/* The masthead: the guide button and the logo, the search box in the middle, the theme switch and the channel's
   avatar. The search box suggests stacks, video titles and site names while typing (↑ ↓ to pick, Enter to search,
   / anywhere to type); a search opens /results?search_query=… On narrow screens the box folds into a button that
   opens it over the whole masthead. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Suggestion } from './types';
import { Avatar, Logo } from './Avatar';
import { ThemeToggle } from './ThemeToggle';
import { Back, Close, Menu, Search } from './icons';
import { matchesAll, norm, RESULTS, terms } from '@/lib/text';
import { CHANNEL } from '@/lib/brand';

const go = (q: string) => { if (q.trim()) location.href = RESULTS(q); };

function SearchBox({ suggest, onBack }: { suggest: Suggestion[]; onBack?: () => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const index = useMemo(() => suggest.map((s) => ({ ...s, n: norm(s.text) })), [suggest]);
  const list = useMemo(() => {
    const words = terms(q);
    if (!words.length) return [];
    const first = words[0];
    return index.filter((s) => matchesAll(s.n, words))
      .map((s) => ({ s, r: (s.n.startsWith(first) ? 0 : 2) + (s.kind === 'stack' ? 0 : 1) }))
      .sort((a, b) => a.r - b.r).slice(0, 10).map(({ s }) => s);
  }, [q, index]);

  // the results page: the box shows what was searched (after the first paint, like every value taken from the URL)
  useEffect(() => {
    if (location.pathname !== '/results') return;
    const v = new URLSearchParams(location.search).get('search_query') ?? '';
    const raf = requestAnimationFrame(() => setQ(v));
    return () => cancelAnimationFrame(raf);
  }, []);
  // "/" anywhere (but in a field) starts typing in the box
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || t?.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!list.length) return;
      e.preventDefault();
      setOpen(true);
      setSel((i) => (e.key === 'ArrowDown' ? (i + 1) % list.length : i <= 0 ? list.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      if (open) { setOpen(false); setSel(-1); } else input.current?.blur();
    }
  };
  const shown = open && list.length > 0;
  return (
    <form className="search" role="search" action="/results" onSubmit={(e) => { e.preventDefault(); go(sel >= 0 && list[sel] ? list[sel].text : q); }}>
      {onBack && <button type="button" className="ib search-back" aria-label="戻る" onClick={onBack}><Back /></button>}
      <div className={`search-box${shown ? ' open' : ''}`}>
        <span className="search-ic" aria-hidden="true"><Search /></span>
        <input ref={input} name="search_query" type="search" placeholder="検索" aria-label="検索" autoComplete="off" spellCheck={false}
          value={sel >= 0 && list[sel] ? list[sel].text : q} role="combobox" aria-expanded={shown} aria-controls="search-list"
          aria-activedescendant={sel >= 0 ? `sg-${sel}` : undefined} autoFocus={!!onBack}
          onChange={(e) => { setQ(e.target.value); setSel(-1); setOpen(true); }}
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => { setOpen(false); setSel(-1); }, 150)} onKeyDown={onKey} />
        {q && <button type="button" className="ib search-clear" aria-label="検索語句を消去" onClick={() => { setQ(''); setSel(-1); input.current?.focus(); }}><Close /></button>}
        {shown && (
          <ul className="search-list" id="search-list" role="listbox">
            {list.map((s, i) => (
              <li key={s.text} id={`sg-${i}`} role="option" aria-selected={i === sel} onMouseDown={(e) => { e.preventDefault(); go(s.text); }} onMouseEnter={() => setSel(i)}>
                <Search /><span>{s.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="submit" className="search-btn" aria-label="検索" title="検索"><Search /></button>
    </form>
  );
}

export function Masthead({ suggest, onGuide }: { suggest: Suggestion[]; onGuide: () => void }) {
  const [searching, setSearching] = useState(false);
  return (
    <header className={`mh${searching ? ' searching' : ''}`}>
      <div className="mh-start">
        <button type="button" className="ib mh-guide" aria-label="ガイド" title="ガイド" onClick={onGuide}><Menu /></button>
        <Logo />
      </div>
      <div className="mh-center">
        <SearchBox suggest={suggest} />
      </div>
      {searching && <div className="mh-search-over"><SearchBox suggest={suggest} onBack={() => setSearching(false)} /></div>}
      <div className="mh-end">
        <button type="button" className="ib mh-search-open" aria-label="検索" onClick={() => setSearching(true)}><Search /></button>
        <ThemeToggle />
        <a className="mh-av" href="/about" aria-label={`${CHANNEL.name} のチャンネル`} title={`${CHANNEL.name} のチャンネル`}><Avatar size={32} /></a>
      </div>
    </header>
  );
}
