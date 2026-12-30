/* GENERATED part ui-viewer.js: ThemeForge 2.4.4, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 279f4f3cb60bca39 */
/* ui-viewer.js: the picture viewer (optional part of ThemeForge; needs ui-components.js,
   ui-layers.js and ui-viewer.css). Directions: docs/parts/viewer.md

     <a href="full.jpg" data-ui-view="album"><img src="small.jpg" alt="Harbour"></a>
     UIComponents.viewer({ items: [{ src: 'full.jpg', alt: 'Harbour' }], index: 0 });

   Keys: left and right move (mirrored right to left), + - 0 zoom, I opens the options, Escape
   goes back a step. Fingers: sideways moves, two zoom, up brings the options, down closes. Wheel
   and trackpad zoom about the pointer. The ends stop: the last picture never turns into the first. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.back) { global.console.error('ui-viewer.js needs ui-components.js and ui-layers.js before it'); return; }
  if (UI.viewer) return;
  const doc = global.document;
  const KEY = 'ui-viewer-details';   // whether the options stay open beside the picture (wide windows)
  const GAP = 24;           // px between two pictures while one slides in
  const ANIM_MS = 240;

  /* ---- Sums (no page needed, so they are tested on their own) -------------- */

  /** Keep an index inside a list; 0 for an empty one. */
  function clampIndex(i, length) {
    const n = Math.trunc(Number(i));
    if (!Number.isFinite(n) || length <= 0) return 0;
    return Math.min(length - 1, Math.max(0, n));
  }

  /**
   * A cursor over a list of items. `step(+1)` is newer, `step(-1)` older; at an
   * end it returns false and does not move. `label()` is the "n / total" counter.
   */
  function createGallery(items, index = 0) {
    const list = Array.isArray(items) ? items.slice() : [];
    let at = clampIndex(index, list.length);
    return {
      get items() { return list; },
      get index() { return at; },
      get size() { return list.length; },
      current() { return list[at]; },
      canStep(dir) { return dir > 0 ? at < list.length - 1 : at > 0; },
      step(dir) {
        const next = at + (dir > 0 ? 1 : -1);
        if (next < 0 || next >= list.length) return false;
        at = next;
        return true;
      },
      go(i) { at = clampIndex(i, list.length); return at; },
      label() { return list.length > 1 ? `${at + 1} / ${list.length}` : ''; },
    };
  }

  /** The key -> direction map: ArrowRight = next (+1), ArrowLeft = previous (-1). In a
   *  right-to-left page the list runs right to left, so the arrows swap: ArrowLeft is next. */
  function keyDirection(key, { rtl = false } = {}) {
    const d = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    return rtl ? -d : d;
  }

  /**
   * Is the pointer over the picture? The controls show only then (or while it is on one of
   * them), and hide a moment after it leaves. `rect` is the media element's bounding rect.
   */
  function overMedia(clientX, clientY, rect) {
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return false;
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }

  /**
   * The visibility of the viewer chrome (close, download, caption, counter,
   * arrows). One boolean out, `onChange(visible)`, and three ways in:
   *
   *   pointer(inZone, onControl)  a mouse/pen moved: stay up while it is over the
   *                               picture or on a control, else fade after
   *                               `delay` ms
   *   tap()                       a touch tap on the picture: toggle, and STAY
   *                               (no hover on a phone, so no timer either)
   *   focusIn()/focusOut()        keyboard focus on a control keeps it up
   *
   * `flash()` shows it briefly (a keyboard step), then lets it fade like a
   * pointer that left. `open()` shows it for OPEN_SHOW_MS when the viewer opens, so
   * Close and the toolbar are visible before anyone moves the mouse or taps.
   * Timers are injectable for the tests.
   */
  const OPEN_SHOW_MS = 2000;

  function createChrome({ onChange, delay = 1500, setTimer = (fn, ms) => global.setTimeout(fn, ms), clearTimer = (id) => global.clearTimeout(id) } = {}) {
    let visible = false;
    let sticky = false;
    let focused = false;
    let timer = null;

    const emit = (v) => { if (v !== visible) { visible = v; if (onChange) onChange(v); } };
    const cancel = () => { if (timer !== null) { clearTimer(timer); timer = null; } };
    const fadeLater = () => {
      cancel();
      if (!visible || sticky || focused) return;
      timer = setTimer(() => { timer = null; if (!sticky && !focused) emit(false); }, delay);
    };

    return {
      get visible() { return visible; },
      get sticky() { return sticky; },
      flash() { sticky = false; emit(true); fadeLater(); },
      open(ms = OPEN_SHOW_MS) {
        sticky = false; cancel(); emit(true);
        timer = setTimer(() => { timer = null; if (!sticky && !focused) emit(false); }, ms);
      },
      pointer(inZone, onControl = false) {
        if (inZone || onControl) { sticky = false; cancel(); emit(true); } else fadeLater();
      },
      leave() { fadeLater(); },
      /** Show and stay until a tap hides it: a touch screen has no hover to bring it back. */
      pin() { cancel(); sticky = true; emit(true); },
      tap() {
        cancel();
        if (visible) { sticky = false; emit(false); } else { sticky = true; emit(true); }
      },
      focusIn() { focused = true; cancel(); emit(true); },
      focusOut() { focused = false; fadeLater(); },
      dispose() { cancel(); },
    };
  }

  /** 'x' | 'y' once the finger has moved `slop` px, null before. A zoomed picture always pans. */
  function dragAxis(dx, dy, { zoomed = false, slop = 10 } = {}) {
    if (zoomed) return 'pan';
    if (Math.hypot(dx, dy) < slop) return null;
    return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  }

  /** Past an end there is nothing to reveal: the picture moves a third as far, and never more
   *  than `max` px, so the edge is felt rather than hidden. */
  function rubberBand(dx, max = 80) {
    const d = dx / 3;
    return Math.max(-max, Math.min(max, d));
  }

  /**
   * A sideways drag let go: +1 next, -1 previous, 0 spring back. `vx` is px/ms (signed),
   * `width` the stage width. A step past an end is never taken.
   */
  function settleSwipe({ dx, vx = 0, width = 400, canPrev = true, canNext = true, rtl = false }) {
    const far = Math.abs(dx) > Math.max(40, width * 0.25);
    const flick = Math.abs(vx) > 0.45 && Math.abs(dx) > 24 && Math.sign(vx) === Math.sign(dx);
    if (!far && !flick) return 0;
    let dir = dx < 0 ? 1 : -1;
    if (rtl) dir = -dir;
    if (dir > 0 && !canNext) return 0;
    if (dir < 0 && !canPrev) return 0;
    return dir;
  }

  /** A vertical drag let go: 'sheet' (finger went up), 'close-sheet', 'close' or ''. */
  function settleVertical({ dy, vy = 0, sheetOpen = false }) {
    const up = dy < -50 || (vy < -0.45 && dy < -20);
    const down = dy > 50 || (vy > 0.45 && dy > 20);
    if (sheetOpen) return down ? 'close-sheet' : '';
    if (up) return 'sheet';
    if (dy > 110 || (vy > 0.6 && dy > 40)) return 'close';
    return '';
  }

  /** Two taps this close in time and place make a double tap (touch has no dblclick we can trust). */
  function isDoubleTap(prev, cur, { ms = 320, px = 30 } = {}) {
    return !!prev && !!cur && cur.t - prev.t <= ms && Math.hypot(cur.x - prev.x, cur.y - prev.y) <= px;
  }

  const ZOOM_MIN = 1;

  const ZOOM_MAX = 8;

  /** One press of + / - (or a wheel notch is a fraction of it). */
  const ZOOM_STEP = 1.25;

  function clampZoom(s) {
    const n = Number(s);
    if (!Number.isFinite(n)) return ZOOM_MIN;
    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, n));
  }

  /**
   * Zoom `view` ({s, tx, ty}) to scale `next`, keeping the screen point (px, py) where it is.
   * `rect` is the media element's CURRENT bounding rect (it already includes the transform).
   */
  function zoomAt(view, next, px, py, rect) {
    const s1 = clampZoom(next);
    if (s1 === ZOOM_MIN) return { s: ZOOM_MIN, tx: 0, ty: 0 };
    const s0 = view.s || 1;
    if (!rect || !(rect.width > 0)) return { s: s1, tx: view.tx, ty: view.ty };
    // The untransformed centre: the rect's centre minus the current translation.
    const c0x = rect.left + rect.width / 2 - view.tx;
    const c0y = rect.top + rect.height / 2 - view.ty;
    const ux = (px - c0x - view.tx) / s0;
    const uy = (py - c0y - view.ty) / s0;
    return { s: s1, tx: px - c0x - ux * s1, ty: py - c0y - uy * s1 };
  }

  /**
   * Keep a zoomed picture on screen: `base` is its untransformed size {w, h}, `vp` the viewport
   * {w, h}. The pan is limited to the part that sticks out; a picture that fits is centred.
   */
  function clampPan(view, base, vp) {
    if (!base || !vp) return view;
    const lim = (len, room) => Math.max(0, (len * view.s - room) / 2);
    const lx = lim(base.w, vp.w), ly = lim(base.h, vp.h);
    const clamp = (v, l) => Math.max(-l, Math.min(l, v)) || 0;     // || 0: never a -0
    return { s: view.s, tx: clamp(view.tx, lx), ty: clamp(view.ty, ly) };
  }

  /** "250%". */
  function zoomLabel(s) { return `${Math.round(clampZoom(s) * 100)}%`; }

  /**
   * Two fingers: the scale follows the distance between them and the point that was under
   * their middle stays under their middle as they move (zoom and pan in one). `rect0` is the
   * media's bounding rect when the pinch began, `v0` the view then.
   */
  function pinchView(v0, rect0, m0, d0, m1, d1) {
    const s1 = clampZoom(v0.s * (d1 / (d0 || 1)));
    if (!rect0 || !(rect0.width > 0)) return { s: s1, tx: v0.tx, ty: v0.ty };
    const c0x = rect0.left + rect0.width / 2 - v0.tx;
    const c0y = rect0.top + rect0.height / 2 - v0.ty;
    const ux = (m0.x - c0x - v0.tx) / (v0.s || 1);
    const uy = (m0.y - c0y - v0.ty) / (v0.s || 1);
    if (s1 === ZOOM_MIN) return { s: ZOOM_MIN, tx: 0, ty: 0 };
    return { s: s1, tx: m1.x - c0x - ux * s1, ty: m1.y - c0y - uy * s1 };
  }

  /**
   * The mouse wheel and the trackpad, one gesture at a time (a pause of `idleMs` starts a new one):
   *   ctrl + wheel (a trackpad pinch)   zoom, smoothly
   *   wheel up                          zoom in about the pointer
   *   wheel down, zoomed                zoom out
   *   wheel down at fit size            "scroll on down": the options come up, once the gesture has
   *                                     gone `sheetAt` px, and only if it STARTED at fit size, so a
   *                                     zoom-out that reaches fit never runs on into the sheet
   *   sideways (trackpad)               zoomed: pan; at fit: one step per gesture
   * Returns {kind:'zoom', factor} | {kind:'pan', dx, dy} | {kind:'sheet'} | {kind:'step', dir} | {kind:'none'}.
   */
  function createWheelGesture({ now = () => Date.now(), idleMs = 220, sheetAt = 90, stepAt = 70 } = {}) {
    let last = -Infinity;
    let accX = 0, accY = 0, fired = false, startedAtFit = true;
    return {
      feed({ dx = 0, dy = 0, ctrl = false, zoomed = false, sheetOpen = false, rtl = false }) {
        const t = now();
        if (t - last > idleMs) { accX = 0; accY = 0; fired = false; startedAtFit = !zoomed; }
        last = t;
        if (ctrl) return { kind: 'zoom', factor: Math.min(1.6, Math.max(1 / 1.6, Math.exp(-dy * 0.01))) };
        if (Math.abs(dx) > Math.abs(dy)) {
          if (zoomed) return { kind: 'pan', dx: -dx, dy: -dy };
          accX += dx;
          if (fired || Math.abs(accX) < stepAt) return { kind: 'none' };
          fired = true;
          const dir = accX > 0 ? 1 : -1;
          return { kind: 'step', dir: rtl ? -dir : dir };
        }
        if (dy < 0) return { kind: 'zoom', factor: Math.min(1.25, Math.exp(-dy * 0.002)) };
        if (dy > 0 && zoomed) return { kind: 'zoom', factor: Math.max(1 / 1.25, Math.exp(-dy * 0.002)) };
        if (dy > 0 && startedAtFit && !sheetOpen) {
          accY += dy;
          if (!fired && accY >= sheetAt) { fired = true; return { kind: 'sheet' }; }
        }
        return { kind: 'none' };
      },
    };
  }

  /**
   * What a neighbour slide (the picture one step either side of the one on screen) shows,
   * so that opening one picture never downloads the originals beside it:
   *   'original'  its original is already in memory (it was on screen a moment ago)
   *   'preview'   the size the page's list already has (`item.thumb`, given only when the list
   *               has loaded it, so it comes from the browser's cache)
   *   'none'      a placeholder: a video, no preview, or the device asks to save data
   * A neighbour's ORIGINAL is fetched only when the person moves to it or starts a swipe
   * toward it (see warmNeighbour), and never ahead of time with data saver on.
   */
  function neighbourSource(item, { video = false, loaded = false, saveData = false } = {}) {
    if (!item || video) return 'none';
    if (loaded) return 'original';
    if (saveData) return 'none';
    return item.thumb ? 'preview' : 'none';
  }

  /** 1536 -> "1.5 KB"; null for an unknown size. */
  function formatBytes(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v < 0) return null;
    if (v < 1024) return `${v} B`;
    const units = ['KB', 'MB', 'GB'];
    let x = v / 1024, i = 0;
    while (x >= 1024 && i < units.length - 1) { x /= 1024; i += 1; }
    return `${x >= 10 ? Math.round(x) : x.toFixed(1)} ${units[i]}`;
  }

  /** The file name a URL ends in ("/media/ab12.png?x=1" -> "ab12.png"); "" when there is none. */
  function fileNameFromUrl(url) {
    if (typeof url !== 'string') return '';
    const path = url.split(/[?#]/)[0];
    const last = path.slice(path.lastIndexOf('/') + 1);
    try { return decodeURIComponent(last); } catch { return last; }
  }

  /** "image/png" -> "PNG". */
  function typeLabel(mime) {
    const m = /^image\/([a-z0-9.+-]+)/i.exec(String(mime || ''));
    if (!m) return '';
    const sub = m[1].toLowerCase().replace('svg+xml', 'svg');
    return sub === 'jpeg' ? 'JPEG' : sub.toUpperCase();
  }

  /* ---- Small helpers -------------------------------------------------------- */

  function el(tag, attrs, kids) {
    const node = doc.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => {
      if (k === 'class') node.className = attrs[k]; else if (k === 'text') node.textContent = attrs[k]; else node.setAttribute(k, attrs[k]);
    });
    if (kids) node.append(...kids);
    return node;
  }
  function minus() {
    const svg = UI.icon('plus');
    const path = doc.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', 'M5 12h14');
    ['viewBox:0 0 24 24', 'fill:none', 'stroke:currentColor', 'stroke-width:2', 'stroke-linecap:round'].forEach((x) => { const i = x.indexOf(':'); svg.setAttribute(x.slice(0, i), x.slice(i + 1)); });
    svg.replaceChildren(path);
    return svg;
  }
  const media = (q) => { try { return global.matchMedia(q).matches; } catch (e) { return false; } };
  const narrow = () => media('(max-width: 720px)');
  const wantsSaveData = () => { const c = global.navigator.connection; return !!(c && c.saveData); };

  // An address that is a picture or a page, never a script.
  function safeUrl(url) {
    if (typeof url !== 'string' || !url) return '';
    try {
      const u = new global.URL(url, doc.baseURI);
      return /^(https?|blob):$/.test(u.protocol) || /^data:(image|video)\//i.test(url) ? url : '';
    } catch (e) { return ''; }
  }
  function cleanItem(raw) {
    const it = typeof raw === 'string' ? { src: raw } : raw || {};
    const src = safeUrl(it.src);
    if (!src) return null;
    const text = (v) => (v === undefined || v === null ? '' : String(v));
    return {
      src, thumb: safeUrl(it.thumb), href: safeUrl(it.href) || src, name: text(it.name), alt: text(it.alt),
      video: it.video === undefined ? /\.(mp4|webm|ogv|mov|m4v)([?#]|$)/i.test(src) : !!it.video,
      loop: it.loop !== false,   // only false turns it off
      text: text(it.text).trim(), textLabel: text(it.textLabel), copyLabel: text(it.copyLabel),
      details: (Array.isArray(it.details) ? it.details : []).map((d) => [text(d.label), text(d.value)]), data: it.data
    };
  }

  // Copying a picture needs https (or localhost) and a browser that has ClipboardItem.
  const canCopyImage = () => !!(global.isSecureContext && global.navigator.clipboard && global.navigator.clipboard.write && global.ClipboardItem);
  async function copyImage(url) {
    const res = await global.fetch(url, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    let blob = await res.blob();
    if (blob.type !== 'image/png') {
      // Browsers take only PNG on the clipboard: anything else is drawn again.
      const bmp = await global.createImageBitmap(blob);
      const c = doc.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d').drawImage(bmp, 0, 0);
      blob = await new Promise((done) => c.toBlob(done, 'image/png'));
    }
    await global.navigator.clipboard.write([new global.ClipboardItem({ 'image/png': blob })]);
  }

  /* ---- The viewer -----------------------------------------------------------
     items     [{ src, thumb, href, name, alt, video, text, textLabel, details, data }] or addresses
     index     the one to show first
     actions   [{ id, label, icon, danger, keep }]: the app's own buttons in the options
     onAction  (id, data, item), called after the viewer has closed; with `keep` while it stays
               open, and a promise it returns holds that button busy
     unmute    the words of the button on a video the browser will not start; false: no button by itself
     Returns the dialog, or null when there is nothing to show. Its on('blocked', ({ blocked }) => ...)
     says when that button comes and goes, as the stage does. */
  function viewer({ items, index = 0, actions = [], onAction = null, unmute = true } = {}) {
    const given = (Array.isArray(items) ? items : [items]).map(cleanItem);
    const first = given[clampIndex(index, given.length)];
    const list = given.filter(Boolean);
    if (!list.length) return null;
    const nav = createGallery(list, Math.max(0, list.indexOf(first)));
    const from = doc.activeElement;
    const t = (k, vars) => UI.t(k, from, vars);
    const multi = nav.size > 1;
    const isVideo = (it) => !!it && it.video;
    const failed = new Set();     // indexes whose original did not load
    const isPic = () => !isVideo(nav.current()) && !failed.has(nav.index);
    const rtl = global.getComputedStyle(doc.documentElement).direction === 'rtl';
    // The app's own buttons: one list for all, or a function that gives the list for one picture.
    const appActions = () => { let l = actions; if (typeof l === 'function') { try { const it = nav.current(); l = l(it.data, it); } catch (e) { global.console.error(e); l = []; } } return (Array.isArray(l) ? l : []).filter((a) => a && a.id && a.label); };

    // ---- the parts -----------------------------------------------------------------
    const chromeCls = 'ui-viewer-chrome';
    const iconBtn = (cls, label, icon, extra = {}) => el('button', {
      class: `${cls} ${chromeCls}`, type: 'button', 'aria-label': label, title: label, ...extra }, [icon]);
    const closeBtn = iconBtn('ui-viewer-close', t('close'), UI.icon('x'));
    const prevBtn = iconBtn('ui-viewer-nav ui-viewer-prev', t('viewerPrevious'), UI.icon('chevron-left'));
    const nextBtn = iconBtn('ui-viewer-nav ui-viewer-next', t('viewerNext'), UI.icon('chevron-right'));
    const counter = el('div', { class: `ui-viewer-counter ${chromeCls}`, 'aria-hidden': 'true' });
    const note = el('div', { class: 'ui-viewer-note', role: 'status', hidden: '' });

    const tool = (cls, label, kids, extra = {}) => el('button', {
      class: `ui-viewer-tool ${cls}`, type: 'button', 'aria-label': label, title: label, ...extra }, kids);
    const zoomOut = tool('ui-viewer-zoom-out', t('viewerZoomOut'), [minus()]);
    const zoomFit = tool('ui-viewer-zoom-label', t('viewerZoomFit'), [], { dir: 'ltr' });
    const zoomIn = tool('ui-viewer-zoom-in', t('viewerZoomIn'), [UI.icon('plus')]);
    const zoomGroup = el('div', { class: 'ui-viewer-group ui-viewer-zoom' }, [zoomOut, zoomFit, zoomIn]);
    const panelId = `ui-viewer-sheet-${Math.random().toString(36).slice(2, 8)}`;
    const optionsBtn = tool('ui-viewer-options-toggle', t('viewerOptions'),
      [UI.icon('ellipsis'), el('span', { class: 'ui-viewer-tool-text', text: t('viewerOptions') })],
      { 'aria-expanded': 'false', 'aria-controls': panelId });
    const dl = el('a', { class: 'ui-viewer-tool ui-viewer-download', 'aria-label': t('viewerDownload'), title: t('viewerDownload') },
      [UI.icon('download'), el('span', { class: 'ui-viewer-tool-text', text: t('viewerDownload') })]);
    const bar = el('div', { class: `ui-viewer-bar ${chromeCls}`, role: 'toolbar', 'aria-label': t('viewerToolbar') },
      [zoomGroup, optionsBtn, dl]);

    const slidePrev = el('div', { class: 'ui-viewer-slide ui-viewer-slide-prev', 'aria-hidden': 'true' });
    const slideCur = el('div', { class: 'ui-viewer-slide ui-viewer-slide-cur' });
    const slideNext = el('div', { class: 'ui-viewer-slide ui-viewer-slide-next', 'aria-hidden': 'true' });
    const track = el('div', { class: 'ui-viewer-track' }, [slidePrev, slideCur, slideNext]);
    const stage = el('div', { class: 'ui-viewer-stage' }, [track, closeBtn, ...(multi ? [prevBtn, nextBtn, counter] : []), bar]);

    const sheetTitle = el('h2', { class: 'ui-viewer-sheet-title', text: t('viewerOptions') });
    const sheetClose = el('button', { class: 'ui-viewer-tool ui-viewer-sheet-close', type: 'button',
      'aria-label': t('viewerHideOptions'), title: t('viewerHideOptions') }, [UI.icon('x')]);
    const sheetHead = el('div', { class: 'ui-viewer-sheet-head' }, [el('span', { class: 'ui-viewer-handle', 'aria-hidden': 'true' }), sheetTitle, sheetClose]);
    const sheetBody = el('div', { class: 'ui-viewer-sheet-body' });
    const sheet = el('section', { class: 'ui-viewer-sheet', id: panelId, 'aria-label': t('viewerOptions'), hidden: '' }, [sheetHead, sheetBody]);

    const lb = el('dialog', { class: `ui-viewer${rtl ? ' ui-viewer-rtl' : ''}`, 'aria-label': t('viewerDialog'), tabindex: '-1' }, [stage, sheet, note]);

    for (const n of [bar, closeBtn, prevBtn, nextBtn, counter, sheet]) {
      // A mouse press must not focus a control: Chrome makes a mouse-focused button
      // :focus-visible on the next key press, which pins the faded controls on screen.
      n.addEventListener('mousedown', (e) => { if (e.target.closest('button, a')) e.preventDefault(); });
    }

    // ---- open / close --------------------------------------------------------------
    const cleanups = [];
    const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
    const returnFocus = doc.activeElement;
    const chrome = createChrome({ delay: 700, onChange: (on) => lb.classList.toggle('ui-viewer-awake', on) });
    let popViewer = null;
    let popSheet = null;
    let closed = false;
    const busy = new WeakMap();    // item -> ids of kept actions still at work
    let current = null;            // the media element on screen
    let prompt = null, onTap = null, turn = 0;    // a video held back: the button; what a tap runs
    const hearers = [];            // of on('blocked')

    const close = ({ fromHistory = false } = {}) => {
      if (closed) return;
      closed = true;
      try { if (current && current.tagName === 'VIDEO') current.pause(); } catch { /* gone */ }
      unprompt();
      chrome.dispose();
      cleanups.forEach((f) => f());
      if (lb.open) lb.close();
      lb.remove();
      const ps = popSheet; popSheet = null;
      const pv = popViewer; popViewer = null;
      if (ps) ps();
      if (pv && !fromHistory) pv();
      if (returnFocus && returnFocus.isConnected && typeof returnFocus.focus === 'function') {
        try { returnFocus.focus(); } catch { /* best effort */ }
      }
    };
    closeBtn.addEventListener('click', () => close());

    const say = (text) => {
      note.textContent = text;
      note.hidden = false;
      global.clearTimeout(say.timer);
      say.timer = global.setTimeout(() => { note.hidden = true; }, 2500);
    };

    // ---- zoom / pan ------------------------------------------------------------------
    let view = { s: 1, tx: 0, ty: 0 };
    const stageSize = () => ({ w: stage.clientWidth || global.innerWidth, h: stage.clientHeight || global.innerHeight });
    const setView = (next) => {
      if (!current) return;
      view = clampPan(next, { w: current.offsetWidth, h: current.offsetHeight }, stageSize());
      current.style.transform = view.s === 1 && !view.tx && !view.ty ? '' : `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`;
      current.classList.toggle('ui-viewer-zoomed', view.s > 1);
      lb.classList.toggle('ui-viewer-is-zoomed', view.s > 1);
      zoomFit.textContent = zoomLabel(view.s);
      zoomOut.disabled = view.s <= ZOOM_MIN;
      zoomIn.disabled = view.s >= ZOOM_MAX;
    };
    const zoomTo = (s, px, py) => {
      if (!isPic() || !current) return;
      const r = current.getBoundingClientRect();
      const x = px == null ? r.left + r.width / 2 : px;
      const y = py == null ? r.top + r.height / 2 : py;
      setView(zoomAt(view, s, x, y, r));
    };
    const toggleZoomAt = (x, y) => { if (view.s > 1) setView({ s: 1, tx: 0, ty: 0 }); else zoomTo(2.5, x, y); };
    zoomIn.addEventListener('click', () => zoomTo(view.s * ZOOM_STEP));
    zoomOut.addEventListener('click', () => zoomTo(view.s / ZOOM_STEP));
    zoomFit.addEventListener('click', () => setView({ s: 1, tx: 0, ty: 0 }));

    // ---- the pictures ----------------------------------------------------------------
    // Only the picture on screen is loaded at full size. A neighbour shows what the opener's list
    // already has (neighbourSource): its preview, or a placeholder. Its original is fetched when
    // the person moves to it or starts a swipe toward it, never ahead of time with data saver on.
    // Originals are kept by index while they are on screen or a neighbour, so a step back does not
    // global.fetch again.
    const imgs = new Map();
    const imgFor = (i) => {
      let im = imgs.get(i);
      if (!im) {
        const it = nav.items[i];
        im = el('img', { src: it.src, draggable: 'false', decoding: 'async', class: 'ui-viewer-media',
          alt: it.alt || it.name || t('viewerPicture') });
        im.addEventListener('load', () => { failed.delete(i); if (im === current) { renderSheet(); setView(view); } });
        im.addEventListener('error', () => {
          failed.add(i);
          imgs.delete(i);
          if (im === current) show();
        });
        imgs.set(i, im);
      }
      im.style.transform = '';
      im.classList.remove('ui-viewer-zoomed');
      return im;
    };
    /** The picture on screen that did not load: a plain message and Retry; the arrows still work. */
    const errorFor = (i) => {
      const retry = el('button', { class: 'ui-viewer-act ui-viewer-retry', type: 'button' }, [UI.icon('refresh-cw'), el('span', { text: t('viewerRetry') })]);
      retry.addEventListener('click', () => { failed.delete(i); imgs.delete(i); show(); lb.focus(); });
      return el('div', { class: 'ui-viewer-error', role: 'alert' }, [el('p', { text: t('viewerLoadError') }), retry]);
    };
    const mediaFor = (i) => {
      const it = nav.items[i];
      if (failed.has(i)) return errorFor(i);
      if (!isVideo(it)) return imgFor(i);
      const video = el('video', { src: it.src, controls: '', autoplay: '', ...(it.loop === false ? {} : { loop: '' }), playsinline: '', class: 'ui-viewer-media' });
      video.addEventListener('play', () => { if (video === current) unprompt(); });     // started by its own controls
      return video;
    };
    const neighbourFor = (i) => {
      const it = nav.items[i];
      const how = neighbourSource(it, { video: isVideo(it), loaded: imgs.has(i), saveData: wantsSaveData() });
      if (how === 'original') return imgFor(i);
      if (how === 'preview') return el('img', { src: it.thumb, alt: '', draggable: 'false', decoding: 'async', class: 'ui-viewer-media ui-viewer-preview' });
      return el('div', { class: 'ui-viewer-ph' }, isVideo(it) ? [UI.icon('play')] : []);
    };
    /** Start loading the original one step in `dir` (a swipe toward it, or a step to it). */
    const warm = (dir) => {
      const j = nav.index + dir;
      if (j < 0 || j >= nav.size || imgs.has(j) || failed.has(j)) return;
      const it = nav.items[j];
      if (!isVideo(it) && !wantsSaveData()) imgFor(j);
    };

    /* ---- a video the browser will not start: a real button on the picture ------------- */
    const tell = (blocked) => hearers.slice().forEach((fn) => { try { fn({ blocked }); } catch (e) { global.console.error(e); } });
    function showPrompt(before = '') {
      if (prompt || closed) return;
      const words = (typeof unmute === 'string' && unmute) || t('viewerPlay');
      const button = el('button', { class: 'ui-btn ui-viewer-unmute', type: 'button', 'aria-label': words, title: words }, [UI.icon('play'), el('span', { text: words })]);
      button.addEventListener('click', unmuteTap);
      prompt = button;
      slideCur.append(button);
      UI.announce(before + words, lb);
      tell(true);
    }
    function unprompt() {
      turn++; onTap = null; if (!prompt) return;
      const button = prompt; prompt = null;
      const focused = button.contains(doc.activeElement); button.remove();
      if (focused && !closed) lb.focus();
      tell(false);
    }
    /* Everything here runs inside the tap, which is the only time a browser lets a video start. */
    function unmuteTap() {
      const video = current, retry = onTap || (video && video.tagName === 'VIDEO' ? () => video.play() : null);
      const again = onTap; unprompt(); const mine = turn;
      if (!retry) return;
      // Cut short by something newer, or a file that does not play: neither is the browser holding it back.
      const failed = (e) => { if (mine === turn && !(e && /^(AbortError|NotSupportedError)$/.test(e.name))) blocked(again); };
      try { const got = retry(); if (got && got.then) got.then(null, failed); } catch (e) { global.console.warn('viewer: ' + ((e && e.message) || e)); failed(e); }
    }
    function blocked(retry) {
      if (!closed && retry === false) unprompt();
      else if (!closed) { turn++; onTap = typeof retry === 'function' ? retry : null; showPrompt(); }
      return lb;
    }

    const renderPosition = () => {
      counter.replaceChildren(...(nav.label() ? [el('bdi', { dir: 'ltr', text: nav.label() })] : []));
      if (multi) UI.announce(t('viewerPosition', { n: nav.index + 1, total: nav.size }), lb);
      const atStart = !nav.canStep(-1), atEnd = !nav.canStep(1);
      const lost = (atStart && doc.activeElement === prevBtn) || (atEnd && doc.activeElement === nextBtn);
      prevBtn.hidden = atStart;
      nextBtn.hidden = atEnd;
      if (lost) ((atStart ? nextBtn : prevBtn).hidden ? lb : (atStart ? nextBtn : prevBtn)).focus();
    };

    const show = () => {
      const i = nav.index;
      try { if (current && current.tagName === 'VIDEO') current.pause(); } catch { /* gone */ }
      unprompt();
      const shown = mediaFor(i);
      current = shown.classList.contains('ui-viewer-media') ? shown : null;
      slideCur.replaceChildren(shown);
      const [before, after] = [i - 1, i + 1];
      slidePrev.replaceChildren(...(before >= 0 ? [neighbourFor(before)] : []));
      slideNext.replaceChildren(...(after < nav.size ? [neighbourFor(after)] : []));
      const keep = new Set([i, i - 1, i + 1]);
      for (const k of [...imgs.keys()]) if (!keep.has(k)) imgs.delete(k);
      view = { s: 1, tx: 0, ty: 0 };
      setView(view);
      zoomGroup.hidden = !isPic();
      const it = nav.current();
      // The same address as the sheet's Download (a video too: it is a file like any other).
      dl.setAttribute('href', it.href);
      dl.setAttribute('download', it.name);
      renderPosition();
      renderSheet();
      /* autoplay is refused in silence; play() says why. Only that one refusal is "blocked". */
      const video = current;
      if (unmute === false || !video || video.tagName !== 'VIDEO') return;
      const got = video.play();
      if (got) got.catch((e) => {
        if (e && e.name === 'NotAllowedError' && video === current && video.paused) showPrompt(multi ? `${t('viewerPosition', { n: nav.index + 1, total: nav.size })}. ` : '');
      });
    };

    // ---- moving: the track slides, then the list steps ---------------------------------
    let animating = false;
    const setTrack = (px, animate) => {
      track.classList.toggle('ui-viewer-anim', !!animate && !UI.reducedMotion());
      track.style.transform = px ? `translateX(${px}px)` : '';
    };
    const stepBy = (dir, { flash = false } = {}) => {
      if (animating || !nav.canStep(dir)) { if (!animating) setTrack(0, true); return false; }
      warm(dir);
      const finish = () => { animating = false; setTrack(0, false); nav.step(dir); show(); if (flash) chrome.flash(); };
      if (UI.reducedMotion() || !track.isConnected) { finish(); return true; }
      animating = true;
      const w = stage.clientWidth || global.innerWidth;
      // Next lies after the picture in reading order: to the right (left in RTL), so the
      // track moves the other way.
      setTrack((rtl ? 1 : -1) * dir * (w + GAP), true);
      let done = false;
      const end = () => { if (done) return; done = true; track.removeEventListener('transitionend', end); finish(); };
      track.addEventListener('transitionend', end);
      global.setTimeout(end, ANIM_MS + 80);
      return true;
    };
    prevBtn.addEventListener('click', () => stepBy(-1));
    nextBtn.addEventListener('click', () => stepBy(1));

    // ---- the options sheet ---------------------------------------------------------------
    const probes = new Map();     // src -> {bytes, mime} from one HEAD request
    let sheetOpen = false;
    const probeFor = (it) => {
      const p = { ...(probes.get(it.src) || {}) };
      if (current && current.tagName === 'IMG' && current.naturalWidth) { p.width = current.naturalWidth; p.height = current.naturalHeight; }
      return p;
    };
    const fetchProbe = (it) => {
      if (probes.has(it.src)) return;
      probes.set(it.src, {});
      if (new global.URL(it.src, doc.baseURI).origin !== global.location.origin) return;   // nobody else is asked
      global.fetch(it.src, { method: 'HEAD', credentials: 'same-origin' }).then((r) => {
        if (!r.ok) return;
        const n = Number(r.headers.get('content-length'));
        probes.set(it.src, { bytes: Number.isFinite(n) && n > 0 ? n : null, mime: r.headers.get('content-type') || '' });
        if (nav.current() === it) renderSheet();
      }).catch(() => {});
    };
    const actBtn = (label, icon, onclick, cls = '') => {
      const b = el('button', { class: `ui-viewer-act ${cls}`.trim(), type: 'button' }, [icon, el('span', { text: label })]);
      b.addEventListener('click', onclick);
      return b;
    };
    let later = false;
    function renderSheet() {
      if (!sheetOpen) return;
      // A dialog of the app lies over this one: the button that gets the focus back when it closes has to be there still.
      const over = doc.activeElement && doc.activeElement.closest('dialog[open]');
      if (lb.open && over && over !== lb) {
        if (!later) { later = true; lb.addEventListener('focusin', () => { later = false; if (!closed) renderSheet(); }, { once: true }); }
        return;
      }
      const it = nav.current();
      fetchProbe(it);
      const had = doc.activeElement;
      const focusedIdx = [...sheetBody.querySelectorAll('button, a')].indexOf(had);
      const focusedId = focusedIdx >= 0 && had.getAttribute('data-action');
      const acts = el('div', { class: 'ui-viewer-acts' });
      // The page's own actions first, the viewer's after them, anything destructive last.
      // aria-disabled, not disabled: the button keeps the focus while it is busy.
      const working = (b, on) => ['aria-busy', 'aria-disabled'].forEach((n) => (on ? b.setAttribute(n, 'true') : b.removeAttribute(n)));
      const appBtn = (a) => {
        const b = actBtn(a.label, UI.icon(a.icon || 'chevron-right'), () => {
          const item = nav.current();
          if (!a.keep) {
            close();
            if (typeof onAction === 'function') onAction(a.id, item.data, item);
            return;
          }
          const ids = busy.get(item) || busy.set(item, new Set()).get(item);
          if (ids.has(a.id)) return;
          ids.add(a.id);
          const after = () => { ids.delete(a.id); if (!closed) renderSheet(); };
          const failed = (e) => { global.console.error('UIComponents.viewer: onAction failed', e); after(); };
          let out;
          try { out = typeof onAction === 'function' ? onAction(a.id, item.data, item) : null; } catch (e) { failed(e); return; }
          if (!out || typeof out.then !== 'function') { after(); return; }
          // Marked where it is: a redraw now would take the focus from under a dialog the app has opened.
          sheetBody.querySelectorAll('[data-action]').forEach((n) => { if (n.getAttribute('data-action') === String(a.id) && nav.current() === item) working(n, true); });
          out.then(after, failed);
        }, a.danger ? 'ui-viewer-act-danger' : '');
        b.setAttribute('data-action', a.id);
        if (busy.has(it) && busy.get(it).has(a.id)) working(b, true);
        return b;
      };
      const mine = appActions(); acts.append(...mine.filter((a) => !a.danger).map(appBtn));
      const href = it.href;
      if (it.text) {
        acts.append(actBtn(it.copyLabel || t('viewerCopyText'), UI.icon('copy'), async (e) => {
          const button = e.currentTarget;
          say(t(await UI.copy(it.text) ? 'copied' : 'copyFailed'));
          button.focus();
        }));
      }
      if (isPic() && canCopyImage()) {
        acts.append(actBtn(t('viewerCopyImage'), UI.icon('image'), async () => {
          try { await copyImage(href); say(t('viewerImageCopied')); } catch { say(t('copyFailed')); }
        }));
      }
      acts.append(
        el('a', { class: 'ui-viewer-act', href, download: it.name },
          [UI.icon('download'), el('span', { text: t('viewerDownload') })]),
        el('a', { class: 'ui-viewer-act', href, target: '_blank', rel: 'noopener noreferrer' },
          [UI.icon('external-link'), el('span', { text: t('viewerOpenOriginal') })]),
        ...mine.filter((a) => a.danger).map(appBtn));
      const rows = el('dl', { class: 'ui-viewer-rows' });
      const probe = probeFor(it);
      const size = [probe.width ? `${probe.width} × ${probe.height}` : '', formatBytes(probe.bytes), typeLabel(probe.mime)].filter(Boolean).join(' · ');
      for (const [label, value] of [[t('viewerFile'), it.name || fileNameFromUrl(it.src)], [t('viewerSize'), size], ...it.details]) {
        if (value) rows.append(el('dt', { text: label }), el('dd', { text: value, dir: 'auto' }));
      }
      const kids = [acts, el('h3', { class: 'ui-viewer-sub', text: t('viewerDetails') }), rows];
      if (it.text) {
        if (it.textLabel) kids.push(el('h3', { class: 'ui-viewer-sub', text: it.textLabel }));
        kids.push(el('p', { class: 'ui-viewer-text', text: it.text, dir: 'auto' }));
      }
      sheetBody.replaceChildren(...kids);
      // A re-render (the next picture, a size that arrived) keeps the focus on the same control.
      if (focusedIdx >= 0) {
        const all = [...sheetBody.querySelectorAll('button, a')];
        const b = (focusedId && all.find((n) => n.getAttribute('data-action') === focusedId)) || all[Math.min(focusedIdx, all.length - 1)];
        if (b) b.focus();
      }
    }
    const setSheet = (on, { remember = true, fromHistory = false, focus = true } = {}) => {
      on = !!on;
      if (on === sheetOpen) return;
      sheetOpen = on;
      sheet.hidden = !on;
      sheet.style.transform = '';
      lb.classList.toggle('ui-viewer-sheet-open', on);
      optionsBtn.setAttribute('aria-expanded', String(on));
      if (remember && !narrow()) { try { global.localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* a nicety */ } }
      if (on) {
        renderSheet();
        if (!popSheet && !fromHistory) popSheet = UI.back(() => { popSheet = null; setSheet(false, { fromHistory: true }); });
        // On a phone the toolbar hides under the sheet: the focus moves into the sheet.
        if (focus && (doc.activeElement === optionsBtn || !lb.contains(doc.activeElement) || doc.activeElement === lb)
            && narrow()) (sheetBody.querySelector('button, a') || sheetClose).focus();
      } else {
        const ps = popSheet; popSheet = null;
        if (ps && !fromHistory) ps();
        if (sheet.contains(doc.activeElement) || doc.activeElement === doc.body) {
          (optionsBtn.offsetParent !== null ? optionsBtn : lb).focus();
        }
      }
      global.requestAnimationFrame(() => setView(view));   // the picture area changed size
    };
    optionsBtn.addEventListener('click', () => setSheet(!sheetOpen));
    sheetClose.addEventListener('click', () => setSheet(false));

    // ---- keyboard: ← → (mirrored in RTL), + - 0, I; Esc in the capture phase -----------------
    const mine = (e) => !e.defaultPrevented && (e.target === doc.body || lb.contains(e.target));
    listen(global, 'keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !mine(e)) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
      if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomTo(view.s * ZOOM_STEP); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomTo(view.s / ZOOM_STEP); return; }
      if (e.key === '0') { e.preventDefault(); setView({ s: 1, tx: 0, ty: 0 }); return; }
      if (e.key === 'i' || e.key === 'I') { e.preventDefault(); setSheet(!sheetOpen); return; }
      const dir = keyDirection(e.key, { rtl });
      if (!dir || !multi) return;
      e.preventDefault();
      stepBy(dir, { flash: true });
    });
    // Escape, and a phone's Back where the browser asks the dialog first: the sheet, then the viewer.
    const stepOut = (e) => { e.preventDefault(); e.stopPropagation(); if (sheetOpen) setSheet(false); else close(); };
    listen(global, 'keydown', (e) => { if (e.key === 'Escape' && mine(e)) stepOut(e); }, true);
    lb.addEventListener('cancel', (e) => { if (e.target === lb) stepOut(e); });
    lb.addEventListener('close', (e) => { if (e.target === lb) close(); });

    // ---- wheel and trackpad ------------------------------------------------------------------
    const wheel = createWheelGesture();
    lb.addEventListener('wheel', (e) => {
      if (sheet.contains(e.target)) return;          // the sheet scrolls itself
      e.preventDefault();
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (global.innerHeight || 800) : 1;
      const r = wheel.feed({ dx: e.deltaX * k, dy: e.deltaY * k, ctrl: e.ctrlKey, zoomed: view.s > 1, sheetOpen, rtl });
      if (r.kind === 'zoom') zoomTo(view.s * r.factor, e.clientX, e.clientY);
      else if (r.kind === 'pan') setView({ s: view.s, tx: view.tx + r.dx, ty: view.ty + r.dy });
      else if (r.kind === 'sheet') setSheet(true);
      else if (r.kind === 'step' && multi) stepBy(r.dir);
    }, { passive: false });

    // ---- pointers: swipe, pull, pan, pinch, tap, double tap ---------------------------------
    const pts = new Map();
    let g = null;               // the gesture in progress
    let lastTap = null;
    let lastType = 'mouse';
    let suppressClick = false;
    let pressed = null;         // what the press began on: the stage captures the pointer, so a click names the stage
    const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    const slideTo = (dy, animate) => {
      slideCur.classList.toggle('ui-viewer-anim', !!animate && !UI.reducedMotion());
      slideCur.style.transform = dy ? `translateY(${dy}px)` : '';
      lb.style.setProperty('--ui-viewer-dim', String(dy > 0 ? Math.max(0.35, 1 - dy / 500) : 1));
    };
    stage.addEventListener('pointerdown', (e) => {
      lastType = e.pointerType || 'mouse';
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pressed = e.target;
      // The arrows lie where a thumb starts a swipe: a finger may swipe from one, a tap presses it.
      const arrow = e.pointerType === 'touch' && !!e.target.closest('.ui-viewer-nav');
      if (!arrow && e.target.closest(`button, a, .${chromeCls}`)) return;
      if (current && current.tagName === 'VIDEO' && e.target === current) return;   // its own controls
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { stage.setPointerCapture(e.pointerId); } catch { /* not every pointer can be captured */ }
      if (pts.size === 2 && isPic() && current) {
        setTrack(0, false); slideTo(0, false);
        g = { kind: 'pinch', v0: view, rect0: current.getBoundingClientRect(), m0: mid(), d0: spread() };
        return;
      }
      if (pts.size > 2) return;
      const now = global.performance.now();
      const base = { x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, lt: now, t0: now, vx: 0, vy: 0, type: e.pointerType, arrow };
      if (e.pointerType === 'mouse') {
        e.preventDefault();
        g = view.s > 1 && e.target === current ? { kind: 'pan', ...base } : { kind: 'mouse', ...base };
        return;
      }
      g = { kind: view.s > 1 ? 'pan' : 'pending', ...base };
    });
    listen(global, 'pointermove', (e) => {
      if (!pts.has(e.pointerId)) {
        if (e.pointerType !== 'touch') {
          chrome.pointer(current ? overMedia(e.clientX, e.clientY, current.getBoundingClientRect()) : false, nearControl(e.clientX, e.clientY));
        }
        return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!g) return;
      if (g.kind === 'pinch') {
        if (pts.size === 2) setView(pinchView(g.v0, g.rect0, g.m0, g.d0, mid(), spread()));
        return;
      }
      const now = global.performance.now();
      const dt = Math.max(1, now - g.lt);
      g.vx = 0.7 * ((e.clientX - g.lx) / dt) + 0.3 * g.vx;
      g.vy = 0.7 * ((e.clientY - g.ly) / dt) + 0.3 * g.vy;
      const stepX = e.clientX - g.lx, stepY = e.clientY - g.ly;
      g.lx = e.clientX; g.ly = e.clientY; g.lt = now;
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (g.kind === 'pan') { setView({ s: view.s, tx: view.tx + stepX, ty: view.ty + stepY }); return; }
      if (g.kind === 'mouse') return;
      if (g.kind === 'pending') {
        const axis = dragAxis(dx, dy, { zoomed: view.s > 1 });
        if (!axis) return;
        g.kind = axis;
      }
      if (g.kind === 'x') {
        // Moving left reveals what lies to the right: next in LTR, previous in RTL.
        const toward = (dx < 0 ? 1 : -1) * (rtl ? -1 : 1);
        if (multi && g.warmed !== toward && nav.canStep(toward)) { g.warmed = toward; warm(toward); }
        setTrack(multi && nav.canStep(toward) ? dx : rubberBand(dx), false);
      } else if (g.kind === 'y' && !sheetOpen) {
        slideTo(dy > 0 ? dy : dy / 3, false);
      }
    });
    const endPointer = (e, cancelled) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (!g) return;
      if (g.kind === 'pinch') { if (pts.size < 2) g = { kind: 'done' }; return; }
      if (pts.size) return;
      const s = g; g = null;
      if (s.kind === 'done') return;
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
      if (cancelled) { setTrack(0, true); slideTo(0, true); return; }
      if (s.kind === 'x') {
        const dir = multi ? settleSwipe({ dx, vx: s.vx, width: stage.clientWidth, canPrev: nav.canStep(-1), canNext: nav.canStep(1), rtl }) : 0;
        if (dir) stepBy(dir); else setTrack(0, true);
        return;
      }
      if (s.kind === 'y') {
        const v = settleVertical({ dy, vy: s.vy, sheetOpen });
        if (v === 'close') { close(); return; }
        slideTo(0, true);
        if (v === 'sheet') setSheet(true);
        else if (v === 'close-sheet') setSheet(false);
        return;
      }
      if ((s.kind === 'mouse' || s.kind === 'pan') && s.type === 'mouse') {
        // A drag (a pan) that ends over the backdrop must not read as a click on it.
        suppressClick = Math.hypot(dx, dy) > 5;
        return;
      }
      // A touch that hardly moved is a tap, zoomed in or not (zoomed, a drag pans instead).
      if ((s.kind === 'pending' || (s.kind === 'pan' && Math.hypot(dx, dy) < 10)) && s.type !== 'mouse') {
        if (s.arrow) return;   // the arrow answers it
        // A touch tap: show or hide the controls; a second tap close by zooms.
        const tap = { x: e.clientX, y: e.clientY, t: global.performance.now() };
        if (isPic() && isDoubleTap(lastTap, tap)) { lastTap = null; chrome.tap(); toggleZoomAt(tap.x, tap.y); return; }
        lastTap = tap;
        chrome.tap();
      }
    };
    listen(global, 'pointerup', (e) => endPointer(e, false));
    listen(global, 'pointercancel', (e) => endPointer(e, true));
    stage.addEventListener('dblclick', (e) => {
      if (lastType === 'touch' || !isPic() || (e.target !== current && pressed !== current)) return;
      e.preventDefault();
      toggleZoomAt(e.clientX, e.clientY);
    });
    // A mouse click on the backdrop closes, unless it is on (or right by) a control that was still
    // fading in: then it was a missed control click. A touch tap never closes (it shows the controls).
    stage.addEventListener('click', (e) => {
      if (lastType === 'touch' || lastType === 'pen') return;
      if (suppressClick) { suppressClick = false; return; }
      if ([e.target, pressed].some((n) => n && n.closest('button, a, .ui-viewer-media, .ui-viewer-ph, .ui-viewer-error'))) return;
      if (nearControl(e.clientX, e.clientY)) return;
      close();
    });

    // The sheet's head (handle, title) is a drag handle on a phone: pull it down to put it away.
    let sg = null;
    sheetHead.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || e.pointerType === 'mouse') return;
      sg = { id: e.pointerId, y0: e.clientY, ly: e.clientY, lt: global.performance.now(), vy: 0 };
      try { sheetHead.setPointerCapture(e.pointerId); } catch { /* fine */ }
    });
    sheetHead.addEventListener('pointermove', (e) => {
      if (!sg || e.pointerId !== sg.id) return;
      const now = global.performance.now();
      sg.vy = (e.clientY - sg.ly) / Math.max(1, now - sg.lt); sg.ly = e.clientY; sg.lt = now;
      const dy = Math.max(0, e.clientY - sg.y0);
      if (narrow()) sheet.style.transform = dy ? `translateY(${dy}px)` : '';
    });
    const sheetUp = (e) => {
      if (!sg || e.pointerId !== sg.id) return;
      const dy = e.clientY - sg.y0; const vy = sg.vy; sg = null;
      sheet.style.transform = '';
      if (settleVertical({ dy, vy, sheetOpen: true }) === 'close-sheet') setSheet(false);
    };
    sheetHead.addEventListener('pointerup', sheetUp);
    sheetHead.addEventListener('pointercancel', () => { sg = null; sheet.style.transform = ''; });

    // A control tapped right after a pan or a pinch gets no click from Chrome (the tap is read as
    // the end of the gesture), so a viewer button answers its own tap: the browser's click is
    // cancelled and the button is clicked once, here.
    let ctlTouch = null;
    lb.addEventListener('touchstart', (e) => {
      const t0 = e.touches[0];
      const ctl = e.touches.length === 1 && e.target.closest ? e.target.closest('button, a') : null;
      ctlTouch = ctl ? { ctl, x: t0.clientX, y: t0.clientY } : null;
    }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      const s = ctlTouch; ctlTouch = null;
      const t1 = e.changedTouches[0];
      if (!s || !t1 || e.touches.length || s.ctl.disabled || !lb.contains(s.ctl)) return;
      if (Math.abs(t1.clientX - s.x) > 10 || Math.abs(t1.clientY - s.y) > 10) return;
      const under = doc.elementFromPoint(t1.clientX, t1.clientY);
      if (!under || under.closest('button, a') !== s.ctl) return;
      e.preventDefault();
      s.ctl.click();
    });

    // ---- the controls: over the picture, a touch tap, keyboard focus ---------------------------
    // "On a control" is worked out from where the controls ARE: a faded control takes no pointer
    // events, so a slow move from the picture to an arrow would otherwise reach it hidden.
    const nearControl = (x, y) => [...lb.querySelectorAll(`.${chromeCls}`)]
      .filter((n) => !n.hidden && n.offsetParent !== null).map((n) => n.getBoundingClientRect())
      .some((r) => r.width > 0 && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12);
    lb.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') chrome.leave(); });
    lb.addEventListener('focusin', (e) => {
      if (e.target.closest && e.target.closest(`.${chromeCls}`) && e.target.matches && e.target.matches(':focus-visible')) chrome.focusIn();
    });
    lb.addEventListener('focusout', (e) => { if (e.target.closest && e.target.closest(`.${chromeCls}`)) chrome.focusOut(); });
    listen(global, 'resize', () => { setTrack(0, false); setView(view); });

    // ---- go ---------------------------------------------------------------------------------
    doc.body.append(lb);
    lb.showModal();
    cleanups.push(UI.layers.push({ node: lb, close: () => close() }));
    popViewer = UI.back(() => { popViewer = null; close({ fromHistory: true }); });
    show();
    let wantSheet = false;
    try { wantSheet = !narrow() && global.localStorage.getItem(KEY) === '1'; } catch { /* a nicety */ }
    if (wantSheet) setSheet(true, { remember: false, focus: false });
    // The dialog itself takes the focus, not ✕: a focused control would pin the controls open.
    lb.focus();
    // The controls show on open. A touch screen has no hover to bring them back, so there they
    // stay until a tap on the picture hides them; with a mouse they fade after a moment.
    if (media('(hover: none)')) chrome.pin(); else chrome.open();
    /* News for one item while the viewer is open, such as a status that came late: update(place or src, { details, ... }). */
    lb.update = (which, more) => {
      const it = typeof which === 'number' ? given[which] : list.find((x) => x.src === which || x.src === safeUrl(which));
      if (!it || !more) return false;
      // Through the same cleaning as at the start. The address and the kind of an item stay what they were.
      const was = Object.assign({}, it, { details: it.details.map(([label, value]) => ({ label, value })) });
      Object.assign(it, cleanItem(Object.assign(was, more, { src: it.src, video: it.video })));
      // The video on screen takes a new loop as it plays: the element is not made again.
      // One that has run to its end stands still; told to repeat, it begins again. (Before loop is set: with it on no video has ended, and WebKit waits a second.)
      if (nav.current() === it && current && current.tagName === 'VIDEO') {
        if ('loop' in more && it.loop && !current.loop && current.ended) { const p = current.play(); if (p) p.catch(() => {}); }
        current.loop = it.loop;
      }
      if (nav.current() === it) { dl.setAttribute('href', it.href); dl.setAttribute('download', it.name); renderSheet(); }
      return true;
    };
    lb.blocked = blocked;
    lb.on = (type, fn) => { if (type !== 'blocked') return () => {}; hearers.push(fn); return () => { const i = hearers.indexOf(fn); if (i >= 0) hearers.splice(i, 1); }; };
    return lb;
  }

  /* ---- Links that open it: a plain link when there is no script ------------- */

  doc.addEventListener('click', (e) => {
    const link = e.target.closest ? e.target.closest('a[data-ui-view]') : null;
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const album = link.getAttribute('data-ui-view');
    const links = album ? [...doc.querySelectorAll('a[data-ui-view]')].filter((a) => a.getAttribute('data-ui-view') === album) : [link];
    const items = links.map((a) => {
      const img = a.querySelector('img');
      return { src: a.href, thumb: img ? img.currentSrc || img.src : '', alt: img ? img.alt : a.textContent.trim(), name: a.getAttribute('download') || '', text: a.getAttribute('data-ui-text') || '', data: a };
    });
    if (viewer({ items, index: links.indexOf(link) })) e.preventDefault();
  });

  viewer.sums = { createGallery, keyDirection, overMedia, createChrome, dragAxis, rubberBand, settleSwipe, settleVertical, isDoubleTap, zoomAt, clampPan, zoomLabel, pinchView, createWheelGesture, neighbourSource, formatBytes, fileNameFromUrl, typeLabel, safeUrl };
  UI.viewer = viewer;
  UI.part('viewer', /*@version*/'2.4.4', true);
})(window);
