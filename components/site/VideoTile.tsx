/* One video as a card: the thumbnail with a faint play mark and its length, then the channel's avatar, the title, the client and the stack.
   `row`: the wide card of the search results (thumbnail on the left, with the summary). `compact`: the list beside
   the player. No dates (the list page has never shown them). */
import Image from 'next/image';
import type { Tile } from './types';
import { paths, fmtTime } from '@/lib/paths';
import { Avatar } from './Avatar';
import { CHANNEL } from '@/lib/brand';
import { PlayGlyph } from './icons';

const Thumb = ({ t, sizes, priority }: { t: Tile; sizes: string; priority?: boolean }) => (
  <a className="thumb" href={paths.watch(t.id)} tabIndex={-1} aria-hidden="true">
    <Image src={paths.thumb(t.id)} alt="" fill sizes={sizes} priority={priority} />
    <span className="tplay"><PlayGlyph /></span>
    {t.duration > 0 && <span className="dur">{fmtTime(t.duration)}</span>}
  </a>
);

const Stack = ({ t }: { t: Tile }) => (
  <span className="stk"><i style={{ '--c': t.color } as React.CSSProperties} />{t.stackLabel}<span className="sep">•</span>{t.fieldLabel}</span>
);

export function VideoTile({ t, priority }: { t: Tile; priority?: boolean }) {
  return (
    <div className="tile">
      <Thumb t={t} priority={priority} sizes="(max-width: 559px) 100vw, (max-width: 1099px) 50vw, (max-width: 1599px) 34vw, 26vw" />
      <div className="tile-info">
        <a className="tile-av" href="/about" tabIndex={-1} aria-hidden="true"><Avatar size={36} /></a>
        <div className="tile-text">
          <h3><a href={paths.watch(t.id)} title={t.title}>{t.title}</a></h3>
          <p className="tile-ch">{t.client}</p>
          <p className="tile-meta"><Stack t={t} /></p>
        </div>
      </div>
    </div>
  );
}

export function VideoRow({ t, summary }: { t: Tile; summary?: string }) {
  return (
    <div className="vrow">
      <Thumb t={t} sizes="(max-width: 599px) 100vw, 360px" />
      <div className="vrow-text">
        <h3><a href={paths.watch(t.id)} title={t.title}>{t.title}</a></h3>
        <p className="vrow-meta"><Stack t={t} /><span className="sep">•</span>{t.chapters} チャプター</p>
        <p className="vrow-ch"><Avatar size={24} /><span>{CHANNEL.name}</span><span className="sep">•</span><span>{t.client}</span></p>
        {summary && <p className="vrow-sum">{summary}</p>}
      </div>
    </div>
  );
}

export function VideoCompact({ t }: { t: Tile }) {
  return (
    <a className="vcompact" href={paths.watch(t.id)} title={t.title}>
      <span className="thumb">
        <Image src={paths.thumb(t.id)} alt="" fill sizes="168px" />
        <span className="tplay"><PlayGlyph /></span>
        {t.duration > 0 && <span className="dur">{fmtTime(t.duration)}</span>}
      </span>
      <span className="vcompact-text">
        <b>{t.title}</b>
        <span>{t.client}</span>
        <span><Stack t={t} /></span>
      </span>
    </a>
  );
}
