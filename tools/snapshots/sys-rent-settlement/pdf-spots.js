/*
 * Where the parts of the 精算書 are in the capture of Chrome's PDF viewer (1920×947), for the pointer and the frames.
 * Used by capture.js; also on its own, to recompute the spots of the saved capture and rewrite js/pdf-view.js:
 *
 *   node tools/snapshots/sys-rent-settlement/pdf-spots.js
 *
 * Colours are the PDF's own (resources/views/move-outs/pdf.blade.php): header cells #eef1f5, the 返還額 row #fff6d8,
 * the 追加請求額 row #fde3e0. The page is the white area right of the viewer's thumbnails.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function pdfSpots(img) {
  const { data, info } = await sharp(img).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
  const near = ([r, g, b], [R, G, B], d = 6) => Math.abs(r - R) <= d && Math.abs(g - G) <= d && Math.abs(b - B) <= d;
  const HEAD = [0xee, 0xf1, 0xf5];
  // the white page
  const y = Math.round(info.height * 0.5);
  let x0 = -1, x1 = -1;
  for (let x = 0; x < info.width; x++) if (near(px(x, y), [255, 255, 255], 3)) { if (x0 < 0) x0 = x; x1 = x; }
  let y0 = y; while (y0 > 0 && near(px(x0 + 6, y0 - 1), [255, 255, 255], 3)) y0--;
  const w = x1 - x0 + 1;
  // rows where the colour spans the page, grouped into bands
  const bands = (rgb) => {
    const rows = [];
    for (let yy = y0; yy < info.height; yy++) { let n = 0; for (let x = x0; x <= x1; x += 2) if (near(px(x, yy), rgb, 4)) n++; if (n > 12) rows.push(yy); }
    const out = [];
    for (const r of rows) { const b = out[out.length - 1]; if (b && r - b[1] <= 2) b[1] = r; else out.push([r, r]); }
    return out.filter(([a, b]) => b - a >= 4);
  };
  const head = bands(HEAD);
  const lease = [head[0][0], head[1][1]];
  const items = head[2];
  // the calc table (right part of the page): its first header cell below the items table, found in its own column
  const xc = x0 + Math.round(w * 0.47);
  let calcTop = items[1] + 10;
  while (calcTop < info.height && !near(px(xc, calcTop), HEAD, 4)) calcTop++;
  // the empty space between the items table and the calc table: the items table ends at the last border above it
  let itemsEnd = calcTop - 3;
  while (itemsEnd > items[1] && near(px(x0 + Math.round(w * 0.2), itemsEnd), [255, 255, 255], 3)) itemsEnd--;
  const totals = [...bands([0xfd, 0xe3, 0xe0]), ...bands([0xff, 0xf6, 0xd8])].sort((a, b) => a[0] - b[0]);
  const total = totals[totals.length - 1];
  const m = Math.round(w * 0.06), cx = x0 + Math.round(w * 0.42);
  const box = (top, bottom, l = x0 + m, r = x1 - m) => [l, top, r - l, bottom - top].map((n) => Math.round(n));
  return {
    page: [x0, y0, w],
    spots: {
      head: box(y0 + Math.round(w * 0.04), lease[0] - 6),
      lease: box(lease[0] - 2, lease[1] + 4),
      items: box(items[0] - 2, itemsEnd + 3),
      calc: box(calcTop - 2, total[1] + 3, cx),
      total: box(total[0] - 1, total[1] + 2, cx),
      // the addressee's name (「〇〇 様」, blurred in the video)
      to: [x0 + Math.round(w * 0.068), y0 + Math.round(w * 0.172), Math.round(w * 0.16), Math.round(w * 0.036)],
      note: box(total[1] + Math.round(w * 0.025), total[1] + Math.round(w * 0.11)),
    },
  };
}

module.exports = { pdfSpots };

if (require.main === module) {
  (async () => {
    const out = path.resolve(__dirname, '../../../public/videos/sys-rent-settlement');
    const file = path.join(out, 'js', 'pdf-view.js');
    const src = fs.readFileSync(file, 'utf8');
    global.window = {};
    eval(src);
    const view = window.PDF_VIEW;
    Object.assign(view, await pdfSpots(path.join(out, view.img)));
    fs.writeFileSync(file, src.replace(/window\.PDF_VIEW = [\s\S]*$/, `window.PDF_VIEW = ${JSON.stringify(view, null, 1)};\n`));
    console.log(JSON.stringify(view.spots));
  })().catch((e) => { console.error(e); process.exit(1); });
}
