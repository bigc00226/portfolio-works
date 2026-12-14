'use client';
/* /results?search_query=… — every word must appear in the video (title, client, tools, stack, summary, tags,
   chapters) or in the site / game (name, subtitle, summary, tags, address — never its stack); videos whose title holds the words come first. Chips: すべて / 動画 / サイト・ゲーム. */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { SearchTile, SiteCard } from './types';
import { VideoRow } from './VideoTile';
import { SiteRow } from './SiteTiles';
import { PreviewProvider } from './Preview';
import { matchesAll, norm, terms } from '@/lib/text';
import { Search } from './icons';

type Kind = 'all' | 'video' | 'site';

/** a site's address for the search, without the hosting service's domain: a search for "Vercel" would otherwise list
 *  the sites hosted there, and the stack of the sites / demos / games is not shown (videos only) */
const HOSTING = /\.(vercel\.app|netlify\.app|pages\.dev|github\.io|web\.app|firebaseapp\.com|onrender\.com|herokuapp\.com)(?=\/|$)/;
const ownHost = (u: string) => u.replace(/^https?:\/\//, '').replace(HOSTING, '');

export function Results({ videos, sites, fallback }: { videos: SearchTile[]; sites: SiteCard[]; fallback: string[] }) {
  const q = useSearchParams().get('search_query') ?? '';
  const [kind, setKind] = useState<Kind>('all');
  const siteWords = useMemo(() => sites.map((s) => norm([s.name, s.title, s.summary, ownHost(s.url), ...s.tags].join(' '))), [sites]);
  const words = terms(q);
  const vids = videos.map((v) => ({ v, r: matchesAll(norm(v.title), words) ? 0 : 1 }))
    .filter(({ v }) => matchesAll(v.words, words)).sort((a, b) => a.r - b.r).map(({ v }) => v);
  const sts = sites.filter((_, i) => matchesAll(siteWords[i], words));
  const none = !vids.length && !sts.length;
  return (
    <PreviewProvider>
      <div className="results">
        <div className="chips static">
          {([['all', 'すべて', vids.length + sts.length], ['video', '動画', vids.length], ['site', 'サイト・ゲーム', sts.length]] as const).map(([k, label, n]) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{label}<small>{n}</small></button>
          ))}
        </div>
        {!words.length ? (
          <div className="empty"><Search /><h2>検索する言葉を入力してください</h2><p>上の検索ボックスに、動画のタイトル・使った技術（Laravel・kintone など）・お客様の名前などを入力できます。</p></div>
        ) : none ? (
          <div className="empty">
            <Search /><h2>「{q}」に一致する結果は見つかりませんでした</h2>
            <p>ほかの言葉で検索するか、次の分野からお探しください。</p>
            <p className="empty-links">{fallback.map((f) => <a key={f} href={`/results?search_query=${encodeURIComponent(f)}`}>{f}</a>)}</p>
          </div>
        ) : (
          <>
            {kind !== 'site' && vids.map((v) => <VideoRow key={v.id} t={v} summary={v.summary} />)}
            {kind !== 'video' && sts.map((s, i) => <SiteRow key={s.id} list={sts} i={i} />)}
            {kind === 'video' && !vids.length && <p className="results-none">一致する動画はありません。</p>}
            {kind === 'site' && !sts.length && <p className="results-none">一致するサイト・ゲームはありません。</p>}
          </>
        )}
      </div>
    </PreviewProvider>
  );
}
