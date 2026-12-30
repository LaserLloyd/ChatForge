/* GENERATED part ui-windows.js: ThemeForge 2.5.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 5893c493bc54607b */
/* ui-windows.js: windows over the page, docking and a pill switcher (optional part of ThemeForge;
   needs ui-components.js, ui-layers.js and ui-windows.css). Directions: docs/parts/windows.md

     <ui-window name="notes" heading="Notes" dock="left right"> ...content... </ui-window>
     <ui-switcher></ui-switcher>
     UIComponents.windows.open('notes');

   The content stays where the page put it, in a slot: nothing here moves, wraps or styles an
   element it did not make, so a framework that redraws the page (Vue, React, NiceGUI) keeps
   working, and an <iframe> inside is never reloaded. Position and size are written to the frame
   in the window's own shadow tree; what the page may read is in data-ui-* attributes. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.drag) { global.console.error('ui-windows.js needs ui-components.js and ui-layers.js before it'); return; }
  if (UI.windows) return;
  const doc = global.document;
  const root = doc.documentElement;

  const LAYOUTS = ['float', 'left', 'right', 'full'];
  const SIDES = ['left', 'right'];
  const PHONE = '(max-width: 599.98px)';
  const EDGE = 24;            // px from an edge of the area that snaps
  const GAP = 16;             // px a new window keeps from the edges
  const STEP = 24, STEP_BIG = 96;   // px per arrow key, and with Shift
  const MIN_PAGE = 320;       // px the page keeps beside docked windows
  const CLOSE_PULL = 64;      // px a pill is pulled up to close its window
  const SHEET_PULL = 96;      // px a full-screen window is pulled down to minimise it
  const KEEP = 48;            // windows whose place is remembered

  const isPhone = () => { try { return global.matchMedia(PHONE).matches; } catch (e) { return global.innerWidth < 600; } };
  const isRtl = () => global.getComputedStyle(root).direction === 'rtl';
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);

  /* ---- Sums (no page needed, so they are tested on their own) -------------- */

  function cleanRect(r) {
    if (!r || ![r.x, r.y, r.w, r.h].every((v) => finite(v) && Math.abs(v) <= 20000) || r.w <= 0 || r.h <= 0) return null;
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
  }

  // A first place: the size asked for, up to the area less a gap, at the end side.
  function firstRect(o, area, rtl) {
    const w = Math.min(area.w, Math.max(o.minW, Math.min(o.w, area.w - 2 * GAP)));
    const h = Math.min(area.h, Math.max(o.minH, Math.min(o.h, area.h - 2 * GAP)));
    return { x: rtl ? Math.min(GAP, area.w - w) : Math.max(0, area.w - w - GAP), y: Math.max(0, Math.min(GAP, area.h - h)), w, h };
  }

  // Inside the area and never under the smallest size, unless the area itself is smaller.
  function clampRect(rect, o, area, rtl) {
    const r = cleanRect(rect) || firstRect(o, area, rtl);
    const w = Math.min(area.w, Math.max(Math.min(area.w, o.minW), r.w));
    const h = Math.min(area.h, Math.max(Math.min(area.h, o.minH), r.h));
    return { x: Math.min(Math.max(0, r.x), area.w - w), y: Math.min(Math.max(0, r.y), area.h - h), w, h };
  }

  // An edge or corner ('n', 'se', ...) dragged by dx, dy: the opposite edge stays where it is.
  function resizeRect(start, dir, dx, dy, o, area) {
    let left = start.x, top = start.y, right = start.x + start.w, bottom = start.y + start.h;
    const minW = Math.min(area.w, o.minW), minH = Math.min(area.h, o.minH);
    if (dir.includes('e')) right = Math.min(area.w, Math.max(left + minW, right + dx));
    if (dir.includes('w')) left = Math.max(0, Math.min(right - minW, left + dx));
    if (dir.includes('s')) bottom = Math.min(area.h, Math.max(top + minH, bottom + dy));
    if (dir.includes('n')) top = Math.max(0, Math.min(bottom - minH, top + dy));
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  // Where letting go would snap: the sides dock, the top fills.
  function snapAt(x, y, area, sides) {
    if (y <= EDGE) return 'full';
    if (x <= EDGE && sides.includes('left')) return 'left';
    if (x >= area.w - EDGE && sides.includes('right')) return 'right';
    return null;
  }

  // The width of a docked window, or null when it does not fit beside the page.
  function dockWidth(ratio, total, minW) {
    if (total < MIN_PAGE + minW) return null;
    const want = Math.round(total * (finite(ratio) && ratio > 0 && ratio < 1 ? ratio : 0.5));
    return Math.min(total - MIN_PAGE, Math.max(minW, want));
  }

  /* ---- State --------------------------------------------------------------- */

  const wins = new Map();       // name -> the <ui-window> on the page
  const switchers = new Set();
  let saved = { wins: {}, prefs: {} };
  let key = 'ui-windows';       // where places are kept; null keeps nothing
  let seq = 0;                  // the order windows were first opened in, and used in
  let areaNode = null;
  let docks = {};               // side -> px taken there
  let frame = 0;

  function readSaved() {
    const fresh = { wins: {}, prefs: {} };
    if (!key) return fresh;
    try {
      const d = JSON.parse(global.localStorage.getItem(key + ':v1'));
      if (!d || typeof d !== 'object') return fresh;
      Object.keys(d.wins || {}).slice(0, KEEP).forEach((name) => {
        const w = d.wins[name];
        if (w && (w.state === 'open' || w.state === 'min')) {
          fresh.wins[name] = { state: w.state, order: finite(w.order) ? w.order : 0, done: w.done === true };
          seq = Math.max(seq, fresh.wins[name].order);
        }
      });
      Object.keys(d.prefs || {}).slice(0, KEEP).forEach((name) => {
        const p = d.prefs[name] || {}, out = {};
        if (LAYOUTS.includes(p.layout)) out.layout = p.layout;
        if (cleanRect(p.rect)) out.rect = cleanRect(p.rect);
        if (finite(p.ratio) && p.ratio > 0 && p.ratio < 1) out.ratio = p.ratio;
        fresh.prefs[name] = out;
      });
    } catch (e) { /* no storage, or not ours: start fresh */ }
    return fresh;
  }

  function save() {
    // A window that is not on the page now keeps what was saved about it.
    wins.forEach((el, name) => {
      const s = el.ui;
      if (s.state === 'closed') delete saved.wins[name];
      else saved.wins[name] = { state: s.state, order: s.order, done: s.done };
    });
    if (!key) return;
    try { global.localStorage.setItem(key + ':v1', JSON.stringify(saved)); } catch (e) { /* full or blocked */ }
  }

  const prefs = (name) => saved.prefs[name] || {};
  const setPrefs = (name, patch) => { saved.prefs[name] = Object.assign({}, saved.prefs[name], patch); };

  function area() {
    if (areaNode && areaNode.isConnected) {
      const r = areaNode.getBoundingClientRect();
      if (r.width && r.height) {
        const top = Math.max(0, r.top), left = Math.max(0, r.left);
        return { x: left, y: top, w: Math.min(root.clientWidth, r.right) - left, h: Math.min(global.innerHeight, r.bottom) - top };
      }
    }
    return { x: 0, y: 0, w: root.clientWidth || global.innerWidth, h: global.innerHeight };
  }

  // The part of the area a floating window may use: beside docked ones and clear of the pills.
  function floatArea() {
    const a = area();
    switchers.forEach((sw) => {
      const r = sw.taken();
      if (!r) return;
      if (sw.getAttribute('place') === 'top') { const cut = Math.max(0, r.bottom + 8 - a.y); a.y += cut; a.h -= cut; } else a.h = Math.min(a.h, Math.max(0, r.top - 8 - a.y));
    });
    return a;
  }

  /* ---- Placing everything -------------------------------------------------- */

  const shownFirst = () => [...wins.values()].filter((el) => el.ui.state === 'open').sort((a, b) => b.ui.used - a.ui.used);

  function limit() {
    if (isPhone()) return 1;
    let n = 3;
    switchers.forEach((sw) => { const v = parseInt(sw.getAttribute('max-open'), 10); if (v > 0) n = v; });
    return n;
  }

  function arrange() {
    frame = 0;
    const phone = isPhone();
    // 1. Too many open: the ones used longest ago become pills.
    shownFirst().slice(limit()).forEach((el) => { el.ui.state = 'min'; emit(el, 'ui-minimise'); });
    const shown = shownFirst();
    // 2. How each one is drawn. One window to a side; a dock that does not fit fills the page
    //    when somebody chose it, and floats when it was only the default.
    docks = {};
    const total = area().w;
    shown.forEach((el) => {
      const p = prefs(el.name);
      let layout = phone ? 'sheet' : (p.layout || el.firstLayout());
      el.ui.dockW = 0;
      if (SIDES.includes(layout)) {
        const other = docks[layout === 'left' ? 'right' : 'left'] || 0;
        const w = !docks[layout] && el.sides().includes(layout) ? dockWidth(p.ratio, total - other, el.sizes().minW) : null;
        if (w) { docks[layout] = w; el.ui.dockW = w; } else layout = p.layout && !docks[layout] ? 'full' : 'float';
      }
      el.ui.next = layout;
    });
    ['left', 'right'].forEach((side) => root.style.setProperty('--ui-dock-' + side, (docks[side] || 0) + 'px'));
    const sheet = shown.some((el) => el.ui.next === 'sheet');
    root.toggleAttribute('data-ui-window-sheet', sheet);
    // 3. The pills first: floating windows stop above them.
    switchers.forEach((sw) => sw.draw(area(), docks, sheet));
    // 4. The windows, and what each one is told.
    wins.forEach((el) => el.draw(shown.indexOf(el) < 0 ? null : el.ui.next, shown.length - shown.indexOf(el)));
    // 5. Pages that load on demand: the most recent ones stay loaded.
    sleepOld(phone);
  }
  const arrangeSoon = () => { if (!frame) frame = global.requestAnimationFrame(arrange); };

  function sleepOld(phone) {
    let keep = phone ? 3 : 5;
    switchers.forEach((sw) => { const v = parseInt(sw.getAttribute('max-live'), 10); if (v > 0) keep = v; });
    const busy = (el) => (el.ui.state === 'open' ? 2 : el.hasAttribute('busy') || el.hasAttribute('unsaved') ? 1 : 0);
    [...wins.values()].filter((el) => el.ui.loaded)
      .sort((a, b) => busy(b) - busy(a) || b.ui.used - a.ui.used)
      .slice(keep).forEach((el) => { if (el.ui.state !== 'open' && emit(el, 'ui-sleep', null, true)) { el.unload(true); switchers.forEach((sw) => sw.paint()); } });
  }

  const emit = (el, type, detail, cancelable) => el.dispatchEvent(new global.CustomEvent(type, { bubbles: true, cancelable: !!cancelable, detail: Object.assign({ name: el.name }, detail) }));

  /* ---- What an app and the buttons call ------------------------------------ */

  function open(name) {
    const el = wins.get(name);
    if (!el) return false;
    const s = el.ui;
    const was = s.state;
    if (was !== 'open') {
      const at = doc.activeElement;
      if (at && at !== doc.body && !at.closest('ui-window, ui-switcher')) s.from = at;
      if (was === 'closed') s.order = ++seq;
      s.state = 'open';
      s.done = false;
    }
    s.used = ++seq;
    arrange();
    save();
    if (was !== 'open') emit(el, 'ui-open');
    el.focusBar();
    return true;
  }

  function minimise(name, how) {
    const el = wins.get(name);
    if (!el || el.ui.state !== 'open') return false;
    const had = el.hasFocus();
    el.ui.state = 'min';
    arrange();
    save();
    emit(el, 'ui-minimise', { pointer: !!(how && how.pointer), by: (how && how.by) || 'app' });
    if (had) leave(el, how && how.pointer);
    return true;
  }

  // Where the focus goes from a window that went: a mouse or finger goes back to the page (what
  // was in use before), the keyboard to the pill, so the way back is under the next key press.
  function leave(el, pointer) {
    const from = el.ui.from && el.ui.from.isConnected ? el.ui.from : null;
    if (pointer && from) { from.focus({ preventScroll: true }); return; }
    for (const sw of switchers) if (sw.focusPill(el.name)) return;
    const next = shownFirst()[0];
    if (from) from.focus({ preventScroll: true });
    else if (next) next.focusBar();
  }

  function close(name, how) {
    const el = wins.get(name);
    if (!el || el.ui.state === 'closed') return Promise.resolve(false);
    const busy = el.hasAttribute('busy'), unsaved = el.hasAttribute('unsaved');
    if ((busy || unsaved) && !(how && how.force)) {
      const label = el.label();
      return UI.confirm({
        title: UI.t('winClose', el, { name: label }), message: UI.t(busy ? 'winBusy' : 'winUnsaved', el, { name: label }),
        confirmLabel: UI.t('winCloseAnyway', el), cancelLabel: UI.t('winKeepOpen', el), danger: true
      }).then((yes) => (yes && wins.get(name) === el ? close(name, { force: true }) : false));
    }
    const had = el.hasFocus() || [...switchers].some((sw) => sw.hasFocus());
    el.ui.state = 'closed';
    el.ui.done = false;
    el.unload(false);
    arrange();
    save();
    emit(el, 'ui-close');
    if (had) leave(el, false);
    return Promise.resolve(true);
  }

  function layout(name, value) {
    const el = wins.get(name);
    if (!el) return null;
    if (value === undefined) return el.getAttribute('data-ui-layout');
    if (!LAYOUTS.includes(value) || (SIDES.includes(value) && !el.sides().includes(value))) return null;
    setPrefs(name, { layout: value });
    if (el.ui.state === 'open') el.ui.used = ++seq;
    arrange();
    save();
    const now = el.getAttribute('data-ui-layout');
    if (SIDES.includes(value) && now === 'full') UI.toast(UI.t('winNarrow', el));
    return now;
  }

  function attention(name, on) {
    const el = wins.get(name);
    if (!el) return false;
    const next = on !== false && el.ui.state === 'min';
    if (next && !el.ui.done) UI.announce(UI.t('winFinished', el, { name: el.label() }));
    el.ui.done = next;
    switchers.forEach((sw) => sw.paint());
    save();
    return true;
  }

  // Everything off the screen at once, asking nothing and keeping the saved places: a lock, or
  // somebody else signing in.
  function closeAll() {
    wins.forEach((el) => { el.ui.state = 'closed'; el.ui.done = false; el.unload(false); });
    saved = { wins: {}, prefs: {} };
    key = null;
    arrange();
  }

  // Where places are kept. One name per person; null keeps them for this page only.
  function store(name) {
    key = name ? String(name) : null;
    saved = readSaved();
    wins.forEach((el) => el.restore());
    arrange();
  }

  function setArea(node) {
    if (areaNode && watcher) watcher.unobserve(areaNode);
    areaNode = node || null;
    if (areaNode && watcher) watcher.observe(areaNode);
    arrange();
  }
  const watcher = typeof global.ResizeObserver === 'function' ? new global.ResizeObserver(arrangeSoon) : null;

  /* ---- Building ------------------------------------------------------------ */

  const SHAPES = {
    float: ['M3 5h12v10H3z', 'M9 15v4h12V9h-6'], left: ['M3 4h18v16H3z', 'M11 4v16'], right: ['M3 4h18v16H3z', 'M13 4v16'],
    full: ['M3 4h18v16H3z', 'M3 8h18'], min: ['M6 9l6 6 6-6'], close: ['M18 6 6 18', 'M6 6l12 12']
  };
  const SVG = 'http://www.w3.org/2000/svg';
  // Drawn here, not taken from the sprite: a sprite put into the page can't be reached from a shadow tree.
  function shape(name) {
    const svg = doc.createElementNS(SVG, 'svg');
    const set = { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', part: 'icon' };
    Object.keys(set).forEach((k) => svg.setAttribute(k, set[k]));
    SHAPES[name].forEach((d) => { const p = doc.createElementNS(SVG, 'path'); p.setAttribute('d', d); svg.append(p); });
    return svg;
  }
  function appIcon(el) {
    // The app's own drawing, a new one each time: it shows on the bar and on the pill.
    if (typeof el.glyph === 'function') {
      const own = el.glyph(), wrap = own && make('span', 'icon');
      if (wrap) wrap.append(own);
      return wrap || null;
    }
    const name = el.getAttribute('icon');
    if (!name) return null;
    const svg = UI.icon(name);
    ['width', 'height'].forEach((k) => svg.setAttribute(k, 18));
    svg.setAttribute('part', 'icon');
    return svg;
  }
  function make(tag, part, attrs) {
    const node = doc.createElement(tag);
    if (part) node.setAttribute('part', part);
    if (tag === 'button') node.type = 'button';
    Object.keys(attrs || {}).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }
  // Parts are all a page's CSS can see of a shadow tree, so a state is a part name too.
  function mark(node, name, on) {
    const list = node.getAttribute('part').split(' ').filter((x) => x !== name);
    if (on) list.push(name);
    node.setAttribute('part', list.join(' '));
  }
  const label = (node, text) => { node.setAttribute('aria-label', text); node.title = text; };
  function box(node, x, y, w, h) {
    const st = node.style;
    st.left = Math.round(x) + 'px'; st.top = Math.round(y) + 'px';
    st.width = Math.round(w) + 'px'; st.height = Math.round(h) + 'px';
  }

  /* ---- <ui-window> --------------------------------------------------------- */

  class UIWindow extends global.HTMLElement {
    static get observedAttributes() {
      return ['heading', 'icon', 'badge', 'status', 'open', 'dock', 'width', 'height', 'min-width', 'min-height'];
    }

    constructor() {
      super();
      this.ui = { state: 'closed', order: 0, used: 0, done: false, loaded: false, asleep: false, from: null, told: '' };
      const sh = this.attachShadow({ mode: 'open' });
      const f = this.box = make('section', 'frame', { role: 'dialog' });
      const bar = this.bar = make('header', 'bar');
      this.grip = make('span', 'grip', { 'aria-hidden': 'true' });
      this.handle = make('button', 'handle', { 'aria-describedby': 'how' });
      this.iconBox = make('span', 'app-icon', { 'aria-hidden': 'true' });
      this.titleBox = make('span', 'title');
      this.statusBox = make('span', 'status');
      this.handle.append(this.iconBox, this.titleBox, this.statusBox);
      this.how = make('span', '', { id: 'how', hidden: '' });
      const own = make('slot', '', { name: 'bar' });
      this.layoutBtn = make('button', 'button layout', { 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
      this.minBtn = make('button', 'button minimise');
      this.closeBtn = make('button', 'button close');
      this.minBtn.append(shape('min'));
      this.closeBtn.append(shape('close'));
      bar.append(this.grip, this.handle, this.how, own, this.layoutBtn, this.minBtn, this.closeBtn);
      const body = make('div', 'body');
      body.append(make('slot'));
      this.divider = make('div', 'divider', { role: 'separator', 'aria-orientation': 'vertical', tabindex: '0' });
      f.append(bar, body, this.divider);
      ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'].forEach((dir) => {
        const edge = make('div', 'edge edge-' + dir, { 'aria-hidden': 'true' });
        f.append(edge);
        this.wireEdge(edge, dir);
      });
      this.ghost = make('div', 'ghost', { 'aria-hidden': 'true' });
      this.ghost.hidden = true;
      sh.append(f, this.ghost);
      this.wire();
    }

    connectedCallback() {
      // Vue sets attributes after it made the element and before it puts it in the page; a parser
      // or a script may do it later. A name is what makes it a window.
      if (this.name && wins.get(this.name) === this) { arrangeSoon(); return; }   // only moved
      const name = this.getAttribute('name');
      if (!name) { global.console.error('ui-window: give it a name', this); return; }
      if (wins.has(name) && wins.get(name).isConnected) { global.console.error('ui-window: two windows are named "' + name + '"', this); return; }
      this.name = name;
      wins.set(name, this);
      this.restore();
      this.paint();
      arrangeSoon();
    }

    disconnectedCallback() {
      // A framework may take an element out and put it back in the same breath.
      Promise.resolve().then(() => {
        if (this.isConnected || wins.get(this.name) !== this) return;
        wins.delete(this.name);
        if (this.release) { this.release(); this.release = null; }
        arrangeSoon();
      });
    }

    attributeChangedCallback(attr, before, now) {
      if (!this.name || before === now) return;
      if (attr === 'open') { if (now !== null) open(this.name); else close(this.name); return; }
      this.paint();
      arrangeSoon();
    }

    // What was saved wins over the page's own first state.
    restore() {
      const s = this.ui, was = saved.wins[this.name];
      // A phone shows one window over everything, so a page never starts underneath one.
      s.state = was ? (was.state === 'open' && isPhone() ? 'min' : was.state) : this.hasAttribute('open') ? 'open' : 'closed';
      s.order = was ? was.order : s.state === 'closed' ? 0 : ++seq;
      s.done = !!(was && was.done && was.state === 'min');
      s.used = s.state === 'closed' ? 0 : s.order;
      if (s.state === 'closed') this.unload(false);
    }

    label() { return this.getAttribute('heading') || this.name || ''; }
    sides() { const d = this.getAttribute('dock'); return d === null ? SIDES : d.split(/\s+/).filter((x) => SIDES.includes(x)); }
    firstLayout() { const l = this.getAttribute('layout'); return LAYOUTS.includes(l) ? l : 'float'; }
    sizes() {
      const n = (attr, or, least) => { const v = parseInt(this.getAttribute(attr), 10); return Math.max(least, v > 0 ? v : or); };
      return { w: n('width', 1040, 240), h: n('height', 760, 200), minW: n('min-width', 360, 240), minH: n('min-height', 240, 160) };
    }
    hasFocus() { const at = doc.activeElement; return at === this || (at !== null && this.contains(at)); }
    focusBar() { if (this.ui.shown) this.handle.focus({ preventScroll: true }); }

    paint() {
      const name = this.label();
      this.box.setAttribute('aria-label', name);
      this.titleBox.textContent = name;
      this.statusBox.textContent = this.getAttribute('status') || '';
      const icon = appIcon(this);
      this.iconBox.replaceChildren(...(icon ? [icon] : []));
      this.how.textContent = isPhone() ? '' : UI.t('winMove', this, { name });
      label(this.minBtn, UI.t('winMinimise', this));
      label(this.closeBtn, UI.t('winClose', this, { name }));
      label(this.layoutBtn, UI.t('winLayout', this));
      this.divider.setAttribute('aria-label', UI.t('winDivider', this));
      switchers.forEach((sw) => sw.paint());
    }

    // Draws the window as `as` ('float' | 'left' | 'right' | 'full' | 'sheet'), or takes it off the page.
    draw(as, order) {
      const s = this.ui, f = this.box;
      s.shown = !!as;
      if (as) {
        if (!s.loaded && this.hasAttribute('lazy')) { s.loaded = true; s.asleep = false; emit(this, 'ui-load'); }
        this.setAttribute('data-ui-layout', as);
        f.style.setProperty('--ui-window-order', order);
        if (as === 'sheet') ['left', 'top', 'width', 'height'].forEach((k) => f.style.removeProperty(k));
        else if (as === 'float') {
          const a = floatArea(), r = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
          box(f, a.x + r.x, a.y + r.y, r.w, r.h);
        } else if (as === 'full') {
          const a = floatArea();
          box(f, a.x, a.y, a.w, a.h);
        } else {
          const a = area();
          box(f, as === 'left' ? a.x : a.x + a.w - s.dockW, a.y, s.dockW, a.h);
          const max = a.w - MIN_PAGE;
          [['aria-valuemin', Math.min(max, this.sizes().minW)], ['aria-valuemax', max], ['aria-valuenow', s.dockW]].forEach(([k, v]) => this.divider.setAttribute(k, v));
        }
        this.layoutBtn.replaceChildren(shape(as === 'sheet' ? 'full' : as));
      } else this.closeMenu(false);
      if (this.getAttribute('data-ui-state') !== s.state) this.setAttribute('data-ui-state', s.state);
      const told = as || '';
      if (told !== s.told) { s.told = told; if (as) emit(this, 'ui-layout', { layout: as }); }
      // The phone's Back minimises a window that fills the screen.
      if (as === 'sheet' && !this.release) {
        this.release = UI.back(() => { this.release = null; minimise(this.name, { pointer: true, by: 'back' }); });
      } else if (as !== 'sheet' && this.release) { this.release(); this.release = null; }
    }

    // Content that is loaded on demand (`lazy`, an <iframe> for one) goes; the pill stays.
    unload(asleep) {
      const s = this.ui;
      if (!s.loaded) { s.asleep = asleep && s.asleep; return; }
      s.loaded = false;
      s.asleep = asleep;
      emit(this, 'ui-unload');
    }

    wire() {
      const name = () => this.name;
      const front = () => { if (this.ui.state === 'open' && shownFirst()[0] !== this) { this.ui.used = ++seq; arrangeSoon(); } };
      this.addEventListener('pointerdown', front, true);
      this.addEventListener('focusin', front);
      this.minBtn.addEventListener('click', (e) => minimise(name(), { pointer: e.detail > 0, by: 'button' }));
      this.closeBtn.addEventListener('click', () => close(name()));
      this.layoutBtn.addEventListener('click', () => (this.menu ? this.closeMenu(true) : this.openMenu()));
      this.handle.addEventListener('dblclick', () => this.toggleFull());
      this.handle.addEventListener('keydown', (e) => this.onHandleKey(e));
      this.addEventListener('keydown', (e) => {
        // Escape belongs to a menu, dialog or picture above the window first.
        if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
        if (this.menu) { e.preventDefault(); this.closeMenu(true); return; }
        if (UI.layers.isOpen(this)) return;
        e.preventDefault();
        minimise(name(), { by: 'escape' });
      });
      let from = null, zone = null, rect = null;
      const abort = () => { mark(this.box, 'moving', false); this.ghost.hidden = true; };
      UI.drag(this.handle, {
        filter: () => !isPhone(),
        start: (d) => {
          const a = floatArea(), at = this.box.getBoundingClientRect();
          let grabX = d.x - d.dx - at.left, grabY = d.y - d.dy - at.top;
          if (this.ui.next !== 'float') {
            // Pulled off a side: its own size again, under the pointer.
            const size = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
            grabX = Math.min(size.w - 40, Math.max(40, size.w / 2));
            grabY = 16;
            setPrefs(this.name, { layout: 'float', rect: { x: d.x - a.x - grabX, y: d.y - a.y - grabY, w: size.w, h: size.h } });
            arrange();
          }
          from = { grabX, grabY };
          mark(this.box, 'moving', true);
        },
        move: (d) => {
          const a = floatArea();
          const now = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
          rect = clampRect({ x: d.x - a.x - from.grabX, y: d.y - a.y - from.grabY, w: now.w, h: now.h }, this.sizes(), a, isRtl());
          box(this.box, a.x + rect.x, a.y + rect.y, rect.w, rect.h);
          zone = snapAt(d.x - a.x, d.y - a.y, a, this.sides());
          this.showGhost(zone);
        },
        end: (d) => {
          abort();
          if (rect) setPrefs(this.name, { rect, layout: 'float' });
          if (zone && !d.cancelled) layout(this.name, zone); else { arrange(); save(); }
          rect = zone = null;
        }
      });
      // On a phone the bar is pulled down to put the window away.
      UI.drag(this.bar, {
        filter: (e) => isPhone() && !e.composedPath().some((n) => n !== this.handle && n.tagName === 'BUTTON'),
        start: (d) => (d.dy > Math.abs(d.dx) ? undefined : false),
        move: (d) => { if (!UI.reducedMotion()) this.box.style.transform = 'translateY(' + Math.max(0, d.dy) + 'px)'; },
        end: (d) => {
          this.box.style.transform = '';
          if (!d.cancelled && (d.dy > SHEET_PULL || (d.dy > 24 && d.vy > 0.6))) minimise(this.name, { pointer: true, by: 'pull' });
        }
      });
      let startW = 0;
      const setWidth = (w) => {
        const total = area().w - (docks[this.ui.next === 'left' ? 'right' : 'left'] || 0);
        setPrefs(this.name, { ratio: Math.min(0.99, Math.max(0.01, w / total)) });
        arrange();
      };
      UI.drag(this.divider, {
        slop: 1,
        start: () => { startW = this.ui.dockW; mark(this.box, 'moving', true); },
        move: (d) => setWidth(startW + (this.ui.next === 'left' ? d.dx : -d.dx)),
        end: () => { abort(); save(); }
      });
      this.divider.addEventListener('keydown', (e) => {
        const grow = this.ui.next === 'left' ? 'ArrowRight' : 'ArrowLeft', shrink = grow === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
        const step = e.shiftKey ? STEP_BIG : STEP;
        const w = { [grow]: this.ui.dockW + step, [shrink]: this.ui.dockW - step, Home: 0, End: 1e5 }[e.key];
        if (w === undefined) return;
        e.preventDefault();
        setWidth(w);
        save();
      });
    }

    wireEdge(edge, dir) {
      let start = null, rect = null;
      UI.drag(edge, {
        slop: 1,
        filter: () => this.ui.next === 'float' && !isPhone(),
        start: () => { start = clampRect(prefs(this.name).rect, this.sizes(), floatArea(), isRtl()); mark(this.box, 'moving', true); },
        move: (d) => {
          const a = floatArea();
          rect = resizeRect(start, dir, d.dx, d.dy, this.sizes(), a);
          box(this.box, a.x + rect.x, a.y + rect.y, rect.w, rect.h);
        },
        end: () => {
          mark(this.box, 'moving', false);
          if (rect) setPrefs(this.name, { rect });
          rect = null;
          arrange();
          save();
        }
      });
    }

    toggleFull() { if (!isPhone()) layout(this.name, this.ui.next === 'full' ? 'float' : 'full'); }

    onHandleKey(e) {
      if (isPhone() || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.toggleFull(); return; }
      const step = e.shiftKey ? STEP_BIG : STEP;
      const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!by || this.ui.next !== 'float') return;
      e.preventDefault();
      const a = floatArea(), r = clampRect(prefs(this.name).rect, this.sizes(), a, isRtl());
      const next = e.altKey ? { x: r.x, y: r.y, w: r.w + by[0], h: r.h + by[1] } : { x: r.x + by[0], y: r.y + by[1], w: r.w, h: r.h };
      setPrefs(this.name, { rect: clampRect(next, this.sizes(), a, isRtl()) });
      arrange();
      save();
    }

    showGhost(zone) {
      const g = this.ghost;
      g.hidden = !zone;
      if (!zone) return;
      const a = area();
      const w = zone === 'full' ? null : dockWidth(prefs(this.name).ratio, a.w - (docks[zone === 'left' ? 'right' : 'left'] || 0), this.sizes().minW);
      if (w) box(g, zone === 'left' ? a.x : a.x + a.w - w, a.y, w, a.h); else box(g, a.x, a.y, a.w, a.h);
    }

    openMenu() {
      const menu = this.menu = make('div', 'menu', { role: 'menu', 'aria-label': UI.t('winLayout', this) });
      const words = { float: 'winFloat', left: 'winDockLeft', right: 'winDockRight', full: 'winFull' };
      LAYOUTS.filter((l) => !SIDES.includes(l) || this.sides().includes(l)).forEach((l) => {
        const item = make('button', l === this.ui.next ? 'menu-item menu-item-on' : 'menu-item', { role: 'menuitemradio', tabindex: '-1', 'aria-checked': String(l === this.ui.next) });
        item.append(shape(l), doc.createTextNode(UI.t(words[l], this)));
        item.addEventListener('click', () => { this.closeMenu(true); layout(this.name, l); });
        menu.append(item);
      });
      const items = [...menu.children];
      menu.addEventListener('keydown', (e) => {
        const i = items.indexOf(this.shadowRoot.activeElement), n = items.length;
        const to = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); items[to].focus(); }
        if (e.key === 'Tab') this.closeMenu(false);
      });
      this.bar.append(menu);
      this.layoutBtn.setAttribute('aria-expanded', 'true');
      (items.find((n) => n.getAttribute('aria-checked') === 'true') || items[0]).focus();
      this.outside = (e) => { const path = e.composedPath(); if (!path.includes(menu) && !path.includes(this.layoutBtn)) this.closeMenu(false); };
      doc.addEventListener('pointerdown', this.outside, true);
    }

    closeMenu(refocus) {
      if (!this.menu) return;
      this.menu.remove();
      this.menu = null;
      doc.removeEventListener('pointerdown', this.outside, true);
      this.layoutBtn.setAttribute('aria-expanded', 'false');
      if (refocus) this.layoutBtn.focus({ preventScroll: true });
    }
  }

  /* ---- <ui-switcher>: the pills ------------------------------------------- */

  class UISwitcher extends global.HTMLElement {
    constructor() {
      super();
      const sh = this.attachShadow({ mode: 'open' });
      this.bar = make('div', 'bar', { role: 'toolbar' });
      this.row = make('div', 'row');
      this.bar.append(this.row);
      sh.append(this.bar);
      this.stop = '';
      this.row.addEventListener('scroll', () => this.fade(), { passive: true });
      this.bar.addEventListener('keydown', (e) => this.onKey(e));
    }

    connectedCallback() { switchers.add(this); this.paint(); arrangeSoon(); }
    disconnectedCallback() { Promise.resolve().then(() => { if (!this.isConnected) { switchers.delete(this); arrangeSoon(); } }); }

    list() {
      const all = this.getAttribute('show') === 'all';
      return [...wins.values()].filter((el) => el.ui.state === 'min' || (all && el.ui.state === 'open')).sort((a, b) => a.ui.order - b.ui.order);
    }
    fixed() { return this.getAttribute('place') !== 'inline'; }
    taken() { if (!this.fixed() || !this.hasAttribute('data-ui-filled')) return null; const r = this.bar.getBoundingClientRect(); return r.height ? r : null; }
    items() { return [...this.row.querySelectorAll('button')]; }
    hasFocus() { return doc.activeElement === this; }
    focusPill(name) {
      const b = this.items().find((n) => n.dataset.name === name && n.dataset.kind === 'main');
      if (b) this.focusItem(b);
      return !!b;
    }
    focusItem(b) {
      this.items().forEach((n) => { n.tabIndex = n === b ? 0 : -1; });
      this.stop = b.dataset.name + ' ' + b.dataset.kind;
      b.focus();
    }

    draw(a, taken, sheet) {
      this.paint();
      // Out of the way while a phone's keyboard is up.
      const view = global.visualViewport;
      this.toggleAttribute('data-ui-keyboard', isPhone() && !!view && global.innerHeight - view.height * view.scale > 150);
      if (!this.fixed()) { ['left', 'width', '--ui-switcher-edge'].forEach((k) => this.bar.style.removeProperty(k)); return; }
      const left = sheet ? 0 : a.x + (taken.left || 0), top = this.getAttribute('place') === 'top';
      const st = this.bar.style;
      st.left = left + 'px';
      st.width = Math.max(0, (sheet ? root.clientWidth || global.innerWidth : a.w - (taken.left || 0) - (taken.right || 0))) + 'px';
      st.setProperty('--ui-switcher-edge', (sheet ? 0 : top ? a.y : global.innerHeight - a.y - a.h) + 'px');
      const r = this.taken();
      root.style.setProperty('--ui-switcher-' + (top ? 'top' : 'bottom'), (r ? Math.round(r.height) : 0) + 'px');
      this.fade();
    }

    paint() {
      const list = this.list();
      this.bar.setAttribute('aria-label', UI.t('winSwitcher', this));
      const at = this.shadowRoot.activeElement, x = this.row.scrollLeft;
      this.toggleAttribute('data-ui-filled', list.length > 0);
      this.row.replaceChildren(...list.map((el) => this.pill(el)));
      const items = this.items();
      const keep = items.find((b) => b.dataset.name + ' ' + b.dataset.kind === this.stop) || items[0];
      items.forEach((b) => { b.tabIndex = b === keep ? 0 : -1; });
      this.row.scrollLeft = x;
      // Drawn again under the focus: the same button has it still.
      if (at && at.dataset.name) { const b = items.find((n) => n.dataset.name === at.dataset.name && n.dataset.kind === at.dataset.kind); if (b) b.focus({ preventScroll: true }); }
      this.fade();
    }

    pill(el) {
      const s = el.ui, name = el.label(), status = el.getAttribute('status') || '', badge = parseInt(el.getAttribute('badge'), 10);
      const state = [s.done && 'done', s.asleep && 'asleep', el.hasAttribute('busy') && 'busy', s.state === 'open' && 'open'].filter(Boolean);
      const wrap = make('span', ['pill'].concat(state.map((x) => 'pill-' + x)).join(' '));
      const main = make('button', 'pill-main');
      const icon = appIcon(el);
      if (icon) main.append(icon);
      const text = make('span', 'pill-name');
      text.textContent = name;
      main.append(text);
      const small = s.asleep ? UI.t('winPaused', this) : status;
      if (small) { const n = make('span', 'pill-status'); n.textContent = small; main.append(n); }
      if (badge > 0) { const n = make('span', 'pill-badge'); n.textContent = Math.min(badge, 999); main.append(n); }
      const full = [name, status, badge > 0 && String(badge)].filter(Boolean).join(', ');
      label(main, s.asleep ? UI.t('winAsleep', this, { name }) : s.done ? UI.t('winFinished', this, { name: full }) : UI.t('winRestore', this, { name: full }));
      main.setAttribute('aria-keyshortcuts', 'Delete');
      if (this.getAttribute('show') === 'all') main.setAttribute('aria-pressed', String(s.state === 'open'));
      main.addEventListener('click', () => {
        if (s.state === 'open' && shownFirst()[0] === el) minimise(el.name); else open(el.name);
      });
      const shut = make('button', 'pill-close');
      label(shut, UI.t('winClose', this, { name }));
      shut.append(shape('close'));
      shut.addEventListener('click', () => close(el.name));
      [[main, 'main'], [shut, 'close']].forEach(([b, kind]) => { b.dataset.name = el.name; b.dataset.kind = kind; });
      wrap.append(main, shut);
      // Pulled up and let go: closed. Sideways is the row scrolling.
      if (!this.hasAttribute('no-pull')) {
        let armed = false;
        UI.drag(main, {
          slop: 8,
          start: (d) => (-d.dy > Math.abs(d.dx) ? undefined : false),
          move: (d) => {
            wrap.style.transform = 'translateY(' + Math.min(0, d.dy) + 'px)';
            const now = d.dy <= -CLOSE_PULL;
            if (now !== armed) { armed = now; text.textContent = armed ? UI.t('winRelease', this) : name; mark(wrap, 'pill-armed', armed); }
          },
          end: (d) => {
            wrap.style.transform = '';
            if (armed && !d.cancelled) close(el.name).then((gone) => { if (!gone) this.paint(); }); else this.paint();
            armed = false;
          }
        });
      }
      return wrap;
    }

    onKey(e) {
      const items = this.items(), i = items.indexOf(this.shadowRoot.activeElement);
      if (i < 0) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const next = items[i].dataset.name;
        const others = this.list().map((el) => el.name).filter((n) => n !== next);
        const place = this.list().findIndex((el) => el.name === next);
        close(next).then((gone) => { if (gone && others.length) this.focusPill(others[Math.min(place, others.length - 1)]); });
        return;
      }
      const ahead = isRtl() ? 'ArrowLeft' : 'ArrowRight', behind = isRtl() ? 'ArrowRight' : 'ArrowLeft';
      const to = { [ahead]: Math.min(items.length - 1, i + 1), [behind]: Math.max(0, i - 1), Home: 0, End: items.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      this.focusItem(items[to]);
    }

    // A soft edge where more pills are hidden.
    fade() {
      const max = this.row.scrollWidth - this.row.clientWidth, at = Math.abs(this.row.scrollLeft);
      mark(this.row, 'more-start', max > 1 && at > 1);
      mark(this.row, 'more-end', max > 1 && at < max - 1);
    }
  }

  /* ---- The page around it -------------------------------------------------- */

  // F6 goes round: the page, then each window, the one in front first.
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'F6' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    const list = [...wins.values()].filter((el) => el.ui.shown).sort((a, b) => a.ui.order - b.ui.order);
    if (!list.length || UI.layers.isOpen()) return;
    e.preventDefault();
    const at = list.findIndex((el) => el.hasFocus());
    const to = at < 0 ? (e.shiftKey ? list.length - 1 : 0) : at + (e.shiftKey ? -1 : 1);
    if (list[to]) { if (at < 0) list[to].ui.from = doc.activeElement; list[to].focusBar(); return; }
    const from = list[at].ui.from;
    if (from && from.isConnected) from.focus();
    else if (doc.activeElement) doc.activeElement.blur();
  });

  // A press inside a frame is not seen here, but the focus going there is.
  global.addEventListener('blur', () => global.setTimeout(() => {
    const at = doc.activeElement, el = at && at.tagName === 'IFRAME' && at.closest('ui-window');
    if (el && el.ui.state === 'open' && shownFirst()[0] !== el) { el.ui.used = ++seq; arrangeSoon(); }
  }, 0));
  global.addEventListener('resize', arrangeSoon);
  if (global.visualViewport) global.visualViewport.addEventListener('resize', arrangeSoon);
  doc.addEventListener('ui-strings', () => { wins.forEach((el) => el.paint()); switchers.forEach((sw) => sw.paint()); });

  saved = readSaved();
  UI.windows = {
    open, minimise, close, layout, attention, closeAll, store, area: setArea,
    // [{ name, state: 'open' | 'min' | 'closed', layout, asleep }]
    list: () => [...wins.values()].map((el) => ({ name: el.name, state: el.ui.state, layout: el.ui.shown ? el.ui.next : null, asleep: el.ui.asleep })),
    // Names that were open or a pill when this person was last here, for an app that makes its
    // windows when they are needed.
    saved: () => Object.keys(saved.wins).sort((a, b) => saved.wins[a].order - saved.wins[b].order),
    refresh() { wins.forEach((el) => el.paint()); arrange(); },
    sums: { firstRect, clampRect, resizeRect, snapAt, dockWidth }
  };
  global.customElements.define('ui-switcher', UISwitcher);
  global.customElements.define('ui-window', UIWindow);
  UI.part('windows', /*@version*/'2.5.0', true);
})(window);
