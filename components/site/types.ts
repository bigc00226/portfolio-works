/* The plain data the server pages pass to the client components of the site (built in lib/feed.ts). */
import type { SiteEntry } from '@/lib/registry';

/** one video as a card of the grids and lists */
export type Tile = {
  id: string;
  title: string;
  /** the client — shown where a video site shows the channel's name */
  client: string;
  tool: string;
  stack: string;
  stackLabel: string;
  /** the stack's colour (lib/categories.ts) */
  color: string;
  field: string;
  fieldLabel: string;
  /** ms */
  duration: number;
  chapters: number;
};

/** a video card of the search results: with its summary and tags, and all of its words for matching */
export type SearchTile = Tile & { summary: string; tags: string[]; words: string };

/** a site / demo / game with the size of its whole-page preview (the thumbnail scrolls through it on hover) */
/** what the pages get of a site: everything but the stack (not shown for sites, demos or games — content/sites.ts) and
 *  the raw favicon (a framework's default one would name the framework; the cards use `logo`) */
export type SiteCard = Omit<SiteEntry, 'stack' | 'dismiss' | 'icon'> & { full: { width: number; height: number }; scrollSec: number; kind: 'general' | 'demo' | 'game' };

/** a field or a stack of the guide and the chips, with its number of videos */
export type Cat = { key: string; label: string; color: string; n: number; field?: string };
export type FieldNav = Cat & { stacks: Cat[] };

/** an entry of the search box's suggestions */
export type Suggestion = { text: string; kind: 'video' | 'stack' | 'site' };
