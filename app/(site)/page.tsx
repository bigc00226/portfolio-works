/* / — the home page: every video, newest first, with chips to narrow them down (components/site/HomeFeed.tsx). */
import { videos } from '@/lib/registry';
import { fieldNav, siteCards, tileOf } from '@/lib/feed';
import { HomeFeed } from '@/components/site/HomeFeed';

export default function Home() {
  const s = siteCards();
  return <HomeFeed tiles={videos.map(tileOf)} fields={fieldNav()} sites={[...s.general, ...s.demo]} games={s.game} />;
}
