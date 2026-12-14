/* The channel's avatar (lib/brand.ts): the logo, the icon beside every video, the channel page. It is served by
   app/brand/avatar/route.ts (the picture uploaded in /admin/settings, else public/site/avatar.webp), so a plain <img>:
   the image optimizer would keep an old copy after an upload. */
import { AVATAR_URL, CHANNEL } from '@/lib/brand';

export function Avatar({ size, className = '' }: { size: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`av ${className}`} src={AVATAR_URL} alt="" width={size} height={size} decoding="async" />;
}

/** the logo of the masthead and the guide's drawer: the avatar and the channel's name */
export function Logo() {
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load on purpose (one view per page load, lib/track-client.ts)
    <a className="logo" href="/" aria-label={`${CHANNEL.name} ホーム`} title={`${CHANNEL.name} ホーム`}>
      <Avatar size={30} className="logo-av" />
      <b>{CHANNEL.name}</b>
    </a>
  );
}
