/*
 * The Instagram feed on the home page (Smash Balloon "Instagram Feed", favorLocal): its pictures are the site's own
 * copies (wp-content/uploads/sb-instagram-feed-images/ — captured into assets/site/ like every other image), but the
 * captured markup still carries the plugin's data attributes with Instagram CDN addresses (signed, they expire).
 * Nothing loads them (the snapshot has no scripts), and this removes them, so the video keeps no address of the CDN.
 *
 *   node tools/snapshot-store.js wp-maruearth-booking → node tools/snapshots/wp-maruearth-booking/feed-local.js → node tools/webp.js wp-maruearth-booking
 */
const fs = require('fs');
const path = require('path');
const F = path.resolve(__dirname, '../../../public/videos/wp-maruearth-booking/js/site-snapshot.js');
let s = fs.readFileSync(F, 'utf8');
const before = s.length;
// (inside the JS file the HTML is a JSON string: its quotes are \")
const ATTR = /\s(data-img-src-set|data-avatar-url|data-full-res)=\\"[^"\\]*(?:\\(?!")[^"\\]*)*\\"/g;
let n = 0;
s = s.replace(ATTR, () => { n++; return ''; });
const left = (s.match(/cdninstagram|fbcdn\.net/g) || []).length;
fs.writeFileSync(F, s);
console.log(`removed ${n} attributes (${before - s.length} bytes); Instagram CDN addresses left: ${left}`);
if (left) process.exit(1);
