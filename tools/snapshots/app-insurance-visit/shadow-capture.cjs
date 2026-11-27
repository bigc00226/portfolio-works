/*
 * Captures for app-insurance-visit: the Ionic (Angular) app's screens as DOM + CSS, like tools/mobile/capture.js,
 * but with the shadow DOM kept. Ionic's components (ion-toolbar, ion-item, ion-button …) draw themselves inside shadow
 * roots, which cloneNode() (tools/wp/playground.js serializeInPage) does not copy. Here the page is serialized with
 * Element.getHTML({ shadowRoots }) — declarative shadow DOM (<template shadowrootmode="open">), which the video's
 * iframes (Mobile.Snap, srcdoc) parse back into the same shadow roots — and the CSS is kept the same way as the other
 * captures: <link data-demo-css="key"> placeholders + SNAP.css[key], in the document and inside each shadow root
 * (Stencil's adoptedStyleSheets).
 *
 *   kept      the DOM the app rendered (light + shadow), every stylesheet (the document's, Angular's component styles,
 *             Stencil's per-component sheets), inline styles, the scroll position of the page
 *   removed   scripts, <base>, icons/preloads
 *   changed   <canvas> → <img> of its pixels (the signature pad: data URL), marked data-demo-canvas
 *
 * Writes public/videos/<id>/js/<file> as window.<GLOBAL> = { capturedAt, source, data, css, pages } — the format of
 * tools/mobile/capture.js, so public/shared/mobile/mobile.js (Mobile.Phone / Mobile.Snap) shows it unchanged.
 */
const fs = require('fs');
const path = require('path');

/** runs in the page: the document with its shadow roots → { html, sheets, title, url, scroll } */
async function serializeShadow() {
  const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  const sheets = {};
  const keyOf = async (base, text) => { const k = await sha(base + '\n' + text); sheets[k] = { base, text }; return k; };
  const rulesOf = (sheet) => { try { return [...sheet.cssRules].map((r) => r.cssText).join('\n'); } catch (e) { return null; } };
  const attrs = (el) => [...el.attributes].map((a) => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');

  // 1. mark what needs work in the copy: shadow hosts, canvases, scrolled elements (light and shadow trees)
  const recs = new Map();
  const roots = [];
  const rec = (el) => { let r = recs.get(el); if (!r) { r = { n: String(recs.size + 1) }; recs.set(el, r); el.setAttribute('data-cap', r.n); } return r; };
  const walk = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.tagName === 'CANVAS') { const r = rec(el); const cs = getComputedStyle(el); r.canvas = el.toDataURL('image/png'); r.size = [cs.width, cs.height]; }
      if ((el.scrollTop || el.scrollLeft) && el !== document.documentElement && el !== document.body) rec(el).scroll = `${Math.round(el.scrollLeft)},${Math.round(el.scrollTop)}`;
      if (el.shadowRoot) { rec(el).host = true; roots.push(el.shadowRoot); walk(el.shadowRoot); }
    }
  };
  walk(document);
  for (const [el, r] of recs) {
    if (!r.host) continue;
    r.keys = [];
    for (const s of el.shadowRoot.adoptedStyleSheets) { const t = rulesOf(s); if (t && t.trim()) r.keys.push(await keyOf('shadow', t)); }
  }
  const docKeys = [];
  for (const s of document.adoptedStyleSheets) { const t = rulesOf(s); if (t && t.trim()) docKeys.push(await keyOf('adopted', t)); }

  // 2. the document's own stylesheets, in order (as the browser has them: CSSOM text)
  const liveSheets = [...document.querySelectorAll('link[rel~="stylesheet"], style')];
  const sheetKeys = [];
  for (const e of liveSheets) {
    let text = e.sheet ? rulesOf(e.sheet) : null;
    if (text == null && e.tagName === 'LINK') { try { const r = await fetch(e.href); text = r.ok ? await r.text() : ''; } catch (er) { text = ''; } }
    if (text == null) text = e.textContent;
    sheetKeys.push(text && text.trim() ? { k: await keyOf(e.tagName === 'LINK' ? e.href : document.baseURI, text), media: e.media && e.media !== 'all' ? e.media : '' } : null);
  }

  // 3. the HTML with declarative shadow roots → a parsed copy to work on
  const inner = document.documentElement.getHTML({ shadowRoots: roots });
  for (const el of recs.keys()) el.removeAttribute('data-cap');
  const htmlAttrs = attrs(document.documentElement);
  const doc = Document.parseHTMLUnsafe(`<!DOCTYPE html><html${htmlAttrs}>${inner}</html>`);
  const byN = new Map();
  const walk2 = (root) => { for (const el of root.querySelectorAll('*')) { if (el.hasAttribute('data-cap')) byN.set(el.getAttribute('data-cap'), el); if (el.shadowRoot) walk2(el.shadowRoot); } };
  walk2(doc);
  const placeholder = (k, media) => { const ph = doc.createElement('link'); ph.setAttribute('data-demo-css', k); if (media) ph.setAttribute('media', media); return ph; };
  for (const [, r] of recs) {
    const c = byN.get(r.n);
    if (!c) continue;
    c.removeAttribute('data-cap');
    if (r.host && c.shadowRoot) {
      for (const st of [...c.shadowRoot.querySelectorAll('style')]) st.replaceWith(placeholder(await keyOf('shadow', st.textContent)));
      const first = c.shadowRoot.firstChild;
      for (const k of r.keys) c.shadowRoot.insertBefore(placeholder(k), first);
    }
    if (r.scroll) c.setAttribute('data-demo-scroll', r.scroll);
    if (r.canvas) {
      const img = doc.createElement('img');
      for (const a of c.attributes) img.setAttribute(a.name, a.value);
      img.setAttribute('src', r.canvas);
      img.setAttribute('alt', '');
      img.setAttribute('data-demo-canvas', '');
      img.setAttribute('style', `${c.getAttribute('style') || ''};width:${r.size[0]};height:${r.size[1]}`.replace(/^;/, ''));
      c.replaceWith(img);
    }
  }
  const copySheets = [...doc.querySelectorAll('link[rel~="stylesheet"], style')];
  copySheets.forEach((c, i) => { const s = sheetKeys[i]; if (s) c.replaceWith(placeholder(s.k, s.media)); else c.remove(); });
  for (const k of docKeys) doc.head.appendChild(placeholder(k));
  doc.querySelectorAll('script, noscript, base, link[rel~="icon"], link[rel="modulepreload"], link[rel="preload"], link[rel="prefetch"]').forEach((n) => n.remove());

  // 4. serialized again, with the copy's shadow roots
  const roots2 = [];
  const walk3 = (root) => { for (const el of root.querySelectorAll('*')) if (el.shadowRoot) { roots2.push(el.shadowRoot); walk3(el.shadowRoot); } };
  walk3(doc);
  const html = `<!DOCTYPE html>\n<html${htmlAttrs}>${doc.documentElement.getHTML({ shadowRoots: roots2 })}</html>`;
  return { html, sheets, title: document.title, url: location.href, scroll: [scrollX, scrollY], hosts: roots.length };
}

/** a capture session writing one snapshot file (o: { dir, global, file, source }) */
function session(o) {
  const SNAP = { pages: {}, css: {} };
  const SHEETS = {};
  return {
    snap: SNAP,
    data: {},
    async capture(page, key, co = {}) {
      await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      await new Promise((r) => setTimeout(r, co.settle || 400));
      const r = await page.evaluate(serializeShadow);
      const vp = page.viewport();
      SNAP.pages[key] = { title: co.title || r.title, url: co.url || r.url, w: vp.width, h: vp.height, scroll: r.scroll, html: r.html, frames: {} };
      Object.assign(SHEETS, r.sheets);
      if (o.shots) { fs.mkdirSync(o.shots, { recursive: true }); await page.screenshot({ path: path.join(o.shots, `${key}.png`) }); }
      console.log(`  captured ${key} — ${(r.html.length / 1024).toFixed(0)} KB html, ${r.hosts} shadow roots`);
      return SNAP.pages[key];
    },
    write() {
      const used = new Set(Object.values(SNAP.pages).flatMap((p) => [...p.html.matchAll(/data-demo-css="([0-9a-f]+)"/g)].map((m) => m[1])));
      for (const k of used) SNAP.css[k] = SHEETS[k].text;
      const out = { capturedAt: new Date().toISOString().slice(0, 10), source: o.source || 'Ionic / Angular app (web build) rendered by headless Chrome — tools/snapshots/app-insurance-visit/shadow-capture.cjs', data: this.data, css: SNAP.css, pages: SNAP.pages };
      const file = path.join(o.dir, 'js', o.file);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `/* real app screens (Ionic / Angular, shadow DOM kept — tools/snapshots/app-insurance-visit/shadow-capture.cjs, captured ${out.capturedAt}) — generated, do not edit */\nwindow.${o.global} = ` + JSON.stringify(out) + ';\n');
      console.log(`  wrote ${file} — ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${used.size} stylesheets`);
      return out;
    },
  };
}

module.exports = { serializeShadow, session };
