/*
 * The channel's branding, shared by the site, the player and the admin pages.
 *
 * The avatar is the site's logo (top left), the channel icon beside every video, the watermark in a corner of every
 * video (the player) and the favicon. The one shipped with the site is public/site/avatar.webp; the owner can upload
 * another one in /admin/settings (stored in the database, lib/server/brand.ts) — the pages always ask for AVATAR_URL
 * (app/brand/avatar/route.ts), which answers with the uploaded one or redirects to the shipped one.
 */

/** the channel (2026-12-14: renamed from Trust Portfolio). The owner's own profile is content/profile.ts */
export const CHANNEL = {
  name: 'Apple-Works',
  handle: '@apple-works',
  tagline: '制作の一部始終を録画した、動画のポートフォリオ',
};

/** the current avatar (uploaded in the admin, else the shipped one) */
export const AVATAR_URL = '/brand/avatar';
/** the avatar shipped with the site */
export const AVATAR_DEFAULT = '/site/avatar.webp';
/** { v, pos }: the avatar's version (for cache busting) and the watermark's corner — app/brand/config/route.ts */
export const BRAND_CONFIG_URL = '/brand/config';

/** the corner of the video the watermark sits in: top left / top right */
export type WatermarkPos = 'tl' | 'tr';
export const WATERMARK_POS: { key: WatermarkPos; label: string }[] = [
  { key: 'tr', label: '右上' },
  { key: 'tl', label: '左上' },
];
export const DEFAULT_WATERMARK: WatermarkPos = 'tr';
export const isWatermarkPos = (s: unknown): s is WatermarkPos => s === 'tl' || s === 'tr';

export type BrandConfig = { v: string; pos: WatermarkPos; custom: boolean };

/** an uploaded avatar: at most this many bytes (the admin form shrinks the picture to 512 px before sending it) */
export const AVATAR_MAX_BYTES = 900 * 1024;
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
