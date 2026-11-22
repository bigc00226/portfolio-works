/*
 * The real favicons / logos of the services the wp-maruearth-booking video shows (their apps need a login, so the
 * screens are reconstructions; the tab icons and logos are the services' own files, as each public page declares them).
 *   node tools/snapshots/wp-maruearth-booking/fetch-brand.js
 * → public/videos/wp-maruearth-booking/assets/brand/  (kept in their own formats)
 * Kept in the video's folder (not public/shared/favicons) — checked 2026-11-22.
 */
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(__dirname, '../../../public/videos/wp-maruearth-booking/assets/brand');
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36' };
// page → which icon to take: the declared <link rel="icon"> (largest / svg first)
const PAGES = {
  airtable: 'https://airtable.com/',
  // the scenario editor runs on eu1/us1.make.com: the app's own favicon (www.make.com refuses scripted requests)
  make: { icon: 'https://eu1.make.com/favicon.ico' },
  tally: 'https://tally.so/',
  stripe: 'https://stripe.com/jp',
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const found = {};
  for (const [name, url] of Object.entries(PAGES)) {
    try {
      if (url.icon) { const ir = await fetch(url.icon, { headers: UA }); const buf = Buffer.from(await ir.arrayBuffer()); fs.writeFileSync(path.join(OUT, name + '.ico'), buf); found[name] = { icon: url.icon, file: name + '.ico', bytes: buf.length, status: ir.status }; console.log(name, ir.status, url.icon, buf.length); continue; }
      const r = await fetch(url, { headers: UA, redirect: 'follow' });
      const html = await r.text();
      const links = [...html.matchAll(/<link[^>]+>/gi)].map((m) => m[0]).filter((l) => /rel=["'][^"']*icon/i.test(l));
      const href = (l) => (l.match(/href=["']([^"']+)/i) || [])[1];
      const pick = links.find((l) => /\.svg/i.test(href(l) || '')) || links.find((l) => /32x32|48x48/.test(l)) || links[0];
      const iconUrl = new URL(pick ? href(pick) : '/favicon.ico', r.url).href;
      const ir = await fetch(iconUrl, { headers: UA });
      const buf = Buffer.from(await ir.arrayBuffer());
      const ext = (iconUrl.match(/\.(svg|png|ico|webp)(\?|$)/i) || [, (ir.headers.get('content-type') || '').includes('svg') ? 'svg' : (ir.headers.get('content-type') || '').includes('png') ? 'png' : 'ico'])[1].toLowerCase();
      fs.writeFileSync(path.join(OUT, `${name}.${ext}`), buf);
      found[name] = { page: url, icon: iconUrl, file: `${name}.${ext}`, bytes: buf.length, status: ir.status };
      console.log(name, ir.status, iconUrl, buf.length);
    } catch (e) { console.log(name, 'ERR', e.message); }
  }
  fs.writeFileSync(path.join(OUT, 'sources.json'), JSON.stringify(found, null, 2));
})();
