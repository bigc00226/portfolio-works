/*
 * The registries (lib/registry.ts) shaped for the pages of the site: video cards, site cards, the guide's categories,
 * the search box's suggestions and the order of the videos beside a video. Server-side only.
 */
import 'server-only';
import { videos, sites, type VideoEntry, type SiteEntry } from './registry';
import { fieldOf, groupByField, stackOf } from './categories';
import { paths } from './paths';
import { webpSize } from './image-size';
import { norm } from './text';
import type { FieldNav, SearchTile, SiteCard, Suggestion, Tile } from '@/components/site/types';

export function tileOf(v: VideoEntry): Tile {
  const s = stackOf(v.stack);
  return {
    id: v.id, title: v.title, client: v.client, tool: v.tool,
    stack: s.key, stackLabel: s.label, color: s.color, field: s.field, fieldLabel: fieldOf(s.field).label,
    duration: v.duration, chapters: v.chapterList.length,
  };
}

export function searchTileOf(v: VideoEntry): SearchTile {
  const t = tileOf(v);
  const words = norm([t.title, t.client, t.tool, t.stackLabel, t.fieldLabel, stackOf(v.stack).sub ?? '', v.summary, ...v.tags, ...v.chapters].join(' '));
  return { ...t, summary: v.summary, tags: v.tags, words };
}

/** a site card with the size of its whole-page preview (the hover scroll runs longer on longer pages).
 *  The stack is left out here, so it is in no page and no data sent to the browser (shown for the videos only); so is
 *  the raw favicon, which may be a framework's default (the cards show `logo`) */
export function siteCard(s: SiteEntry, kind: SiteCard['kind']): SiteCard {
  const shown: Partial<SiteEntry> = { ...s };
  delete shown.stack; delete shown.dismiss; delete shown.icon;
  const full = webpSize(paths.siteShot(s.id, 'full')) ?? { width: 1440, height: 2400 };
  const r = full.height / full.width;
  return { ...(shown as Omit<SiteEntry, 'stack' | 'dismiss' | 'icon'>), full, scrollSec: Math.min(8, Math.max(2.4, (r - 0.625) * 4)), kind };
}

export const siteCards = () => ({
  general: sites.general.map((s) => siteCard(s, 'general')),
  demo: sites.demo.map((s) => siteCard(s, 'demo')),
  game: sites.game.map((s) => siteCard(s, 'game')),
});

/** the fields with their stacks (most videos first), for the guide and the chips */
export function fieldNav(): FieldNav[] {
  return groupByField(videos).map((g) => ({
    key: g.key, label: g.label, color: g.color, n: g.n,
    stacks: g.stacks.map((s) => ({ key: s.key, label: s.label, color: s.color, n: s.n, field: g.key })),
  }));
}

/** what the search box suggests: the stacks, the videos' titles, the sites' and games' names */
export function suggestions(): Suggestion[] {
  const out: Suggestion[] = [];
  const seen = new Set<string>();
  const add = (text: string, kind: Suggestion['kind']) => { const k = norm(text); if (!seen.has(k)) { seen.add(k); out.push({ text, kind }); } };
  fieldNav().forEach((f) => { add(f.label, 'stack'); f.stacks.forEach((s) => add(s.label, 'stack')); });
  videos.forEach((v) => add(v.title, 'video'));
  Object.values(sites).flat().forEach((s) => add(s.name, 'site'));
  return out;
}

/** the videos beside a video: the same stack, then the same field, then the rest (newest first within each) */
export function relatedTo(v: VideoEntry): Tile[] {
  const field = stackOf(v.stack).field;
  const rank = (x: VideoEntry) => (x.stack === v.stack ? 0 : stackOf(x.stack).field === field ? 1 : 2);
  return videos.filter((x) => x.id !== v.id).map((x, i) => ({ x, i, r: rank(x) }))
    .sort((a, b) => a.r - b.r || a.i - b.i).map(({ x }) => tileOf(x));
}

export const totals = () => ({
  videos: videos.length,
  minutes: Math.round(videos.reduce((s, v) => s + v.duration, 0) / 60000),
  sites: sites.general.length + sites.demo.length,
  games: sites.game.length,
});
