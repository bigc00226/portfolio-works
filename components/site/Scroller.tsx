'use client';
/* A row that scrolls sideways (the chips, the shelves), with round arrow buttons at the ends while there is more to
   see that way — the scroll bar itself is hidden. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Next, Prev } from './icons';

export function Scroller({ className = '', label, children }: { className?: string; label?: string; children: React.ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    const start = el.scrollLeft <= 2, end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEnds((o) => (o.start === start && o.end === end ? o : { start, end }));
  }, []);
  useEffect(() => {
    const el = row.current!;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    [...el.children].forEach((c) => ro.observe(c));
    el.addEventListener('scroll', measure, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener('scroll', measure); };
  }, [measure]);
  const go = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className={`scroller ${className}`}>
      <div className="scroller-row" ref={row} role={label ? 'group' : undefined} aria-label={label}>{children}</div>
      {!ends.start && <button type="button" className="scroller-arrow prev" aria-label="前へ" onClick={() => go(-1)}><Prev /></button>}
      {!ends.end && <button type="button" className="scroller-arrow next" aria-label="次へ" onClick={() => go(1)}><Next /></button>}
    </div>
  );
}
