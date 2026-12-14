/* /games — the games of this site (content/sites.ts games; each plays in the live preview). */
import type { Metadata } from 'next';
import { tabs } from '@/lib/registry';
import { siteCards } from '@/lib/feed';
import { SitesFeed } from '@/components/site/SitesFeed';

export const metadata: Metadata = { title: 'ゲーム' };

export default function GamesPage() {
  const game = tabs.find((t) => t.key === 'game')!;
  return <SitesFeed title={game.title} lead={game.lead} groups={[{ key: 'game', label: game.title, list: siteCards().game }]} />;
}
