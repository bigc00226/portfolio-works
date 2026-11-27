'use client';
/* 特別: the filter of the videos in two levels (lib/categories.ts; home.css .vfilter).
   1. 分野: すべて / ウェブ制作 / システム開発 / モバイルアプリ / AI — each with its number of videos and its first stacks.
   2. スタック: the stacks of the chosen field (after its すべて), or, while すべて is chosen, every stack, grouped by field.
      A group's heading is bound to its first chip, so it never stays alone at the end of a line.
   Built for many categories:
   - Wide screens: the stacks wrap onto at most two lines. The rest fold into 「すべて表示 +N」 at the end of the second line.
     This is measured before paint, and again when the width changes or the fonts load. A chosen stack that would fold
     unfolds the list; choosing another field folds it again.
   - Narrow screens (≤760px): each level is one line that scrolls sideways, with snap and faded edges while there is
     more. The chosen chip is scrolled into view.
   - Keyboard: each level is a radio group. ← → ↑ ↓ Home End move and choose; Tab moves on.
   - The choice is announced below the chips; Library keeps it in the URL (?field= / ?stack=). */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FieldGroup } from '@/lib/categories';
import { Close, FieldIconOf } from './icons';

/** 'all' or a key of lib/categories.ts */
export type Filter = { field: string; stack: string };
export const NO_FILTER: Filter = { field: 'all', stack: 'all' };

const NARROW = '(max-width: 760px)'; // the same switch as in home.css
type Css = React.CSSProperties & Record<`--${string}`, string | number>;
type StackItem = { key: string; field: string; label: string; sub?: string; color: string; n: number; all?: boolean };
/** one piece of the stack line: a chip, or a group's heading with its first chip (they wrap and fold together) */
type Unit = { key: string; head?: { label: string; color: string }; chip: StackItem };

const peekOf = (g: FieldGroup) => g.stacks.slice(0, 2).map((s) => s.label).join('・') + (g.stacks.length > 2 ? ` ほか ${g.stacks.length - 2}` : '');
const radiosIn = (el: HTMLElement) => (el.matches('[role="radio"]') ? 1 : el.querySelectorAll('[role="radio"]').length);

/** faded edges of a row that scrolls sideways: data-l / data-r while there is more on that side */
function fade(el: HTMLElement | null) {
  if (!el) return;
  const max = el.scrollWidth - el.clientWidth;
  el.toggleAttribute('data-l', max > 2 && el.scrollLeft > 2);
  el.toggleAttribute('data-r', max > 2 && el.scrollLeft < max - 2);
}

/** scroll a row sideways so that its chosen item is in view (never the page) */
function reveal(row: HTMLElement | null, smooth: boolean) {
  const on = row?.querySelector<HTMLElement>('[aria-checked="true"]');
  if (!row || !on || row.scrollWidth <= row.clientWidth) return;
  const box = on.closest<HTMLElement>('[data-unit]') ?? on;
  const pad = 18, l = box.offsetLeft - pad, r = box.offsetLeft + box.offsetWidth + pad - row.clientWidth;
  const to = l < row.scrollLeft ? l : r > row.scrollLeft ? r : null;
  if (to != null) row.scrollTo({ left: to, behavior: smooth ? 'smooth' : 'instant' });
}

/** ← → ↑ ↓ Home End inside a radio group (folded chips are skipped) */
function onRadioKeys(e: React.KeyboardEvent<HTMLElement>) {
  const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')].filter((r) => !r.closest('[data-off]'));
  const i = radios.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  const to = ({ ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: radios.length - 1 } as Record<string, number>)[e.key];
  if (to == null) return;
  e.preventDefault();
  const b = radios[(to + radios.length) % radios.length];
  b.focus();
  b.click();
}

export function VideoFilter({ groups, total, value, onChange }: { groups: FieldGroup[]; total: number; value: Filter; onChange: (f: Filter) => void }) {
  // the stacks of a field stay unfolded until another field is chosen
  const [openFor, setOpenFor] = useState<string | null>(null);
  const expanded = openFor === value.field;
  const fieldsEl = useRef<HTMLDivElement>(null);
  const stacksEl = useRef<HTMLDivElement>(null);
  const moreEl = useRef<HTMLButtonElement>(null);
  const moreN = useRef<HTMLSpanElement>(null);
  const refocus = useRef(false);
  const lastW = useRef(0);
  const g = groups.find((x) => x.key === value.field) ?? null;
  const stack = g?.stacks.find((s) => s.key === value.stack) ?? null;
  const stackCount = groups.reduce((s, x) => s + x.stacks.length, 0);

  const fields = [
    { key: 'all', label: 'すべて', color: 'var(--accent-text)', n: total, peek: `${groups.length} 分野・${stackCount} スタック` },
    ...groups.map((x) => ({ key: x.key, label: x.label, color: x.color, n: x.n, peek: peekOf(x) })),
  ];
  const units: Unit[] = g
    ? [{ key: 'all', label: 'すべて', color: g.color, n: g.n, all: true }, ...g.stacks].map((s) => ({ key: s.key, chip: { ...s, field: g.key } }))
    : groups.flatMap((x) => x.stacks.map((s, i) => ({ key: s.key, head: i === 0 ? { label: x.label, color: x.color } : undefined, chip: { ...s, field: x.key } })));
  const isOn = (c: StackItem) => !!g && (c.all ? value.stack === 'all' : value.stack === c.key);
  const anyOn = units.some((u) => isOn(u.chip));

  const change = (next: Filter) => {
    if (next.field !== value.field) setOpenFor(null);
    onChange(next);
  };
  const pickField = (key: string) => { if (key !== value.field) change({ field: key, stack: 'all' }); };
  const pickStack = (c: StackItem) => {
    const next = { field: c.field, stack: c.all ? 'all' : c.key };
    if (next.field === value.field && next.stack === value.stack) return;
    // choosing in the すべて list replaces the list: keep the focus on the chosen chip (it is a new element)
    refocus.current = document.activeElement?.closest('.vf-stacks') != null;
    change(next);
  };

  /* wide screens: at most two lines of stacks, the rest folded behind 「すべて表示 +N」 at the end of the second line */
  const measure = useCallback(() => {
    const box = stacksEl.current, more = moreEl.current;
    if (!box || !more) return;
    const parts = [...box.querySelectorAll<HTMLElement>('[data-unit]')];
    parts.forEach((c) => c.removeAttribute('data-off'));
    more.removeAttribute('data-show');
    if (matchMedia(NARROW).matches || !parts.length) { fade(box); fade(fieldsEl.current); return; }
    const mid = (el: HTMLElement) => el.offsetTop + el.offsetHeight / 2;
    const lines: number[] = [];
    parts.forEach((c) => { const y = mid(c); if (!lines.some((l) => Math.abs(l - y) < 12)) lines.push(y); });
    lines.sort((a, b) => a - b);
    if (lines.length <= 2) return;
    more.setAttribute('data-show', '');
    if (expanded) return;
    const limit = lines[1] + 12;
    if (moreN.current) moreN.current.textContent = `+${stackCount}`; // the widest label while making room for it
    let k = parts.findIndex((c) => mid(c) > limit);
    parts.slice(k).forEach((c) => c.setAttribute('data-off', ''));
    while (k > 1 && mid(more) > limit) parts[--k].setAttribute('data-off', '');
    const folded = parts.slice(k);
    if (moreN.current) moreN.current.textContent = `+${folded.reduce((s, c) => s + radiosIn(c), 0)}`;
    if (folded.some((c) => c.querySelector('[aria-checked="true"]') || c.matches('[aria-checked="true"]'))) setOpenFor(value.field);
  }, [expanded, value.field, stackCount]);

  useLayoutEffect(() => {
    measure();
    if (refocus.current) {
      refocus.current = false;
      stacksEl.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    }
  }, [measure, groups, value.stack]);

  // again when the width changes (not the height: folding changes it) and once the fonts are in
  useEffect(() => {
    const box = stacksEl.current;
    if (!box) return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      if (w !== lastW.current) { lastW.current = w; measure(); }
    });
    ro.observe(box);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  // narrow screens: keep the chosen chips in view
  const first = useRef(true);
  useEffect(() => {
    reveal(fieldsEl.current, !first.current);
    reveal(stacksEl.current, !first.current);
    fade(fieldsEl.current);
    fade(stacksEl.current);
    first.current = false;
  }, [value.field, value.stack]);

  const chip = (c: StackItem, i: number, unit: boolean) => (
    <button key={`${c.field}/${c.key}`} type="button" role="radio" aria-checked={isOn(c)} data-unit={unit ? '' : undefined}
      tabIndex={isOn(c) || (!anyOn && i === 0) ? 0 : -1} className={`vf-chip${c.all ? ' all' : ''}`}
      aria-label={`${c.all ? `${g?.label ?? ''}のすべて` : c.label}${c.sub ? `（${c.sub}）` : ''} ${c.n} 本`}
      style={{ '--c': c.color, '--i': i } as Css} onClick={() => pickStack(c)}>
      <i />{c.label}{c.sub && <small>{c.sub}</small>}<span className="vf-n">{c.n}</span>
    </button>
  );
  const n = stack ? stack.n : g ? g.n : total;
  return (
    <div className="vfilter" role="group" aria-label="制作動画の絞り込み">
      <div className="vf-fields" role="radiogroup" aria-label="分野" ref={fieldsEl} onKeyDown={onRadioKeys} onScroll={(e) => fade(e.currentTarget)}
        style={{ '--nf': fields.length } as Css}>
        {fields.map((f) => {
          const on = value.field === f.key;
          return (
            <button key={f.key} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className="vf-field"
              aria-label={`${f.label} ${f.n} 本（${f.peek}）`} style={{ '--c': f.color } as Css} onClick={() => pickField(f.key)}>
              <span className="vf-ic"><FieldIconOf field={f.key} /></span>
              <span className="vf-tx">
                <span className="vf-name">{f.label}<span className="vf-n">{f.n}</span></span>
                <span className="vf-peek">{f.peek}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="vf-stacks" role="radiogroup" aria-label={g ? `${g.label}のスタック` : 'スタック（すべての分野）'} ref={stacksEl}
        onKeyDown={onRadioKeys} onScroll={(e) => fade(e.currentTarget)}>
        {units.map((u, i) => u.head ? (
          <span key={`unit-${u.chip.field}`} className="vf-unit" data-unit="">
            <span className="vf-group" aria-hidden="true" style={{ '--c': u.head.color, '--i': i } as Css}>{u.head.label}</span>
            {chip(u.chip, i, false)}
          </span>
        ) : chip(u.chip, i, true))}
        <button type="button" className="vf-more" ref={moreEl} aria-expanded={expanded} onClick={() => setOpenFor(expanded ? null : value.field)}>
          {expanded ? '折りたたむ' : <>すべて表示<span className="vf-n" ref={moreN} /></>}
        </button>
      </div>
      <div className="vf-status">
        <p aria-live="polite" aria-atomic="true">
          {g ? <><b>{g.label}</b>{stack && <><span className="vf-sep">›</span><b>{stack.label}</b></>}</> : <b>すべての分野</b>}
          <span className="vf-count"><b>{n}</b> 本</span>
        </p>
        {value.field !== 'all' && <button type="button" className="vf-reset" onClick={() => change(NO_FILTER)}><Close />絞り込みを解除</button>}
      </div>
    </div>
  );
}
