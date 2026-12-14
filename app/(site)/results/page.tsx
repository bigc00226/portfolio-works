/* /results?search_query=… — the search (components/site/Results.tsx). The page is static: the words are read in the
   browser, so the results render there (Suspense). */
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { videos } from '@/lib/registry';
import { fieldNav, searchTileOf, siteCards } from '@/lib/feed';
import { Results } from '@/components/site/Results';

export const metadata: Metadata = { title: '検索', robots: { index: false } };

export default function ResultsPage() {
  const s = siteCards();
  return (
    <Suspense fallback={<div className="results" />}>
      <Results videos={videos.map(searchTileOf)} sites={[...s.general, ...s.demo, ...s.game]} fallback={fieldNav().map((f) => f.label)} />
    </Suspense>
  );
}
