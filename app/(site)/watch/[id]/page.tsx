import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { videos, getVideo } from '@/lib/registry';
import { relatedTo, tileOf } from '@/lib/feed';
import { stackOf, fieldOf } from '@/lib/categories';
import { Player } from '@/components/player/Player';
import { WatchMeta, WatchDesc } from '@/components/site/WatchMeta';
import { Related } from '@/components/site/Related';

export const generateStaticParams = () => videos.map((v) => ({ id: v.id }));

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = getVideo((await params).id);
  return { title: v ? v.title : '動画', description: v?.summary };
}

/** /watch/<id>?t=<seconds>&autoplay=1&captions=0 — the player with the title and the channel's row under it; on the
 *  right the description (since 2026-12-14) over the videos beside it. The grid of the three parts (site.css .watch)
 *  puts the right column under the title on narrow screens and under the player in theater mode. */
export default async function WatchPage({ params }: Props) {
  const v = getVideo((await params).id);
  if (!v) redirect('/');
  const t = tileOf(v);
  const related = relatedTo(v);
  const s = stackOf(v.stack), f = fieldOf(s.field);
  return (
    <div className="watch">
      <div className="watch-player">
        <Player
          key={v.id}
          video={{ id: v.id, title: v.title, client: v.client, tool: v.tool }}
          duration={v.duration}
          chapters={v.chapterList.map((c) => ({ t: c.t, title: c.name }))}
          endCards={related.slice(0, 4)}
          next={related[0] ? { id: related[0].id, title: related[0].title } : null}
        />
      </div>
      <div className="watch-meta">
        <WatchMeta t={t} url={v.url && !v.blurUrl ? v.url : ''} total={videos.length} />
      </div>
      <div className="watch-side">
        <WatchDesc t={t} summary={v.summary} tags={v.tags} chapters={v.chapterList.map((c) => ({ t: c.t, name: c.name }))} />
        <aside aria-label="ほかの動画">
          <Related tiles={related} stack={{ key: s.key, label: s.label }} field={{ key: f.key, label: f.label }} />
        </aside>
      </div>
    </div>
  );
}
