'use client';
/* The sites, demos and games as cards; each one opens the live preview (Preview.tsx).
   SiteTile: the grid card — the PC screenshot, which scrolls through the whole page on hover, the site's icon, name,
   subtitle and address. ShortCard: the tall card of the shelves (the smartphone screenshot). SiteRow: a search result.
   No card names the technologies a site is built with (2026-12-14: the stack is shown for the videos only). */
import Image from 'next/image';
import type { SiteCard } from './types';
import { usePreview } from './Preview';
import { paths, host } from '@/lib/paths';
import { Ext, Game as GameIcon, Lock, Play } from './icons';

const KIND = { general: '制作実績', demo: 'デモ', game: 'ゲーム' } as const;

export function SiteTile({ list, i }: { list: SiteCard[]; i: number }) {
  const open = usePreview();
  const s = list[i];
  const game = s.kind === 'game';
  return (
    <div className="tile stile">
      <button type="button" className="thumb sthumb" data-site={s.id} onClick={() => open(list, i)}
        aria-label={game ? `${s.name} を遊ぶ` : `${s.name} のライブプレビューを開く`}
        style={{ '--dur': `${s.scrollSec.toFixed(2)}s`, '--accent': s.accent || '#888' } as React.CSSProperties}>
        {game
          ? <Image src={paths.siteShot(s.id, 'pc')} alt="" fill sizes="(max-width: 559px) 100vw, (max-width: 1099px) 50vw, 34vw" />
          : <Image className="sfull" src={paths.siteShot(s.id, 'full')} alt="" width={s.full.width} height={s.full.height} sizes="(max-width: 559px) 100vw, (max-width: 1099px) 50vw, 34vw" />}
        <span className="dur">{game ? <><GameIcon />遊べる</> : <><Play />ライブ</>}</span>
      </button>
      <div className="tile-info">
        <span className="tile-av sicon"><Image src={s.logo} alt="" width={36} height={36} unoptimized /></span>
        <div className="tile-text">
          <h3><button type="button" onClick={() => open(list, i)} title={`${s.name} ― ${s.title}`}>{s.name} ― {s.title}</button></h3>
          <p className="tile-ch">{game ? s.tags.slice(0, 3).join(' ・ ') : host(s.url)}</p>
          {/* what it does, never how it is built: the stack is shown for the videos only */}
          <p className="tile-meta">{KIND[s.kind]}<span className="sep">•</span>{game ? 'このサイトで遊べます' : s.tags.slice(0, 2).join(' ・ ')}</p>
          {s.note && <p className="tile-note"><Lock />{s.note}</p>}
        </div>
      </div>
    </div>
  );
}

export function ShortCard({ list, i }: { list: SiteCard[]; i: number }) {
  const open = usePreview();
  const s = list[i];
  return (
    <button type="button" className="short" data-site={s.id} onClick={() => open(list, i, 'sp')} title={`${s.name} ― ${s.title}`}>
      <span className="short-thumb"><Image src={paths.siteShot(s.id, 'sp')} alt="" fill sizes="210px" /></span>
      <b>{s.name}</b>
      <span>{s.title}</span>
    </button>
  );
}

export function SiteRow({ list, i }: { list: SiteCard[]; i: number }) {
  const open = usePreview();
  const s = list[i];
  return (
    <div className="vrow">
      <button type="button" className="thumb" data-site={s.id} onClick={() => open(list, i)} aria-label={`${s.name} のライブプレビューを開く`}>
        <Image src={paths.siteShot(s.id, 'pc')} alt="" fill sizes="(max-width: 599px) 100vw, 360px" />
        <span className="dur">{KIND[s.kind]}</span>
      </button>
      <div className="vrow-text">
        <h3><button type="button" onClick={() => open(list, i)}>{s.name} ― {s.title}</button></h3>
        <p className="vrow-meta">{KIND[s.kind]}<span className="sep">•</span>{s.tags.slice(0, 3).join(' ・ ')}</p>
        <p className="vrow-ch"><Image src={s.logo} alt="" width={24} height={24} unoptimized /><span>{s.kind === 'game' ? 'このサイトのゲーム' : host(s.url)}</span></p>
        <p className="vrow-sum">{s.summary}</p>
        {s.kind !== 'game' && <p className="vrow-links"><a href={s.url} target="_blank" rel="noopener">サイトを開く<Ext /></a></p>}
      </div>
    </div>
  );
}
