'use client';
/*
 * The player of the production-process videos, on the watch page — /watch/<id>?t=<seconds>&autoplay=1&captions=0
 *
 * The video is its own page public/videos/<id>/index.html (1920×1080) in an iframe, scaled to the player's box; it plays
 * on its own deterministic clock (public/shared/stage.js) and talks to this page with postMessage:
 *   player → video  {__player: 1, cmd: 'play' | 'pause' | 'toggle' | 'seek' (t ms, play) | 'captions' (on) | 'ui' (pad) | 'hello'}
 *   video  → player {__stage: 1, type: 'state', t, started, playing, ready, seeking, ended, scene, captions}
 * Seeking forward runs the video ahead in place; seeking back reloads the video page at that time (?t=).
 * The channel's avatar sits in a corner of every video (the watermark: lib/brand.ts, set in /admin/settings).
 * Theater mode (T) widens the player over the whole page (html.theater, kept in localStorage "pp-theater");
 * full screen (F) shows the player alone. React draws the markup; the controller below drives it directly (it
 * repaints the seek bar every frame).
 */
import { useEffect, useRef } from 'react';
import { paths } from '@/lib/paths';
import { videoState } from '@/lib/track-client';
import { AVATAR_URL, BRAND_CONFIG_URL, CHANNEL, DEFAULT_WATERMARK, isWatermarkPos, type BrandConfig } from '@/lib/brand';
import type { Tile } from '@/components/site/types';

type VideoInfo = { id: string; title: string; client: string; tool: string };
type Chapter = { t: number; title: string };
type Props = { video: VideoInfo; duration: number; chapters: Chapter[]; endCards: Tile[]; next: { id: string; title: string } | null };
type StageState = { t: number; started: boolean; playing: boolean; ready: boolean; seeking: boolean; ended: boolean; scene: number;
  captions?: boolean; reloading?: boolean; seekId?: number; cid?: number };

const IDLE_MS = 2600;
const S = (d: string) => <svg viewBox="0 0 24 24"><path fill="currentColor" d={d} /></svg>;
const ic = {
  play: S('M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z'),
  pause: S('M7 5h3.4v14H7zM13.6 5H17v14h-3.4z'),
  next: S('M5.5 6.2v11.6a.8.8 0 0 0 1.25.66l8.3-5.8a.8.8 0 0 0 0-1.32l-8.3-5.8a.8.8 0 0 0-1.25.66zM16.4 6h2.1v12h-2.1z'),
  keys: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9" /></svg>,
  theater: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2.5" y="6.5" width="19" height="11" rx="1.5" /></svg>,
  normal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="7.5" width="14" height="9" rx="1.5" /></svg>,
  full: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>,
  exit: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" /></svg>,
};
const REPLAY = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 5V2L7.5 6.5 12 11V7.5a5.5 5.5 0 1 1-5.5 5.5H4a8 8 0 1 0 8-8z"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z"/></svg>';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** the running time (whole seconds passed) */
const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** the length of the video, rounded like on the cards (lib/paths fmtTime) */
const fmtLen = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** a key pressed while typing (the search box) is not for the player */
const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]');

export function Player({ video, duration, chapters, endCards, next }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const CHAPTERS = chapters.length ? chapters : [{ t: 0, title: '' }];

  useEffect(() => {
    const pl = root.current!;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => pl.querySelector<T>(s)!;
    const frame = $('.pl-frame'), iframe = $<HTMLIFrameElement>('iframe'), bar = $('.pl-bar'), knob = $('.pl-knob'), tipEl = $('.pl-tip');
    const big = $('.pl-big'), timeEl = $('.pl-time'), chapName = $('.pl-chapname'), btnCc = $('.pl-cc'), keys = $('.pl-keys'), ctrl = $('.pl-ctrl');
    const wm = $<HTMLImageElement>('.pl-wm');
    const params = new URLSearchParams(location.search);
    const DURATION = duration;
    const base = paths.video(video.id);
    let captions = params.get('captions') !== '0';
    let alive = true;

    /* ---------- the watermark: the channel's avatar in the corner set in the admin */
    const showMark = (c: Partial<BrandConfig>) => {
      if (!alive) return;
      wm.src = c.v ? `${AVATAR_URL}?v=${encodeURIComponent(c.v)}` : AVATAR_URL;
      wm.dataset.pos = isWatermarkPos(c.pos) ? c.pos : DEFAULT_WATERMARK;
      wm.hidden = false;
    };
    fetch(BRAND_CONFIG_URL).then((r) => (r.ok ? r.json() : {})).then(showMark, () => showMark({}));

    /* ---------- scale the 1920×1080 page to the player's box */
    let scale = 1, lastPad = -1;
    function fit() {
      const W = pl.clientWidth, H = pl.clientHeight;
      if (!W || !H) return;
      const s = Math.min(W / 1920, H / 1080);
      scale = s;
      frame.style.transform = `translate(${(W - 1920 * s) / 2}px, ${(H - 1080 * s) / 2}px) scale(${s})`;
      setTimeout(() => sendPad(), 0);
    }
    const ro = new ResizeObserver(fit);
    ro.observe(pl);

    /* ---------- talking to the video */
    let st: StageState = { t: 0, started: false, playing: false, ready: false, seeking: false, ended: false, scene: -1 };
    let stAt = performance.now();
    let pending: { t: number | null; play: boolean } | null = null; // to send once the video is ready
    let seekingTo: number | null = null;                             // shown on the bar until the video got there
    let seekId = 0;                                                  // the video echoes the id of the last seek it finished
    let cmdId = 0;                                                   // …and of the last command it received: older states must not undo a click
    let wantPlay = false;                                            // what the viewer asked for last (the button shows this)
    let loadingSrc = false;
    const send = (m: Record<string, unknown>) => { try { iframe.contentWindow?.postMessage({ __player: 1, ...m }, '*'); } catch { /* not loaded yet */ } };
    const command = (m: Record<string, unknown>) => send({ cid: ++cmdId, ...m });
    function load(q: string) {
      loadingSrc = true;
      st = { ...st, ready: false };
      iframe.src = `${base}?embed=1${captions ? '' : '&captions=0'}&cid=${cmdId}${q}`;
      render();
    }
    function onMessage(e: MessageEvent) {
      const m = e.data as StageState & { __stage?: number };
      if (!m || m.__stage !== 1 || e.source !== iframe.contentWindow) return;
      const was = st;
      st = m; stAt = performance.now();
      videoState(m, DURATION);
      if (m.ready) loadingSrc = false;
      if (seekingTo != null && m.ready && !m.seeking && !m.reloading && m.seekId === seekId) seekingTo = null;
      // a state sent before the video got the last click still says the old thing: keep what the viewer asked for
      const current = (m.cid || 0) >= cmdId && !m.seeking && seekingTo == null && !pending;
      if (current && m.ready) wantPlay = !!m.playing;
      if (m.ready && !was.ready && pending) { const p = pending; pending = null; doSeekOrPlay(p); }
      if (m.ready && m.captions !== captions) send({ cmd: 'captions', on: captions });
      if (m.ready && !was.ready) { lastPad = -1; sendPad(); }
      if (m.ended && !was.ended) wake();
      render();
    }
    // ask for a state until the video answers (its page may still be loading)
    const hello = setInterval(() => { if (!st.ready) send({ cmd: 'hello' }); }, 400);

    function doSeekOrPlay(p: { t: number | null; play: boolean }) {
      if (p.t == null) { command({ cmd: p.play ? 'play' : 'pause' }); return; }
      seekTo(p.t, p.play);
    }
    function play() {
      if (st.ended) { seekTo(0, true); return; }
      wantPlay = true;
      pl.classList.add('started');
      // still loading (or reloading for a seek): play as soon as the video is ready, keeping a seek that is waiting
      if (!st.ready) { pending = pending ? { ...pending, play: true } : { t: null, play: true }; render(); return; }
      command({ cmd: 'play' });
      render();
    }
    function pause() {
      wantPlay = false;
      if (!st.ready) { if (pending) pending.play = false; render(); return; }
      command({ cmd: 'pause' });
      render();
    }
    // pausing brings back the large play button (site.css .pl-big), which says it already; playing flashes ▶
    function toggle() { if (wantPlay && !st.ended) pause(); else { play(); flash('play'); } wake(); }
    function now() {
      if (seekingTo != null) return seekingTo;
      let t = st.t;
      if (st.playing && wantPlay && !st.seeking) t += Math.min(400, performance.now() - stAt);
      return Math.max(0, Math.min(DURATION || t, t));
    }
    function seekTo(ms: number, playAfter?: boolean) {
      ms = Math.max(0, Math.min(DURATION ? DURATION - 1 : ms, ms));
      const keepPlaying = playAfter != null ? playAfter : wantPlay;
      wantPlay = keepPlaying;
      pl.classList.add('started');
      seekingTo = ms;
      if (!st.ready) { pending = { t: ms, play: keepPlaying }; render(); return; }
      seekId++;
      cmdId++;
      if (st.started && ms < st.t - 30) load(`&t=${(ms / 1000).toFixed(3)}&play=${keepPlaying ? 1 : 0}&sid=${seekId}`);
      else send({ cmd: 'seek', t: ms, play: keepPlaying, id: seekId, cid: cmdId });
      st.ended = false;
      render();
    }

    /* ---------- controls */
    const chapEls = [...pl.querySelectorAll<HTMLElement>('.pl-chap')].map((el, i) => ({
      el, t0: CHAPTERS[i].t, t1: i + 1 < CHAPTERS.length ? CHAPTERS[i + 1].t : DURATION || 1, title: CHAPTERS[i].title,
    }));
    const chapterAt = (ms: number) => { let k = 0; CHAPTERS.forEach((c, i) => { if (ms >= c.t) k = i; }); return CHAPTERS[k]; };
    let hoverMs: number | null = null;
    let dragMs: number | null = null;
    function paintBar(ms: number) {
      chapEls.forEach((c) => {
        const f = Math.max(0, Math.min(1, (ms - c.t0) / (c.t1 - c.t0)));
        (c.el.lastChild as HTMLElement).style.width = f * 100 + '%';
        const h = hoverMs == null ? 0 : Math.max(0, Math.min(1, (hoverMs - c.t0) / (c.t1 - c.t0)));
        (c.el.firstChild as HTMLElement).style.width = h * 100 + '%';
      });
      knob.style.left = (DURATION ? ms / DURATION : 0) * bar.getBoundingClientRect().width + 'px';
    }
    function render() {
      const busy = loadingSrc || seekingTo != null || st.seeking || (pl.classList.contains('started') && !st.ready);
      pl.classList.toggle('busy', busy && pl.classList.contains('started'));
      pl.classList.toggle('playing', wantPlay && !st.ended);
      pl.classList.toggle('ended', !!st.ended);
      if (st.started) pl.classList.add('started');
      big.innerHTML = st.ended ? REPLAY : PLAY;
      big.setAttribute('aria-label', st.ended ? 'もう一度再生' : '再生');
      btnCc.classList.toggle('on', captions);
      btnCc.setAttribute('aria-pressed', String(captions));
    }
    let raf = 0;
    function tick() {
      const t = dragMs != null ? dragMs : now();
      timeEl.textContent = `${st.ended ? fmtLen(DURATION) : fmt(t)} / ${fmtLen(DURATION)}`;
      const name = chapterAt(t)?.title ?? '';
      if (chapName.textContent !== name) chapName.textContent = name;
      paintBar(t);
      raf = requestAnimationFrame(tick);
    }

    /* seek bar: hover tooltip, click, drag */
    const msAt = (clientX: number) => { const r = bar.getBoundingClientRect(); return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * DURATION; };
    function tip(clientX: number) {
      const r = bar.getBoundingClientRect(), ms = msAt(clientX);
      hoverMs = ms;
      const c = chapterAt(ms);
      tipEl.innerHTML = `${c && c.title ? `<small>${esc(c.title)}</small>` : ''}${fmt(ms)}`;
      const w = tipEl.offsetWidth;
      tipEl.style.left = Math.max(w / 2, Math.min(r.width - w / 2, clientX - r.left)) + 'px';
      chapEls.forEach((ce) => ce.el.classList.toggle('hov', ms >= ce.t0 && ms < ce.t1));
    }
    const on = (el: EventTarget, ev: string, fn: (e: never) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(ev, fn as EventListener, o);
      return () => el.removeEventListener(ev, fn as EventListener, o);
    };
    let clickTimer = 0, idleTimer = 0;
    const flashEl = $('.pl-flash');
    function flash(kind: 'play' | 'pause') {
      flashEl.innerHTML = kind === 'play' ? PLAY : PAUSE;
      flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
    }
    function fullscreen() {
      if (document.fullscreenElement) document.exitFullscreen();
      else pl.requestFullscreen?.().catch(() => {});
    }
    function theater() {
      const on = document.documentElement.classList.toggle('theater');
      try { localStorage.setItem('pp-theater', on ? '1' : '0'); } catch { /* private mode */ }
    }

    /* the controls and the pointer hide while the video plays and the mouse rests (or leaves the player) */
    const overControls = () => ctrl.matches(':hover') || pl.classList.contains('drag') || keys.classList.contains('show');
    function wake() {
      pl.classList.remove('idle');
      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(function rest() {
        if (overControls() || !wantPlay || st.ended) { idleTimer = window.setTimeout(rest, 800); return; }
        pl.classList.add('idle');
      }, IDLE_MS);
    }
    /** while the controls show, the video's captions move up above them */
    function sendPad() {
      if (!alive) return;
      const shown = !pl.classList.contains('idle') && pl.classList.contains('started');
      const r = pl.getBoundingClientRect();
      const frameBottom = r.top + (r.height + 1080 * scale) / 2;
      const controlsTop = bar.getBoundingClientRect().top - 6;
      const overlap = shown ? Math.max(0, frameBottom - controlsTop) / scale : 0; // in px of the video page
      const pad = Math.max(0, overlap - 58); // the captions sit 66px above the bottom of the video
      if (Math.abs(pad - lastPad) < 1) return;
      lastPad = pad;
      send({ cmd: 'ui', pad });
    }
    const mo = new MutationObserver(sendPad);
    mo.observe(pl, { attributes: true, attributeFilter: ['class'] });

    const off = [
      on(window, 'message', onMessage),
      on(bar, 'pointermove', (e: PointerEvent) => { tip(e.clientX); if (dragMs != null) dragMs = msAt(e.clientX); }),
      on(bar, 'pointerleave', () => { if (dragMs == null) { hoverMs = null; chapEls.forEach((ce) => ce.el.classList.remove('hov')); } }),
      on(bar, 'pointerdown', (e: PointerEvent) => {
        e.preventDefault();
        bar.setPointerCapture(e.pointerId);
        pl.classList.add('drag');
        dragMs = msAt(e.clientX);
        tip(e.clientX);
      }),
      on(bar, 'pointerup', (e: PointerEvent) => {
        if (dragMs == null) return;
        const ms = msAt(e.clientX);
        dragMs = null;
        pl.classList.remove('drag');
        seekTo(ms);
      }),
      on(big, 'click', (e: MouseEvent) => { e.stopPropagation(); play(); }),
      on($('.pl-replay'), 'click', (e: MouseEvent) => { e.stopPropagation(); play(); }),
      on($('#btnPlay'), 'click', toggle),
      on(btnCc, 'click', () => { captions = !captions; send({ cmd: 'captions', on: captions }); render(); }),
      on($('#btnKeys'), 'click', () => keys.classList.toggle('show')),
      on($('#btnTheater'), 'click', theater),
      on($('#btnFs'), 'click', fullscreen),
      on(document, 'fullscreenchange', () => pl.classList.toggle('fs', document.fullscreenElement === pl)),
      on($('.pl-hit'), 'click', () => {
        clearTimeout(clickTimer);
        if (!pl.classList.contains('started')) { play(); return; }
        clickTimer = window.setTimeout(toggle, 220);
      }),
      on($('.pl-hit'), 'dblclick', () => { clearTimeout(clickTimer); if (st.started) fullscreen(); }),
      // the player's buttons never take the keyboard focus: Space on a focused button would press it as well as toggle
      on(pl, 'mousedown', (e: MouseEvent) => { if ((e.target as Element).closest('button')) e.preventDefault(); }),
      on(document, 'keydown', (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('dialog[open]')) return;
        const k = e.key.toLowerCase();
        let handled = true;
        if (k === ' ' || k === 'k') { if (!e.repeat) { if (!pl.classList.contains('started')) play(); else toggle(); } }
        else if (k === 'arrowright') seekTo(now() + 5000);
        else if (k === 'arrowleft') seekTo(now() - 5000);
        else if (k === 'l') seekTo(now() + 10000);
        else if (k === 'j') seekTo(now() - 10000);
        else if (k === 'home') seekTo(0);
        else if (k === 'end') seekTo(DURATION - 1500);
        else if (/^[0-9]$/.test(k)) seekTo(DURATION * (+k / 10));
        else if (k === 'f') fullscreen();
        else if (k === 't') theater();
        else if (k === 'c') btnCc.click();
        else if (k === 'n' && e.shiftKey && next) location.href = paths.watch(next.id);
        else if (k === '?') keys.classList.toggle('show');
        else handled = false;
        if (handled) { e.preventDefault(); wake(); }
      }),
      ...(['pointermove', 'pointerdown', 'wheel'] as const).map((ev) => on(pl, ev, wake, { passive: true })),
      on(pl, 'pointerleave', () => { if (wantPlay && !st.ended && !pl.classList.contains('drag') && !keys.classList.contains('show')) { clearTimeout(idleTimer); pl.classList.add('idle'); } }),
    ];

    /* ---------- go */
    fit();
    raf = requestAnimationFrame(tick);
    wake();
    const startT = parseFloat(params.get('t') || '');
    if (Number.isFinite(startT) && startT > 0) { pending = { t: startT * 1000, play: params.get('autoplay') === '1' }; seekingTo = startT * 1000; pl.classList.add('started'); }
    else if (params.get('autoplay') === '1') { pending = { t: null, play: true }; wantPlay = true; pl.classList.add('started'); }
    load('');
    render();
    (window as unknown as { __player: unknown }).__player = { st: () => st, seekTo, play, pause, now };

    return () => {
      alive = false;
      off.forEach((f) => f());
      mo.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      clearInterval(hello);
      clearTimeout(idleTimer);
      clearTimeout(clickTimer);
    };
    // the player is set up once per video (the page gives it key={id})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = duration || 1;
  return (
    <div className="pl" ref={root}>
      <div className="pl-frame">
        <iframe title={video.title} allow="fullscreen" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the poster is drawn at the video page's own 1920×1080 size */}
        <img className="pl-poster" src={paths.thumb(video.id)} alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the channel's avatar (app/brand/avatar/route.ts), shown once its corner is known */}
        <img className="pl-wm" alt="" hidden />
      </div>
      <div className="pl-veil" />
      <div className="pl-hit" />
      <div className="pl-busy"><div className="pl-spin" /></div>
      <div className="pl-end">
        <button className="pl-replay" type="button" dangerouslySetInnerHTML={{ __html: `${REPLAY}もう一度見る` }} />
        <div className="pl-next">
          {endCards.map((o, i) => (
            <a key={o.id} href={paths.watch(o.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={paths.thumb(o.id)} alt="" loading="lazy" />
              <span><small>{i === 0 ? '次の動画' : o.stackLabel}</small><b>{o.title}</b></span>
            </a>
          ))}
        </div>
      </div>
      <button className="pl-big" aria-label="再生" dangerouslySetInnerHTML={{ __html: PLAY }} />
      <div className="pl-flash" />
      <header className="pl-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={AVATAR_URL} alt="" />
        <div><b>{video.title}</b><small>{CHANNEL.name} ・ {video.client}</small></div>
      </header>
      <div className="pl-ctrl">
        <div className="pl-bar">
          <div className="pl-chaps">
            {CHAPTERS.map((c, i) => (
              <div key={i} className="pl-chap" style={{ flex: `${Math.max(0.0001, (i + 1 < CHAPTERS.length ? CHAPTERS[i + 1].t : total) - c.t)} 1 0` }}><i /><b /></div>
            ))}
          </div>
          <div className="pl-knob" />
          <div className="pl-tip" />
        </div>
        <div className="pl-row">
          <button className="pl-btn" id="btnPlay" aria-label="再生 / 一時停止 (k)" title="再生 / 一時停止 (k)"><span className="ic-play">{ic.play}</span><span className="ic-pause">{ic.pause}</span></button>
          {next && <a className="pl-btn" href={paths.watch(next.id)} aria-label={`次の動画：${next.title} (Shift+N)`} title={`次へ (Shift+N)：${next.title}`}>{ic.next}</a>}
          <span className="pl-time">0:00 / {fmtLen(duration)}</span>
          <span className="pl-chapname" />
          <span className="pl-sp" />
          <button className="pl-btn pl-cc on" id="btnCc" aria-label="字幕 (c)" title="字幕 (c)" aria-pressed="true"><span>CC</span></button>
          <button className="pl-btn" id="btnKeys" aria-label="キー操作 (?)" title="キー操作 (?)">{ic.keys}</button>
          <button className="pl-btn pl-theater" id="btnTheater" aria-label="シアターモード (t)" title="シアターモード (t)"><span className="ic-theater">{ic.theater}</span><span className="ic-normal">{ic.normal}</span></button>
          <button className="pl-btn" id="btnFs" aria-label="全画面 (f)" title="全画面 (f)"><span className="ic-full">{ic.full}</span><span className="ic-exit">{ic.exit}</span></button>
        </div>
      </div>
      <div className="pl-keys">
        <div><kbd>Space</kbd>再生 / 一時停止（<kbd>K</kbd>も可）</div>
        <div><kbd>←</kbd><kbd>→</kbd>5 秒戻る / 進む　<kbd>J</kbd><kbd>L</kbd>10 秒</div>
        <div><kbd>0</kbd>〜<kbd>9</kbd>動画の 0〜90% の位置へ</div>
        <div><kbd>C</kbd>字幕　<kbd>T</kbd>シアターモード　<kbd>F</kbd>全画面</div>
        <div><kbd>Shift</kbd>+<kbd>N</kbd>次の動画　<kbd>/</kbd>検索</div>
      </div>
    </div>
  );
}
