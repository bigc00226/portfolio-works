import type { Metadata, Viewport } from 'next';
import { Noto_Sans_JP, Roboto } from 'next/font/google';
import { Tracker } from '@/components/Tracker';
import { Shell } from '@/components/site/Shell';
import { TRACK_HEAD } from '@/lib/track-inline';
import { fieldNav, suggestions } from '@/lib/feed';
import { captureRange } from '@/lib/registry';
import { jdate } from '@/lib/paths';
import { AVATAR_URL, CHANNEL } from '@/lib/brand';
import './site.css';

// Every page of the site (the list, the player, search, sites, games, the channel) shares this frame: the masthead,
// the guide and the page (components/site/Shell.tsx). The admin pages have their own root layout (route group).
const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-roboto', display: 'swap' });
const noto = Noto_Sans_JP({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-noto-jp', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: { default: `${CHANNEL.name} ― 制作の過程を録画した、動画のポートフォリオ`, template: `%s - ${CHANNEL.name}` },
  description: '制作実績を URL やスクリーンショットだけでなく、デザインから実装・確認・公開までの作業過程の録画でご紹介する動画ポートフォリオです。公開中のデモサイトとゲームもこのサイトで操作できます。',
  // the channel's avatar (lib/brand.ts; changed in /admin/settings)
  icons: { icon: AVATAR_URL, apple: AVATAR_URL },
};

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#0f0f0f' }],
  colorScheme: 'dark light',
};

// Before the first paint (without it the page would flash another layout):
//  - the theme (html[data-theme]): the visitor's choice from the masthead's switch (components/site/ThemeToggle.tsx),
//    else the system's
//  - the guide folded to icons on wide screens (html[data-guide="mini"], Shell.tsx)
//  - the player's theater mode (html.theater, components/player/Player.tsx)
const HEAD = [
  "var d=document.documentElement,t,g,h;try{t=localStorage.getItem('pp-theme');g=localStorage.getItem('pp-guide');h=localStorage.getItem('pp-theater')}catch(e){}",
  "if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.dataset.theme=t;",
  "if(g==='mini')d.dataset.guide='mini';if(h==='1')d.classList.add('theater')",
].join('');

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const range = captureRange();
  const from = range && jdate(range[0]), to = range && jdate(range[1]);
  const note = range ? `制作実績・デモ・ゲームのプレビュー画像は ${from === to ? from : `${from}〜${to}`} 時点の画面です。` : '';
  return (
    <html lang="ja" className={`${roboto.variable} ${noto.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HEAD }} />
        {/* the visitor statistics: the first message, before hydration (lib/track-inline.ts) */}
        <script dangerouslySetInnerHTML={{ __html: TRACK_HEAD }} />
      </head>
      <body>
        <Shell fields={fieldNav()} suggest={suggestions()} note={note} year={new Date().getFullYear()}>{children}</Shell>
        <Tracker />
      </body>
    </html>
  );
}
