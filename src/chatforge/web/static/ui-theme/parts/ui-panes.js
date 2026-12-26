/* GENERATED part ui-panes.js: ThemeForge 2.4.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: c003d8b9cf3e37e7 */
/* ui-panes.js: panes with a divider people can drag, and dialogs and panels they can resize
   (optional part of ThemeForge; needs ui-components.js and ui-layers.js).
   Directions: docs/parts/panes.md

     <div data-ui-split="mail" data-size="320" data-min="220"> <nav>…</nav> <main>…</main> </div>
     <dialog class="ui-dialog" data-ui-resizable="settings"> … </dialog>
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.drag) { global.console.error('ui-panes.js needs ui-components.js and ui-layers.js of the same release before it'); return; }
  if (UI.split) return;
  const doc = global.document;
  const { node, t, keep } = UI;
  const STEP = 16, STEP_BIG = 64;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));
  const isRtl = (el) => global.getComputedStyle(el).direction === 'rtl';
  const words = new Set();           // what to say again when the language changes
  doc.addEventListener('ui-strings', () => words.forEach((fn) => fn()));

  // The size a divider may have: `total` px for both panes and the bar, the other pane keeps `rest`.
  // Pulled under half of `min` it folds away, when folding is allowed.
  function splitSize(want, total, o) {
    if (o.fold && want < o.min / 2) return 0;
    return Math.round(clamp(want, o.min, Math.min(o.max || Infinity, total - o.rest)));
  }

  /* ---- Split ---------------------------------------------------------------- */

  const splits = new WeakMap();
  // split(root, { name, side, size, min, max, rest, fold, narrow, onChange }): two panes and a
  // divider. The same settings can stand on the element as data-*. Returns the controller; a second
  // call on one element returns the same one.
  function split(root, options = {}) {
    if (splits.has(root)) return splits.get(root);
    const data = root.dataset, num = (k, d) => { const v = options[k] === undefined ? data[k] : options[k]; return v === undefined || v === '' ? d : +v || 0; };
    const o = {
      name: options.name || data.uiSplit || '', side: options.side || data.side || 'start', size: num('size', 280), min: num('min', 160), max: num('max', 0),
      rest: num('rest', 240), narrow: num('narrow', 640), fold: options.fold === undefined ? data.fold !== undefined : options.fold
    };
    const flat = o.side === 'top' || o.side === 'bottom';
    const ends = o.side === 'end' || o.side === 'bottom';
    const panes = [...root.children].filter((n) => !n.classList.contains('ui-split__bar'));
    if (panes.length !== 2) throw new Error('UIComponents.split: the element needs exactly two children');
    const own = root.querySelector(':scope > .ui-split__bar');
    const bar = own || node('div', { class: 'ui-split__bar' });
    const store = o.name && keep('ui-split:' + o.name);
    const saved = (store && store.get()) || {};
    let size = Number.isFinite(saved.size) ? saved.size : o.size;
    let folded = o.fold && !!saved.folded, release = null, shown = data.show === 'second' ? 1 : 0;

    root.classList.add('ui-split');
    root.setAttribute('data-ui-side', o.side);
    bar.tabIndex = 0;
    bar.setAttribute('role', 'separator');
    bar.setAttribute('aria-orientation', flat ? 'horizontal' : 'vertical');
    const sized = panes[ends ? 1 : 0];
    if (!sized.id) sized.id = 'ui-pane-' + Math.random().toString(36).slice(2, 8);
    bar.setAttribute('aria-controls', sized.id);
    if (!own) panes[0].after(bar);
    const say = () => { if (!bar.dataset.label) bar.setAttribute('aria-label', t('splitBar', root)); else bar.setAttribute('aria-label', bar.dataset.label); };
    say(); words.add(say);

    const total = () => (flat ? root.clientHeight : root.clientWidth);
    const isNarrow = () => !flat && o.narrow > 0 && total() > 0 && total() < o.narrow;
    function draw() {
      const narrow = isNarrow(), all = total();
      const now = folded ? 0 : splitSize(size, all || 1e6, Object.assign({}, o, { fold: false }));
      root.style.setProperty('--ui-split-size', now + 'px');
      root.toggleAttribute('data-ui-folded', folded && !narrow);
      root.toggleAttribute('data-ui-narrow', narrow);
      // On a narrow screen one pane shows at a time: the list, then what was opened from it.
      panes.forEach((p, i) => p.toggleAttribute('data-ui-off', narrow ? i !== shown : folded && p === sized));
      bar.setAttribute('aria-valuenow', String(now));
      bar.setAttribute('aria-valuemin', String(o.fold ? 0 : o.min));
      bar.setAttribute('aria-valuemax', String(Math.max(o.min, Math.min(o.max || Infinity, all - o.rest)) || o.min));
      if (!narrow && release) { release(); release = null; }
      if (narrow && shown === 1 && !release) release = UI.back(() => { release = null; show(0); });
      return now;
    }
    const tell = (done) => {
      const info = { size: folded ? 0 : size, folded, done };
      if (done && store) store.set({ size, folded });
      if (options.onChange) options.onChange(info);
      root.dispatchEvent(new CustomEvent('ui-split', { bubbles: true, detail: info }));
    };
    function set(px, done) {
      const next = splitSize(px, total() || 1e6, o);
      folded = o.fold && next === 0;
      if (!folded) size = next;
      draw(); tell(done !== false);
    }
    const reset = () => { folded = false; size = o.size; draw(); if (store) store.clear(); tell(true); };
    function show(which) {
      const n = which === 'second' || which === 1 ? 1 : 0;
      if (n === shown) return;
      shown = n;
      if (n === 0 && release) { release(); release = null; }
      draw();
      if (isNarrow()) {
        const to = panes[n].querySelector('[autofocus], h1, h2, [tabindex="-1"]') || panes[n];
        if (!to.hasAttribute('tabindex')) to.tabIndex = -1;
        to.focus({ preventScroll: true });
      }
    }

    // Right to left, the first pane is on the right.
    const dir = () => (ends ? -1 : 1) * (!flat && isRtl(root) ? -1 : 1);
    let from = 0;
    const stop = UI.drag(bar, {
      slop: 2,
      start: () => { from = folded ? 0 : draw(); bar.setAttribute('data-ui-active', ''); },
      move: (d) => set(from + (flat ? d.dy : d.dx) * dir(), false),
      end: (d) => { bar.removeAttribute('data-ui-active'); if (d.cancelled) set(from); else tell(true); }
    });
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const grow = flat ? (ends ? 'ArrowUp' : 'ArrowDown') : (dir() > 0 ? 'ArrowRight' : 'ArrowLeft');
      const shrink = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight' }[grow];
      const by = e.shiftKey ? STEP_BIG : STEP, now = folded ? 0 : draw();
      if (e.key === grow) set(folded ? o.min : now + by);
      else if (e.key === shrink) set(o.fold && now <= o.min ? 0 : Math.max(o.min, now - by));
      else if (e.key === 'Home') set(o.fold ? 0 : o.min);
      else if (e.key === 'End') set(1e6);
      else if (e.key === 'Enter' && o.fold) { folded = !folded; draw(); tell(true); }
      else if (e.key === 'Delete' || e.key === 'Backspace') reset();
      else return;
      e.preventDefault();
    };
    bar.addEventListener('keydown', onKey);
    bar.addEventListener('dblclick', reset);
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => draw());
    if (sizes) sizes.observe(root);
    draw();
    const me = {
      get size() { return folded ? 0 : size; }, get folded() { return folded; }, get narrow() { return isNarrow(); },
      set: (px) => set(px), fold(on) { if (o.fold) { folded = on === undefined ? !folded : !!on; draw(); tell(true); } }, reset, show, update: draw,
      destroy() {
        stop(); words.delete(say); splits.delete(root);
        if (sizes) sizes.disconnect();
        if (release) release();
        bar.removeEventListener('keydown', onKey); bar.removeEventListener('dblclick', reset);
        if (!own) bar.remove();
        root.classList.remove('ui-split');
        ['data-ui-side', 'data-ui-folded', 'data-ui-narrow'].forEach((a) => root.removeAttribute(a));
        panes.forEach((p) => p.removeAttribute('data-ui-off'));
      }
    };
    splits.set(root, me);
    return me;
  }

  /* ---- Resizable ------------------------------------------------------------- */

  const resizables = new WeakMap();
  const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

  // The new size after a pull of (dx, dy) on an edge. A centred box grows on both sides, so the
  // edge stays under the pointer only when it takes twice the way.
  function pull(from, edge, dx, dy, o) {
    const k = o.centred ? 2 : 1;
    const w = from.w + (edge.includes('e') ? dx : edge.includes('w') ? -dx : 0) * k;
    const h = from.h + (edge.includes('s') ? dy : edge.includes('n') ? -dy : 0) * k;
    return { w: Math.round(clamp(w, o.minWidth, o.maxW)), h: Math.round(clamp(h, o.minHeight, o.maxH)) };
  }

  // resizable(element, { name, minWidth, minHeight, edges, centred, onChange }): eight edges to
  // pull, a grip for the keyboard, double-click for the first size again. A phone keeps the
  // layout the stylesheet gives it.
  function resizable(el, options = {}) {
    if (resizables.has(el)) return resizables.get(el);
    const data = el.dataset;
    const name = options.name || data.uiResizable || '';
    const dialog = el.tagName === 'DIALOG';
    const o = { minWidth: +(options.minWidth || data.minWidth) || 320, minHeight: +(options.minHeight || data.minHeight) || 220 };
    o.centred = options.centred === undefined ? (data.centred === undefined ? dialog : data.centred !== 'false') : options.centred;
    const edges = (options.edges || (data.edges ? data.edges.split(/[\s,]+/) : o.centred ? EDGES : ['e', 's', 'se'])).filter((x) => EDGES.includes(x));
    const store = name && keep('ui-size:' + name);
    const saved = (store && store.get()) || {};
    let size = Number.isFinite(saved.w) && Number.isFinite(saved.h) ? { w: saved.w, h: saved.h } : null, full = !!saved.full;
    const limits = () => Object.assign({}, o, { maxW: doc.documentElement.clientWidth - 16, maxH: global.innerHeight - 16 });
    const now = () => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; };

    el.setAttribute('data-ui-resizes', '');
    if (!dialog && !el.hasAttribute('popover') && global.getComputedStyle(el).position === 'static') el.setAttribute('data-ui-resizes', 'in-flow');
    const draw = () => {
      el.toggleAttribute('data-ui-sized', !!size || full);
      el.toggleAttribute('data-ui-full', full);
      if (size) { el.style.setProperty('--ui-w', size.w + 'px'); el.style.setProperty('--ui-h', size.h + 'px'); }
      else { el.style.removeProperty('--ui-w'); el.style.removeProperty('--ui-h'); }
    };
    const save = () => {
      if (store) { if (size || full) store.set(Object.assign({}, size, { full })); else store.clear(); }
      const info = { width: size && size.w, height: size && size.h, full };
      if (options.onChange) options.onChange(info);
      el.dispatchEvent(new CustomEvent('ui-resize', { bubbles: true, detail: info }));
    };
    const reset = () => { size = null; full = false; draw(); save(); };
    const setFull = (on) => { full = on === undefined ? !full : !!on; draw(); save(); };
    const setSize = (w, h) => { const m = limits(); full = false; size = { w: Math.round(clamp(w, m.minWidth, m.maxW)), h: Math.round(clamp(h, m.minHeight, m.maxH)) }; draw(); save(); };

    const stops = [];
    const handles = edges.map((edge) => {
      const h = node('div', { class: 'ui-resize ui-resize--' + edge, 'aria-hidden': 'true', on: { dblclick: reset } });
      let from = null;
      stops.push(UI.drag(h, {
        slop: 2,
        start: () => { from = now(); full = false; size = from; draw(); el.setAttribute('data-ui-active', ''); },
        move: (d) => { size = pull(from, edge, d.dx, d.dy, limits()); draw(); },
        end: () => { el.removeAttribute('data-ui-active'); save(); }
      }));
      return h;
    });
    const grip = node('button', { class: 'ui-resize__grip', type: 'button', on: {
      dblclick: reset,
      keydown: (e) => {
        const by = e.shiftKey ? STEP_BIG : STEP, x = isRtl(el) ? -1 : 1;
        const d = { ArrowRight: [by * x, 0], ArrowLeft: [-by * x, 0], ArrowDown: [0, by], ArrowUp: [0, -by] }[e.key];
        if (d) { const s = now(); setSize(s.w + d[0], s.h + d[1]); }
        else if (e.key === 'Home') reset();
        else if (e.key === 'Enter') setFull();
        else return;
        e.preventDefault(); e.stopPropagation();
      }
    } });
    const say = () => { const w = t('resizeGrip', el); grip.setAttribute('aria-label', w); grip.title = w; };
    say(); words.add(say);
    let from = null;
    stops.push(UI.drag(grip, {
      slop: 2, start: () => { from = now(); full = false; },
      move: (d) => { size = pull(from, isRtl(el) ? 'sw' : 'se', d.dx, d.dy, limits()); draw(); }, end: save
    }));
    el.append(...handles, grip);
    draw();
    const me = { get size() { return size && { width: size.w, height: size.h }; }, set: setSize, reset, full: setFull,
      destroy() {
        stops.forEach((fn) => fn()); handles.forEach((h) => h.remove()); grip.remove(); words.delete(say); resizables.delete(el);
        ['data-ui-resizes', 'data-ui-sized', 'data-ui-full'].forEach((a) => el.removeAttribute(a));
        el.style.removeProperty('--ui-w'); el.style.removeProperty('--ui-h');
      } };
    resizables.set(el, me);
    return me;
  }

  UI.split = split;
  UI.split.sums = { splitSize, pull };
  UI.resizable = resizable;
  UI.wire('[data-ui-split]', (el) => split(el));
  UI.wire('[data-ui-resizable]', (el) => resizable(el));
  UI.part('panes', /*@version*/'2.4.3', true);
})(window);
