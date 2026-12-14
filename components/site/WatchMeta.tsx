'use client';
/* WatchMeta, below the player: the title and the channel's row (avatar, name, the channel button) with share /
   open-the-site. WatchDesc, at the top of the right column (2026-12-14, the owner's wish; under the title on narrow
   screens): the description — the stack, hashtags, the summary, tools and client, and the chapters as times that play
   the video from there (window.__player, components/player/Player.tsx). The description opens with もっと見る. */
import { useEffect, useRef, useState } from 'react';
import type { Tile } from './types';
import { fmtTime } from '@/lib/paths';
import { trackEvent } from '@/lib/track-client';
import { CHANNEL } from '@/lib/brand';
import { Avatar } from './Avatar';
import { Check, Ext, Share } from './icons';

type PlayerApi = { seekTo: (ms: number, play?: boolean) => void };

export function WatchMeta({ t, url, total }: { t: Tile; url: string; total: number }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const link = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(link); } catch { prompt('この動画のリンク', link); return; }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2400);
  };

  return (
    <>
      <h1 className="w-title">{t.title}</h1>
      <div className="w-row">
        <div className="w-owner">
          <a href="/about" className="w-owner-av" aria-label={`${CHANNEL.name} のチャンネル`}><Avatar size={40} /></a>
          <div className="w-owner-text"><a href="/about"><b>{CHANNEL.name}</b></a><span>制作動画 {total} 本</span></div>
          <a className="pill strong" href="/about">チャンネル</a>
        </div>
        <div className="w-actions">
          <button type="button" className="pill" onClick={share}>{copied ? <Check /> : <Share />}{copied ? 'コピーしました' : '共有'}</button>
          {url && <a className="pill" href={url} target="_blank" rel="noopener"><Ext />サイトを開く</a>}
        </div>
      </div>
    </>
  );
}

type DescProps = { t: Tile; summary: string; tags: string[]; chapters: { t: number; name: string }[] };

export function WatchDesc({ t, summary, tags, chapters }: DescProps) {
  const [open, setOpen] = useState(false);
  const counted = useRef(false);

  // opening the description is what the admin counts as 詳細を開いた (the 'detail' event, once per page)
  const expand = () => {
    setOpen(true);
    if (!counted.current) { counted.current = true; trackEvent('detail', t.id); }
  };
  const play = (ms: number) => {
    (window as unknown as { __player?: PlayerApi }).__player?.seekTo(ms, true);
    scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section aria-label="この動画の説明" className={`desc${open ? ' open' : ''}`} onClick={() => { if (!open && !getSelection()?.toString()) expand(); }}>
        <p className="desc-top">
          <span>{t.stackLabel}</span><span>{t.fieldLabel}</span><span>{chapters.length} チャプター</span><span>{fmtTime(t.duration)}</span>
          {tags.slice(0, 3).map((x) => <a key={x} href={`/results?search_query=${encodeURIComponent(x)}`} onClick={(e) => e.stopPropagation()}>#{x.replace(/\s+/g, '')}</a>)}
        </p>
        <div className="desc-body">
          <p>{summary}</p>
          <p>使用ツール：{t.tool}<br />クライアント：{t.client}</p>
          {chapters.length > 0 && (
            <div className="desc-chaps">
              <p><b>チャプター</b></p>
              {chapters.map((c) => (
                <p key={c.t}><a href={`?t=${Math.round(c.t / 1000)}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); play(c.t); }}>{fmtTime(c.t)}</a> {c.name}</p>
              ))}
            </div>
          )}
          {tags.length > 3 && <p className="desc-tags">{tags.map((x) => <a key={x} href={`/results?search_query=${encodeURIComponent(x)}`} onClick={(e) => e.stopPropagation()}>#{x.replace(/\s+/g, '')}</a>)}</p>}
        </div>
        {open
          ? <button type="button" className="desc-toggle" onClick={(e) => { e.stopPropagation(); setOpen(false); }}>一部を表示</button>
          : <button type="button" className="desc-toggle more">もっと見る</button>}
    </section>
  );
}
