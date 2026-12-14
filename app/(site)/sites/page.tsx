/* /sites — the sites and systems made so far, and the live demos (content/sites.ts links / demos). */
import type { Metadata } from 'next';
import { tabs } from '@/lib/registry';
import { siteCards } from '@/lib/feed';
import { SitesFeed } from '@/components/site/SitesFeed';

export const metadata: Metadata = { title: '制作実績・デモ' };

export default function SitesPage() {
  const s = siteCards();
  const tab = (k: string) => tabs.find((t) => t.key === k)!;
  return (
    <SitesFeed
      title="制作実績・デモ"
      lead={`${tab('general').lead}`}
      groups={[
        { key: 'general', label: tab('general').title, list: s.general },
        { key: 'demo', label: tab('demo').title, list: s.demo },
      ].filter((g) => g.list.length)}
    />
  );
}
