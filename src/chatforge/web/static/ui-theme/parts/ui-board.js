/* GENERATED part ui-board.js: ThemeForge 2.4.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 261409c8cc8081c5 */
/* ui-board.js: a surface to arrange things on by hand: move, resize, line up, copy, undo
   (optional part of ThemeForge; needs ui-components.js, ui-layers.js and ui-menus.js).
   Directions: docs/parts/board.md

     const board = UIComponents.board(host, {
       types: { note: { label: 'Note', icon: 'file-text', width: 240, height: 160, render: (item) => noteNode(item.data) } },
       items: saved, onChange: save });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.menu || !UI.drag) { global.console.error('ui-board.js needs ui-components.js, ui-layers.js and ui-menus.js of the same release before it'); return; }
  if (UI.board) return;
  const doc = global.document;
  const { node, t } = UI;
  const boards = new WeakMap();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));
  const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const STEPS = 100;

  const touching = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  // The first free place, row by row, for a box of w × h.
  function free(items, w, h, width, grid) {
    const step = Math.max(8, grid || 8);
    for (let y = 0; y < 20000; y += step) for (let x = 0; x + w <= Math.max(width, w); x += step) if (!items.some((i) => touching({ x, y, w, h }, i))) return { x, y };
    return { x: 0, y: 0 };
  }
  // How far to nudge a box so that an edge or its middle lines up with another: { d, at } or null.
  function align(starts, lines, most) {
    let best = null;
    starts.forEach((s) => lines.forEach((l) => { const d = l - s; if (Math.abs(d) <= most && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: l }; }));
    return best;
  }

  /* board(host, { types, items, grid, snap, width, height, label, palette, readOnly, onChange, onSelect, onOpen })
     item: { id, type, x, y, w, h, title, data, locked }. A board narrower than `narrow` px shows
     its items one under the other. */
  function board(host, options = {}) {
    if (boards.has(host)) return boards.get(host);
    const o = Object.assign({ types: {}, items: [], grid: 8, snap: true, palette: true, narrow: 560, minWidth: 80, minHeight: 48 }, options);
    let items = [], picked = new Set(), past = [], next = [], uid = 0, g = null, narrow = false, byHand = false, lastKey = { at: 0, what: '' };
    const kind = (i) => o.types[i.type] || {};
    const surface = node('div', { class: 'ui-board__surface', role: 'group' });
    const lines = node('div', { class: 'ui-board__lines', 'aria-hidden': 'true' });
    const pane = node('div', { class: 'ui-board__pane' }, surface);
    const tray = o.palette && !o.readOnly ? node('div', { class: 'ui-board__palette ui-toolbar', role: 'toolbar', 'data-ui-roving': true }) : null;
    surface.append(lines);
    host.classList.add('ui-board'); host.replaceChildren(...[tray, pane].filter(Boolean));
    const nodes = new Map();
    const find = (id) => items.find((i) => i.id === id);
    const round = (v) => (o.grid ? Math.round(v / o.grid) * o.grid : Math.round(v));
    const wide = () => o.width || surface.clientWidth || 800;
    const newId = () => { let id; do { id = 'i' + (++uid); } while (find(id)); return id; };
    const take = (i) => { const k = o.types[i.type] || {}; return Object.assign({ title: '', data: null }, i, { id: i.id === undefined || i.id === null ? newId() : String(i.id), x: +i.x || 0, y: +i.y || 0, w: +i.w || k.width || 240, h: +i.h || k.height || 160 }); };
    const value = () => items.map((i) => Object.assign({}, i));
    const tell = (what) => { if (o.onChange) o.onChange(value(), { kind: what }); };
    const chosen = () => { if (o.onSelect) o.onSelect([...picked]); };

    function commit(change, what, merge) {
      const was = { items, picked: [...picked] };
      change();
      if (items === was.items || (items.length === was.items.length && items.every((i, n) => i === was.items[n]))) { draw(); return false; }
      const now = Date.now();
      if (!(merge && lastKey.what === merge && now - lastKey.at < 800)) { past.push(was); if (past.length > STEPS) past.shift(); }
      lastKey = { at: now, what: merge || '' }; next = [];
      draw(); tell(what);
      return true;
    }
    function step(from, to) {
      if (!from.length) return false;
      to.push({ items, picked: [...picked] });
      const s = from.pop();
      items = s.items; picked = new Set(s.picked); lastKey.what = '';
      draw(); tell('undo'); chosen();
      return true;
    }
    const change = (id, c) => { items = items.map((i) => (i.id === id ? Object.assign({}, i, c) : i)); };

    function draw() {
      narrow = o.narrow > 0 && host.clientWidth > 0 && host.clientWidth < o.narrow;
      host.toggleAttribute('data-ui-stack', narrow);
      surface.setAttribute('aria-label', o.label || t('boardLabel', host));
      nodes.forEach((n, id) => { if (!find(id)) { const held = n.el.contains(doc.activeElement); n.el.remove(); nodes.delete(id); if (held) pane.focus(); } });
      const order = narrow ? items.slice().sort((a, b) => a.y - b.y || a.x - b.x) : items;
      items.forEach((item) => {
        let n = nodes.get(item.id);
        const k = kind(item), name = item.title || k.label || item.type;
        if (!n) {
          const body = node('div', { class: 'ui-board__body' });
          const el = node('div', { class: 'ui-board__item', role: 'group', tabindex: '0', 'data-id': item.id }, body, !o.readOnly && EDGES.map((e) => node('div', { class: 'ui-board__edge ui-board__edge--' + e, 'data-edge': e, 'aria-hidden': 'true' })));
          n = { el, body, item: null };
          nodes.set(item.id, n); surface.append(el);
          el.addEventListener('focus', () => { if (!byHand && !picked.has(item.id)) { picked = new Set([item.id]); draw(); chosen(); } });
        }
        // Content is asked for again only when it is another content; moving keeps it (a video plays on).
        if (!n.item || n.item.data !== item.data || n.item.title !== item.title || n.item.type !== item.type) {
          const made = k.render ? k.render(item, n.body) : node('span', { text: name });
          if (made && made.nodeType && made !== n.body) n.body.replaceChildren(made);
        }
        n.item = item;
        const s = n.el.style;
        s.left = item.x + 'px'; s.top = item.y + 'px'; s.width = item.w + 'px'; s.height = item.h + 'px';
        s.order = String(order.indexOf(item));
        n.el.toggleAttribute('data-ui-picked', picked.has(item.id)); n.el.toggleAttribute('data-ui-lock', !!item.locked);
        n.el.setAttribute('aria-roledescription', t('boardItem', host));
        n.el.setAttribute('aria-label', name + (picked.has(item.id) && picked.size > 1 ? ', ' + t('boardPicked', host, { count: picked.size }) : ''));
      });
      surface.style.minHeight = narrow ? '' : Math.max(o.height || 0, ...items.map((i) => i.y + i.h + 160)) + 'px';
      surface.style.width = o.width && !narrow ? o.width + 'px' : '';
    }

    const lineNodes = () => lines.replaceChildren(...(g && g.lines || []).map(([axis, v]) => { const l = node('i', { class: axis ? 'ui-board__line--y' : 'ui-board__line--x' }); l.style[axis ? 'top' : 'left'] = v + 'px'; return l; }));
    const stops = (axis, but) => items.filter((i) => !but.has(i.id)).flatMap((i) => (axis ? [i.y, i.y + i.h / 2, i.y + i.h] : [i.x, i.x + i.w / 2, i.x + i.w]));

    const stopDrag = o.readOnly ? () => {} : UI.drag(surface, {
      slop: 4, late: () => true,   // taken at the press, the pointer would bring the click to the board and not to the item
      filter: (e) => {
        if (narrow || (e.pointerType === 'touch' && !e.target.closest('[data-ui-picked]'))) return false;
        const el = e.target.closest('.ui-board__item');
        // Controls inside an item stay usable.
        if (el && !e.target.closest('.ui-board__edge') && e.target.closest('button, a, input, textarea, select, video, audio, [contenteditable], [data-ui-nodrag]')) return false;
        const id = el && el.dataset.id;
        if (id && find(id).locked) return false;
        g = { id, edge: e.target.dataset.edge || '', copy: e.ctrlKey || e.metaKey || (e.altKey && /Mac|iPhone|iPad/.test(global.navigator.platform || '')), start: items, pickedBefore: [...picked], lines: [] };
        return true;
      },
      start: (d) => {
        const r = surface.getBoundingClientRect();
        g.x = d.x - d.dx - r.left; g.y = d.y - d.dy - r.top;
        if (!g.id) return;
        if (!picked.has(g.id)) picked = new Set([g.id]);
        if (g.copy && !g.edge) {
          const map = new Map();
          const made = items.filter((i) => picked.has(i.id)).map((i) => { const c = Object.assign({}, i, { id: newId() }); map.set(i.id, c.id); return c; });
          items = items.concat(made); g.base = items; g.id = map.get(g.id); picked = new Set(made.map((i) => i.id));
        } else g.base = items;
        surface.setAttribute('data-ui-active', '');
      },
      move: (d) => {
        g.lines = [];
        const loose = d.event.altKey && !g.copy;
        if (!g.id) {
          const r = surface.getBoundingClientRect(), x = d.x - r.left, y = d.y - r.top;
          const area = { x: Math.min(g.x, x), y: Math.min(g.y, y), w: Math.abs(x - g.x), h: Math.abs(y - g.y) };
          picked = new Set((d.event.shiftKey ? g.pickedBefore : []).concat(items.filter((i) => touching(area, i)).map((i) => i.id)));
          if (!g.band) { g.band = node('div', { class: 'ui-board__band' }); surface.append(g.band); }
          Object.assign(g.band.style, { left: area.x + 'px', top: area.y + 'px', width: area.w + 'px', height: area.h + 'px' });
          draw(); return;
        }
        const from = g.base.find((i) => i.id === g.id), most = 6;
        if (g.edge) {
          let { x, y, w, h } = from;
          const k = kind(from), minW = k.minWidth || o.minWidth, minH = k.minHeight || o.minHeight;
          let ex = g.edge.includes('e') ? x + w + d.dx : g.edge.includes('w') ? x + d.dx : null, ey = g.edge.includes('s') ? y + h + d.dy : g.edge.includes('n') ? y + d.dy : null;
          [[0, ex], [1, ey]].forEach(([axis, v]) => {
            if (v === null) return;
            const hit = o.snap && !loose && align([v], stops(axis, new Set([g.id])), most);
            v = hit ? hit.at : loose ? Math.round(v) : round(v);
            if (hit) g.lines.push([axis, hit.at]);
            if (axis) ey = v; else ex = v;
          });
          if (g.edge.includes('e')) w = Math.max(minW, ex - x); else if (g.edge.includes('w')) { const r = x + w; x = clamp(ex, 0, r - minW); w = r - x; }
          if (g.edge.includes('s')) h = Math.max(minH, ey - y); else if (g.edge.includes('n')) { const b = y + h; y = clamp(ey, 0, b - minH); h = b - y; }
          if (o.width) w = Math.min(w, o.width - x);
          items = g.base; change(g.id, { x, y, w, h });
        } else {
          const moved = g.base.filter((i) => picked.has(i.id) && !i.locked), ids = new Set(moved.map((i) => i.id));
          const left = Math.min(...moved.map((i) => i.x)), top = Math.min(...moved.map((i) => i.y)), right = Math.max(...moved.map((i) => i.x + i.w)), bottom = Math.max(...moved.map((i) => i.y + i.h));
          let dx = loose ? d.dx : round(from.x + d.dx) - from.x, dy = loose ? d.dy : round(from.y + d.dy) - from.y;
          if (o.snap && !loose) {
            const sx = align([left + d.dx, (left + right) / 2 + d.dx, right + d.dx], stops(0, ids), most), sy = align([top + d.dy, (top + bottom) / 2 + d.dy, bottom + d.dy], stops(1, ids), most);
            if (sx) { dx = d.dx + sx.d; g.lines.push([0, sx.at]); } if (sy) { dy = d.dy + sy.d; g.lines.push([1, sy.at]); }
          }
          dx = Math.round(Math.max(-left, o.width ? Math.min(dx, o.width - right) : dx)); dy = Math.round(Math.max(-top, dy));
          items = g.base.map((i) => (ids.has(i.id) ? Object.assign({}, i, { x: i.x + dx, y: i.y + dy }) : i));
        }
        draw(); lineNodes();
      },
      end: (d) => {
        const was = g, made = items, now = [...picked];
        g = null;
        surface.removeAttribute('data-ui-active'); if (was.band) was.band.remove(); lineNodes();
        if (was.id === null || was.id === undefined || was.id === '') { chosen(); return; }
        items = was.start;
        if (d.cancelled || was.dead) { picked = new Set(was.pickedBefore); draw(); return; }
        picked = new Set(was.pickedBefore);
        commit(() => { items = made; picked = new Set(now); }, was.copy ? 'copy' : was.edge ? 'resize' : 'move'); chosen();
      }
    });
    const esc = (e) => {
      if (e.key !== 'Escape' || !g || !g.base) return;
      e.preventDefault(); e.stopPropagation(); g.dead = true; items = g.start; draw();
    };
    doc.addEventListener('keydown', esc, true);

    const click = (e) => {
      byHand = false;
      const el = e.target.closest('.ui-board__item'), id = el && el.dataset.id;
      if (!id) { picked = new Set(); } else if (e.shiftKey || e.ctrlKey || e.metaKey) { if (picked.has(id)) picked.delete(id); else picked.add(id); } else if (!(e.detail === 0)) picked = new Set([id]);
      draw(); chosen();
    };
    surface.addEventListener('click', click);
    // A press gives the item the focus too; what it selects is for the click to say.
    surface.addEventListener('pointerdown', () => { byHand = true; }, true);
    host.addEventListener('keydown', () => { byHand = false; }, true);
    if (o.onOpen) surface.addEventListener('dblclick', (e) => { const el = e.target.closest('.ui-board__item'); if (el) o.onOpen(find(el.dataset.id)); });

    const all = () => items.filter((i) => picked.has(i.id));
    function remove() { const gone = picked; const ok = commit(() => { items = items.filter((i) => !gone.has(i.id) || i.locked); picked = new Set(); }, 'remove'); if (ok) { UI.announce(t('boardGone', host), host); chosen(); } return ok; }
    function duplicate() {
      const made = all().map((i) => Object.assign({}, i, { id: newId(), x: i.x + 16, y: i.y + 16 }));
      if (!made.length) return false;
      commit(() => { items = items.concat(made); picked = new Set(made.map((i) => i.id)); }, 'copy');
      nodes.get(made[0].id).el.focus(); chosen(); return true;
    }
    const layer = (front) => commit(() => { const up = all(), rest = items.filter((i) => !picked.has(i.id)); items = front ? rest.concat(up) : up.concat(rest); }, 'order');
    const lock = () => commit(() => { const on = !all().every((i) => i.locked); items = items.map((i) => (picked.has(i.id) ? Object.assign({}, i, { locked: on }) : i)); }, 'lock');
    const menu = () => [{ label: t('boardCopy', host), icon: 'copy', keys: 'mod+d', run: duplicate }, { label: t('boardFront', host), icon: 'arrow-up', run: () => layer(true) }, { label: t('boardBack', host), icon: 'arrow-down', run: () => layer(false) },
      { label: t(all().every((i) => i.locked) ? 'boardUnlock' : 'boardLock', host), icon: 'lock', run: lock }].concat(o.menu ? o.menu(all()) : [], ['-', { label: t('boardRemove', host), icon: 'trash', danger: true, run: remove }]);
    const stopMenu = o.readOnly ? () => {} : UI.contextMenu(surface, (e, target) => { const el = target.closest('.ui-board__item'); if (!el) return null; if (!picked.has(el.dataset.id)) { picked = new Set([el.dataset.id]); draw(); chosen(); } return menu(); });

    const key = (e) => {
      if (o.readOnly || e.isComposing || e.target.closest('input, textarea, select, [contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey, low = e.key.length === 1 ? e.key.toLowerCase() : e.key, on = e.target.classList.contains('ui-board__item');
      let done = true;
      if (mod && low === 'z') step(e.shiftKey ? next : past, e.shiftKey ? past : next);
      else if (mod && low === 'y') step(next, past);
      else if (mod && low === 'a') { picked = new Set(items.map((i) => i.id)); draw(); chosen(); }
      else if (mod && low === 'd') duplicate();
      else if (on && (e.key === 'Delete' || e.key === 'Backspace')) remove();
      else if (on && e.key === 'Enter' && o.onOpen) o.onOpen(find(e.target.dataset.id));
      else if (e.key === 'Escape' && picked.size > 1) { picked = new Set(on ? [e.target.dataset.id] : []); draw(); }
      else {
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!way || !on || narrow || mod) return;
        const by = e.altKey ? 1 : (o.grid || 8) * (narrow ? 1 : 1);
        const moving = all().filter((i) => !i.locked);
        const dx = Math.max(way[0] * by, e.shiftKey ? -Infinity : -Math.min(...moving.map((i) => i.x))), dy = Math.max(way[1] * by, e.shiftKey ? -Infinity : -Math.min(...moving.map((i) => i.y)));
        commit(() => { items = items.map((i) => (!moving.includes(i) ? i : e.shiftKey ? Object.assign({}, i, { w: Math.max(kind(i).minWidth || o.minWidth, i.w + dx), h: Math.max(kind(i).minHeight || o.minHeight, i.h + dy) }) : dx || dy ? Object.assign({}, i, { x: i.x + dx, y: i.y + dy }) : i)); }, 'nudge', (e.shiftKey ? 'size' : 'move') + [...picked].join());
      }
      if (done) { e.preventDefault(); e.stopPropagation(); }
    };
    pane.tabIndex = -1;
    host.addEventListener('keydown', key);

    function add(type, change2) {
      const k = o.types[type] || {}, w = k.width || 240, h = k.height || 160, extra = change2 || {};
      const spot = extra.x === undefined ? free(items, w, h, wide(), o.grid) : {};
      const item = take(Object.assign({ type, w, h, data: k.data === undefined ? null : typeof k.data === 'function' ? k.data() : k.data }, spot, extra));
      commit(() => { items = items.concat([item]); picked = new Set([item.id]); }, 'add');
      chosen();
      const el = nodes.get(item.id).el; if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); el.focus({ preventScroll: true });
      return item.id;
    }
    const stopsTray = [];
    if (tray) {
      tray.setAttribute('aria-label', t('boardAdd', host));
      Object.entries(o.types).forEach(([type, k]) => {
        const b = node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click: () => add(type) } }, k.icon && UI.icon(k.icon), k.label || type);
        let ghost = null;
        // Pressed, it lands in a free place; dragged, where it is dropped.
        stopsTray.push(UI.drag(b, {
          slop: 6, start: () => { ghost = node('div', { class: 'ui-board__ghost', 'aria-hidden': 'true', text: k.label || type }); ghost.style.width = (k.width || 240) + 'px'; ghost.style.height = (k.height || 160) + 'px'; doc.body.append(ghost); },
          move: (d) => { ghost.style.translate = d.x + 'px ' + d.y + 'px'; },
          end: (d) => { ghost.remove(); const r = surface.getBoundingClientRect(), p = pane.getBoundingClientRect(); if (d.cancelled || d.x < p.left || d.x > p.right || d.y < p.top || d.y > p.bottom) return; add(type, narrow ? undefined : { x: Math.max(0, round(d.x - r.left)), y: Math.max(0, round(d.y - r.top)) }); }
        }));
        tray.append(b);
      });
    }
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => { if (!surface.hasAttribute('data-ui-active')) { const was = narrow; if ((o.narrow > 0 && host.clientWidth < o.narrow) !== was) draw(); } });
    if (sizes) sizes.observe(host);
    items = o.items.map(take); draw();
    const me = {
      get items() { return value(); }, set items(list) { items = list.map(take); past = []; next = []; picked = new Set(); draw(); },
      get selected() { return [...picked]; }, select(ids) { picked = new Set([].concat(ids || []).map(String)); draw(); chosen(); },
      add, remove, duplicate, front: () => layer(true), back: () => layer(false), lock,
      update: (id, c) => commit(() => change(String(id), c), 'update'), undo: () => step(past, next), redo: () => step(next, past),
      destroy() { stopDrag(); stopMenu(); stopsTray.forEach((f) => f()); if (sizes) sizes.disconnect(); doc.removeEventListener('keydown', esc, true); host.removeEventListener('keydown', key); host.replaceChildren(); host.classList.remove('ui-board'); boards.delete(host); }
    };
    boards.set(host, me);
    return me;
  }

  UI.board = board;
  UI.board.sums = { free, align, touching };
  UI.part('board', /*@version*/'2.4.3', true);
})(window);
