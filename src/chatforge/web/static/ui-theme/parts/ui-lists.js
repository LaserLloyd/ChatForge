/* GENERATED part ui-lists.js: ThemeForge 2.5.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: eb0dfdb1ad26bea9 */
/* ui-lists.js: lists people put in order by hand, and tables that sort and filter
   (optional part of ThemeForge; needs ui-components.js and ui-layers.js).
   Directions: docs/parts/lists.md

     UIComponents.sortable(list, { onChange: (e) => save(e.order) });
     <table class="ui-table" data-ui-table> … <th data-sort="number">Size</th> … </table>
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.drag) { global.console.error('ui-lists.js needs ui-components.js and ui-layers.js of the same release before it'); return; }
  if (UI.sortable) return;
  const doc = global.document;
  const { node, t } = UI;

  /* ---- Lists in order ---------------------------------------------------------- */

  const lists = new WeakMap(), all = new Set();
  const isRtl = (el) => global.getComputedStyle(el).direction === 'rtl';

  // Where among `boxes` a pointer at (x, y) points: the place before box n. Works for a column, a
  // row and a grid that wraps.
  function slot(boxes, x, y, rtl, across = true) {
    let best = boxes.length, least = Infinity;
    // One box alone does not say how the list runs; the caller does (across).
    const lined = boxes.length > 1 ? boxes.every((b) => Math.abs(b.left - boxes[0].left) < 4) : !across;
    boxes.forEach((b, i) => {
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      // Another row of a grid counts for more than another column.
      const d = Math.hypot(Math.max(0, Math.abs(x - cx) - b.width / 2), 3 * Math.max(0, Math.abs(y - cy) - b.height / 2)) + Math.hypot(x - cx, y - cy) / 1000;
      if (d < least) { least = d; const after = lined ? y > cy : rtl ? x < cx : x > cx; best = i + (after ? 1 : 0); }
    });
    return best;
  }

  /* Do things in the place of `el` stand beside each other? By how its parent lays them out, for when there is only one to look at. */
  function runsAcross(el) {
    const box = el.parentElement, s = global.getComputedStyle(box), upright = /^(vertical|sideways)/.test(s.writingMode), own = global.getComputedStyle(el);
    const wide = box.clientWidth > 0 && el.getBoundingClientRect().width > box.clientWidth * .6, tracks = (x) => (x === 'none' ? 1 : x.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).length);
    let line = own.display === 'table-cell' || ((/^inline/.test(own.display) || own.float !== 'none') && (upright || !wide));       // along the line of the text, unless it fills it
    if (/flex/.test(s.display)) line = /^row/.test(s.flexDirection) && !(s.flexWrap !== 'nowrap' && !upright && wide);
    else if (/grid/.test(s.display)) line = /column/.test(s.gridAutoFlow) ? tracks(s.gridTemplateRows) < 2 : tracks(s.gridTemplateColumns) > 1 && !wide;
    return line !== upright;
  }

  // The arrows up and down among things in rows and columns, by where they are on screen: the one of the next row
  // that way (among those `ok` allows) nearest to the column of `el`. undefined: one column or one row, so
  // there is no grid; null: no row that way.
  function beside(els, el, by, ok = () => true) {
    const rows = [];
    els.map((n) => ({ n, r: n.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top).forEach((x) => {
      const row = rows[rows.length - 1];
      if (row && x.r.top + x.r.height / 2 < row.bottom) { row.all.push(x); row.bottom = Math.max(row.bottom, x.r.bottom); } else rows.push({ all: [x], bottom: x.r.bottom });
    });
    if (rows.length < 2 || rows.every((r) => r.all.length < 2)) return undefined;
    const at = rows.findIndex((r) => r.all.some((x) => x.n === el));
    if (at < 0) return undefined;
    const here = rows[at].all.find((x) => x.n === el).r, off = (x) => Math.abs(x.r.left + x.r.width / 2 - here.left - here.width / 2);
    for (let i = at + by; rows[i]; i += by) {
      const found = rows[i].all.filter((x) => ok(x.n)).sort((a, b) => off(a) - off(b))[0];
      if (found) return found.n;
    }
    return null;
  }

  /* sortable(list, { items, handle, grip, group, id, name, filter, selected, image, onto, onDrop, onChange }): drag with a mouse at
     once, with a finger from the handle or after a short rest; Alt and the arrows move the item
     that has the focus, and a handle moves with the arrows alone. grip: a handle too, but the whole item
     still drags. */
  function sortable(list, options = {}) {
    if (lists.has(list)) return lists.get(list);
    const o = Object.assign({ items: ':scope > *', handle: '', group: '' }, options);
    const items = () => [...list.querySelectorAll(o.items)].filter((n) => !n.hasAttribute('data-ui-marker') && !n.hidden);
    const id = (el) => (o.id ? o.id(el) : el.dataset.id || el.id || el.textContent.trim());
    const name = (el) => (o.name ? o.name(el) : el.dataset.name || el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 80);
    const shown = (n) => n.getClientRects().length > 0 && global.getComputedStyle(n).visibility !== 'hidden';
    /* A link or button that is as good as the whole row. */
    const fills = (n, el) => { const a = n.getBoundingClientRect(), b = el.getBoundingClientRect(); return b.width > 0 && a.width >= b.width * .75 && a.height >= b.height * .6; };
    const gripped = o.handle || o.grip;   // what takes the sorting keys with the arrows alone
    const itemOf = (n) => { const own = items(); while (n && n !== list) { if (own.includes(n)) return n; n = n.parentElement; } return null; };
    const marker = node('div', { class: 'ui-sort__marker', 'data-ui-marker': true, 'aria-hidden': 'true' });
    let held = null, band = [], aim = null, ghost = null, over = null, at = 0, pageX = 0, pageY = 0, frame = 0, rest = 0, ripe = false, box = null;
    const others = () => [...all].filter((l) => l.group && l.group === o.group && l.list.isConnected);

    /* What moves with this one: all that the app has selected, when this one is among them, in the order of the list. */
    const along = (el) => { const l = o.selected ? [...(o.selected(el) || [])] : []; return l.includes(el) ? items().filter((n) => l.includes(n)) : [el]; };
    function tell(el, from, fromIndex, to, all = [el]) {
      // Both are looked up first: the app may take its lists down when it hears of the change.
      const target = lists.get(to), source = lists.get(from);
      const info = { item: el, id: id(el), from, to, oldIndex: fromIndex, index: target.items().indexOf(el), order: target.order(), items: all, ids: all.map(id) };
      if (from !== to && source.options.onChange) source.options.onChange(Object.assign({}, info, { order: source.order() }));
      if (target.options.onChange) target.options.onChange(info);
      to.dispatchEvent(new CustomEvent('ui-sort', { bubbles: true, detail: info }));
    }
    /* The app may draw its list anew while a row is held or pressed: the row that stands for it now, or none. A row
       that left is never put back beside the one that took its place. */
    const present = (n, to) => (list.contains(n) || (to && to.contains(n)) ? n : items().find((x) => id(x) === id(n)));
    function put(el, to, index, all = [el]) {
      all = all.map((n) => present(n, to)).filter(Boolean); el = present(el, to);
      if (!el) return false;
      const from = el.parentNode === to ? to : list, before = lists.get(from).items(), was = before.indexOf(el);
      const rest2 = lists.get(to).items().filter((n) => !all.includes(n));
      if (from === to && all.length === 1 && was === index) return false;
      if (rest2[index]) rest2[index].before(...all); else if (rest2.length) rest2[rest2.length - 1].after(...all); else to.append(...all);
      if (from === to && lists.get(to).items().every((n, i) => n === before[i])) return false;
      tell(el, from, was, to, all);
      return true;
    }

    /* May these rows go onto this target? */
    const takes = (n, rows) => !n.contains(list) && !rows.some((x) => x.contains(n)) && (!o.filter || rows.every((x) => o.filter(x, n)));
    const dropOn = (el, rows, into) => o.onDrop({ item: el, id: id(el), items: rows, ids: rows.map(id), from: list, target: into });

    const leaving = new WeakSet();       // dropped, and the app's promise is not kept yet: not a second time
    /* By pointer or keyboard. A promise from onDrop: the rows may go only once it is kept. */
    function hand(el, rows, into, after = () => {}) {
      if (rows.some((n) => leaving.has(n))) return;
      const done = dropOn(el, rows, into); if (!done || !done.then) { after(); return; }
      const free = () => rows.forEach((n) => leaving.delete(n)); rows.forEach((n) => leaving.add(n));
      done.then(() => { free(); after(); }, (e) => { free(); global.console.error('UIComponents.sortable: onDrop failed', e); UI.announce(t('sortKept', list), list); });
    }

    /* The folder, tab or bin under the pointer. One that is a row itself takes things in its middle; at its edges they go beside it. */
    const target = () => {
      const el = o.onto && o.onDrop && doc.elementFromPoint(pageX, pageY), n = el && el.closest(o.onto); if (!n) return null;
      if ([...all].some((l) => (l === self || (o.group && l.group === o.group)) && l.items().includes(n))) { const r = n.getBoundingClientRect(), y = (pageY - r.top) / (r.height || 1); if (y < .25 || y > .75) return null; }
      return takes(n, band) ? n : null;
    };
    const mark = (n) => { if (aim === n) return; if (aim) aim.removeAttribute('data-ui-onto'); aim = n; if (n) n.setAttribute('data-ui-onto', ''); };
    const show = () => {
      frame = 0;
      if (!held) return;
      if (!band.every((n) => list.contains(n))) { band = band.map((n) => present(n)).filter(Boolean); held = present(held) || held; band.forEach((n) => n.setAttribute('data-ui-held', '')); }
      ghost.style.translate = pageX + 'px ' + pageY + 'px';
      // Near an edge, whatever scrolls there goes on by itself.
      for (let n = over ? over.list : list; n && n !== doc.documentElement; n = n.parentElement) {
        const s = global.getComputedStyle(n), r = n.getBoundingClientRect();
        if (/auto|scroll/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1) { const by = pageY < r.top + 48 ? -12 : pageY > r.bottom - 48 ? 12 : 0; if (by) { n.scrollTop += by; again(); } break; }
        if (/auto|scroll/.test(s.overflowX) && n.scrollWidth > n.clientWidth + 1) { const by = pageX < r.left + 48 ? -12 : pageX > r.right - 48 ? 12 : 0; if (by) { n.scrollLeft += by; again(); } break; }
      }
      const h = global.innerHeight, by = pageY < 48 ? -12 : pageY > h - 48 ? 12 : 0;
      if (by) { global.scrollBy(0, by); again(); }
      mark(target()); if (aim) { over = null; marker.remove(); return; }
      over = [self].concat(others()).find((l) => { const r = l.list.getBoundingClientRect(); return pageX >= r.left - 24 && pageX <= r.right + 24 && pageY >= r.top - 24 && pageY <= r.bottom + 24; }) || null;
      if (!over || (o.filter && !band.every((x) => o.filter(x, over.list)))) { over = null; marker.remove(); return; }
      const rows = over.items().filter((n) => !band.includes(n)), boxes = rows.map((n) => n.getBoundingClientRect());
      const across = boxes.length > 1 ? !boxes.every((b) => Math.abs(b.left - boxes[0].left) < 4) : !!rows[0] && runsAcross(rows[0]);
      at = slot(boxes, pageX, pageY, isRtl(over.list), across);
      const near = boxes[Math.min(at, boxes.length - 1)], area = over.list.getBoundingClientRect();
      const last = at >= boxes.length, rtl = isRtl(over.list);
      const st = marker.style;
      if (marker.parentNode !== doc.body) (held.closest('dialog[open]') || doc.body).append(marker);
      if (!near) { st.left = area.left + 'px'; st.top = area.top + 4 + 'px'; st.width = area.width + 'px'; st.height = '3px'; }
      else if (across) { st.left = (last !== rtl ? near.right : near.left) - 1 + 'px'; st.top = near.top + 'px'; st.width = '3px'; st.height = near.height + 'px'; }
      else { st.left = near.left + 'px'; st.top = (last ? near.bottom : near.top) - 2 + 'px'; st.width = near.width + 'px'; st.height = '3px'; }
    };
    const again = () => { if (!frame) frame = global.requestAnimationFrame(show); };
    const drop = (go) => {
      global.cancelAnimationFrame(frame); frame = 0;
      const el = band.length ? held : null, to = over, all = band, into = aim;
      mark(null); if (held) held.removeAttribute('data-ui-held'); held = null; over = null; band = [];
      if (ghost) ghost.remove();
      ghost = null; marker.remove();
      all.forEach((n) => n.removeAttribute('data-ui-held'));
      // Into a folder: what that means is up to the app, which also takes the rows away.
      if (go && el && into) hand(el, all, into);
      else if (go && el && to) put(el, to.list, at, all);
    };
    /* The same drop by keyboard: Alt+Enter, the arrows go through the targets, Enter drops. The focus stays on the row. */
    let choosing = null;
    const label = (n) => (items().includes(n) ? name(n) : (n.dataset.name || n.getAttribute('aria-label') || n.textContent.trim()).slice(0, 80));
    const where = (key) => { const c = choosing, into = c.targets[c.n]; mark(into); into.scrollIntoView({ block: 'nearest', inline: 'nearest' }); UI.announce(t(key, list, { name: label(into), n: c.n + 1, total: c.targets.length }), list); };
    const quit = (word) => {
      if (!choosing) return;
      choosing = null; mark(null);
      doc.removeEventListener('keydown', chosen, true); doc.removeEventListener('pointerdown', away, true); list.removeEventListener('focusout', away);
      if (word) UI.announce(t(word, list), list);
    };
    // Focus going anywhere, or a press: the person has left the choice.
    const away = () => quit('sortKept');
    function choose(el) {
      const rows = along(el);
      if (rows.some((n) => leaving.has(n))) return;
      let modal = null; try { modal = list.closest('dialog:modal'); } catch (e) { /* an older browser */ }
      const targets = [...(modal || doc).querySelectorAll(o.onto)].filter((n) => shown(n) && !n.closest('[inert]') && takes(n, rows));
      if (!targets.length) { UI.announce(t('sortNoTarget', list), list); return; }
      choosing = { el, rows, targets, n: 0, at: items().indexOf(el), focus: doc.activeElement };
      doc.addEventListener('keydown', chosen, true); doc.addEventListener('pointerdown', away, true); list.addEventListener('focusout', away);
      where('sortOnto');
    }
    // The app took the row away, and the focus with it: the next row has it then, or the list.
    function refocus(c) {
      const now = doc.activeElement;
      if (!list.isConnected || (now && now !== doc.body && !c.el.contains(now))) return;
      const rows = items().filter(shown);
      if (rows.includes(c.el)) { if (!c.el.contains(now)) c.focus.focus(); return; }
      const next = rows[Math.min(c.at, rows.length - 1)];
      const to = !next ? list : (gripped && c.focus !== c.el && c.focus.matches(gripped) && next.querySelector(gripped)) || next;
      to.focus();
      if (doc.activeElement === to) return;
      const inner = to.querySelector('a[href], button, input, [tabindex]');
      if (inner) inner.focus(); else { to.tabIndex = -1; to.focus(); }
    }
    function dropChosen() {
      const c = choosing, into = c.targets[c.n];
      if (!into.isConnected || !c.rows.every((n) => n.isConnected)) { quit('sortKept'); return; }
      const word = label(into), had = c.el.contains(doc.activeElement);
      quit();
      const after = () => { UI.announce(t('sortDropped', list, { name: word }), list); if (had) refocus(c); };
      hand(c.el, c.rows, into, after);
    }
    function chosen(e) {
      const c = choosing, k = e.key;
      if (!c.el.isConnected) { quit(); return; }       // taken away meanwhile, and not every browser says that the focus went
      if (k === 'Tab') { quit('sortKept'); return; }
      if (e.ctrlKey || e.metaKey) return;
      const rtl = isRtl(list), by = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[k];
      const to = k === 'Home' ? 0 : k === 'End' ? c.targets.length - 1 : by ? (c.n + by + c.targets.length) % c.targets.length : -1;
      if (to < 0 && k !== 'Enter' && k !== 'Escape' && k !== ' ') return;
      e.preventDefault(); e.stopPropagation();
      if (k === 'Escape') quit('sortKept');
      else if (k === 'Enter') { if (!e.repeat) dropChosen(); }
      else if (to >= 0) { c.n = to; where('sortOntoAt'); }
    }
    // Where there is a target to choose, the row or grip in focus says which key starts it.
    const hint = (e) => { if (o.onto && o.onDrop && itemOf(e.target) && !e.target.hasAttribute('aria-keyshortcuts') && !e.target.matches('input, textarea, select, [contenteditable]')) e.target.setAttribute('aria-keyshortcuts', 'Alt+Enter'); };
    list.addEventListener('focusin', hint);
    let from = null, whole = false;       // whole: the press is on a link or button that is the row, and may still be a click
    const native = (e) => { if (whole && from && from.contains(e.target)) e.preventDefault(); };      // the browser would drag the link's address
    list.addEventListener('dragstart', native);
    const stop = UI.drag(list, {
      slop: 5, late: () => whole,
      filter: (e) => {
        const el = itemOf(e.target);
        if (!el || e.target.closest('input, textarea, select, [contenteditable]')) return false;
        const grip = gripped && e.target.closest(gripped);
        if (o.handle && !grip) return false;
        // A button or a link inside a row keeps its press: following the pointer would take the click away from it.
        // So it does where the handle is the row itself, unless there is nothing beside it to drag by.
        const own = (!grip || grip === el) && e.target.closest('button, a[href], summary, label, [role="button"]'); if (own && own !== el && el.contains(own) && !(grip && fills(own, el))) return false;
        from = el; whole = !!own;
        if (e.pointerType === 'touch' && !grip) {
          // Without a handle a finger rests first, so that a swipe still scrolls the list.
          ripe = false; global.clearTimeout(rest);
          rest = global.setTimeout(() => { ripe = true; el.setAttribute('data-ui-held', ''); }, 250);
        } else ripe = true;
        return true;
      },
      start: (d) => {
        global.clearTimeout(rest);
        if (!ripe) { from.removeAttribute('data-ui-held'); return false; }
        from = present(from); if (!from) return false;
        held = from; band = along(held); box = held.getBoundingClientRect();
        const own = o.image && o.image(held, band); ghost = own && own.nodeType === 1 ? own.cloneNode(true) : held.cloneNode(true);
        ghost.removeAttribute('id'); ghost.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        ghost.classList.add('ui-sort__ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
        if (!own) { ghost.style.width = box.width + 'px'; ghost.style.height = box.height + 'px'; }
        ghost.style.left = own ? '12px' : box.left - (d.x - d.dx) + 'px'; ghost.style.top = own ? '12px' : box.top - (d.y - d.dy) + 'px';
        (held.closest('dialog[open]') || doc.body).append(ghost);
        if (band.length > 1) ghost.setAttribute('data-ui-count', band.length);
        band.forEach((n) => n.setAttribute('data-ui-held', ''));
        return true;
      },
      move: (d) => { pageX = d.x; pageY = d.y; again(); },
      end: (d) => { if (held) { global.cancelAnimationFrame(frame); show(); } drop(!d.cancelled); }
    });
    const lift = () => { global.clearTimeout(rest); if (!held && from) from.removeAttribute('data-ui-held'); };
    const block = (e) => { if (held || ripe && from && from.hasAttribute('data-ui-held')) e.preventDefault(); };
    const esc = (e) => { if (held && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); drop(false); } };
    const key = (e) => {
      const grip = gripped && e.target.closest(gripped), el = itemOf(e.target);
      if (!el || e.ctrlKey || e.metaKey) return;
      // A handle that is the row holds its fields and buttons too: fields keep their keys, the others their arrows.
      const field = e.target !== el && e.target.closest('input, textarea, select, [contenteditable]');
      if (grip === el && field) return;
      if (o.onto && o.onDrop && e.altKey && e.key === 'Enter' && !e.target.closest('input, textarea, select, [contenteditable]')) { e.preventDefault(); e.stopPropagation(); choose(el); return; }
      if (!(e.altKey || (grip && (grip !== el || e.target === el || fills(e.target, el))))) return;
      const all = along(el), now = items().filter((n) => n === el || !all.includes(n)), i = now.indexOf(el), rtl = isRtl(list);
      const by = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
      // In a grid up and down go a row, not a place.
      const under = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? beside(items(), el, by, (n) => now.includes(n)) : undefined;
      let to = e.key === 'Home' ? 0 : e.key === 'End' ? now.length - 1 : under !== undefined ? now.indexOf(under) : by ? i + by : -1, where = list;
      if (to < 0 && !by && e.key !== 'Home') return;
      e.preventDefault(); e.stopPropagation();
      if (o.group && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && others().length > 1) {
        // Between lists, side to side goes to the next one.
        const row = others().map((l) => l.list).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        where = row[row.indexOf(list) + (e.key === 'ArrowLeft' ? -1 : 1)];
        if (!where) return;
        to = Math.min(i, lists.get(where).items().length);
      } else if (to < 0 || to >= now.length) return;
      const focus = doc.activeElement;
      if (o.filter && !all.every((n) => o.filter(n, where))) return;
      const there = lists.get(where); put(el, where, to, all);
      if (el.contains(focus)) focus.focus();
      const l = there.items();
      UI.announce(t('sortMoved', list, { name: name(el), n: l.indexOf(el) + 1, total: l.length }), list);
    };
    list.addEventListener('keydown', key);
    list.addEventListener('pointerup', lift); list.addEventListener('pointercancel', lift);
    list.addEventListener('touchmove', block, { passive: false });
    doc.addEventListener('keydown', esc, true);
    list.setAttribute('data-ui-sortable', o.handle ? 'handle' : '');
    const self = {
      list, group: o.group, options: o, items, order: () => items().map(id), get dragging() { return !!held; },
      move: (el, index) => { const it = el && el.nodeType ? el : items().find((x) => id(x) === String(el)); if (it) put(it, list, index); },
      destroy() { quit(); list.removeEventListener('focusin', hint); list.removeEventListener('dragstart', native); list.querySelectorAll('[aria-keyshortcuts="Alt+Enter"]').forEach((n) => n.removeAttribute('aria-keyshortcuts')); drop(false); stop(); lift(); lists.delete(list); all.delete(self); list.removeAttribute('data-ui-sortable'); list.removeEventListener('keydown', key); list.removeEventListener('pointerup', lift); list.removeEventListener('pointercancel', lift); list.removeEventListener('touchmove', block); doc.removeEventListener('keydown', esc, true); }
    };
    lists.set(list, self); all.add(self);
    return self;
  }

  /* ---- Tables that sort and filter ------------------------------------------------ */

  const tables = new WeakMap();
  const collator = () => { try { return new Intl.Collator(doc.documentElement.lang || undefined, { numeric: true, sensitivity: 'base' }); } catch (e) { return new Intl.Collator(undefined, { numeric: true }); } };
  const cellValue = (row, i, kind) => {
    const c = row.cells[i];
    if (!c) return '';
    const v = c.dataset.value === undefined ? c.textContent.trim() : c.dataset.value;
    if (kind === 'number') { const n = parseFloat(String(v).replace(/[^\d.eE+-]/g, '')); return Number.isNaN(n) ? null : n; }
    if (kind === 'date') { const d = Date.parse(v); return Number.isNaN(d) ? null : d; }
    return v || null;
  };
  // Empty cells stay at the end, whichever way the column runs.
  function compare(a, b, way, words) {
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    return (typeof a === 'number' ? a - b : words.compare(a, b)) * way;
  }

  /* table(el, { name, filter, count }): <th data-sort> is a column that sorts ("text", "number" or
     "date"; data-value on a cell gives what to sort by). filter is a search field. */
  function table(el, options = {}) {
    if (tables.has(el)) return tables.get(el);
    const store = options.name || el.dataset.uiTable ? UI.keep('ui-table:' + (options.name || el.dataset.uiTable)) : null;
    const saved = (store && store.get()) || {};
    const heads = [...el.tHead.rows[el.tHead.rows.length - 1].cells];
    const field = options.filter || (el.dataset.filter && doc.querySelector(el.dataset.filter));
    const hidden = new Set(saved.hidden || []);
    let sorted = null;
    const key = (i) => heads[i].dataset.key || heads[i].textContent.trim();
    const save = () => { if (store) store.set({ sort: sorted && { key: key(sorted.i), way: sorted.way }, hidden: [...hidden] }); };
    const bodies = () => [...el.tBodies];
    function sort(i, way) {
      sorted = { i, way: way || (sorted && sorted.i === i ? -sorted.way : heads[i].dataset.first === 'desc' ? -1 : 1) };
      apply();
      save();
      UI.announce(t(sorted.way > 0 ? 'sortedUp' : 'sortedDown', el, { name: key(i) }), el);
    }
    function apply() {
      heads.forEach((h, n) => {
        if (h.dataset.sort === undefined) return;
        const on = sorted && sorted.i === n;
        h.setAttribute('aria-sort', on ? (sorted.way > 0 ? 'ascending' : 'descending') : 'none');
        const old = h.querySelector('.ui-table__sort-icon'), icon = UI.icon(on ? (sorted.way > 0 ? 'arrow-up' : 'arrow-down') : 'arrow-up-down', { className: 'ui-table__sort-icon' });
        if (old) old.replaceWith(icon); else h.querySelector('.ui-table__sort').append(icon);
      });
      if (sorted) {
        const words = collator(), kind = heads[sorted.i].dataset.sort || 'text';
        bodies().forEach((b) => {
          const rows = [...b.rows].map((r, n) => ({ r, n, v: cellValue(r, sorted.i, kind) })).sort((x, y) => compare(x.v, y.v, sorted.way, words) || x.n - y.n);
          if (rows.some((x, n) => x.n !== n)) b.append(...rows.map((x) => x.r));
        });
      }
      const want = field ? field.value.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];
      let shown = 0;
      bodies().forEach((b) => [...b.rows].forEach((r) => { const text = r.textContent.toLowerCase(), ok = want.every((w) => text.includes(w)); r.hidden = !ok; if (ok) shown++; }));
      [...el.rows].forEach((r) => [...r.cells].forEach((c, n) => { if (heads[n] && c.colSpan === 1) c.hidden = hidden.has(key(n)); }));
      el.dispatchEvent(new CustomEvent('ui-table', { bubbles: true, detail: { shown } }));
      return shown;
    }
    heads.forEach((h, i) => {
      if (h.dataset.sort === undefined) return;
      let b = h.querySelector('.ui-table__sort');
      if (!b) { b = node('button', { class: 'ui-table__sort', type: 'button' }); b.append(...h.childNodes); h.append(b); }
      b.addEventListener('click', () => sort(i));
      if (saved.sort && saved.sort.key === key(i)) sorted = { i, way: saved.sort.way < 0 ? -1 : 1 };
    });
    const typed = () => { const n = apply(); global.clearTimeout(typed.t); typed.t = global.setTimeout(() => UI.announce(t('tableFound', el, { count: n }), el), 600); };
    if (field) field.addEventListener('input', typed);
    const me = {
      sort: (name, way) => { const i = typeof name === 'number' ? name : heads.findIndex((_h, n) => key(n) === name); if (i >= 0) sort(i, way === 'desc' ? -1 : 1); },
      // After rows were added or changed.
      update: apply,
      show(name, on) { if (on) hidden.delete(name); else hidden.add(name); apply(); save(); },
      // For UIComponents.menu: which columns show.
      columns: () => heads.map((h, i) => ({ label: key(i), checked: !hidden.has(key(i)), stay: true, disabled: h.dataset.always !== undefined, run: (on) => me.show(key(i), on) })),
      destroy() { if (field) field.removeEventListener('input', typed); global.clearTimeout(typed.t); tables.delete(el); }
    };
    tables.set(el, me);
    apply();
    return me;
  }

  UI.sortable = sortable;
  UI.sortable.sums = { slot, runsAcross, beside, compare };
  UI.table = table;
  UI.wire('[data-ui-sortable]', (el) => { if (!lists.has(el)) sortable(el, { handle: el.dataset.uiSortable === 'handle' ? '.ui-sort__handle' : '', group: el.dataset.group || '' }); });
  UI.wire('table[data-ui-table]', (el) => table(el));
  UI.part('lists', /*@version*/'2.5.0', true);
})(window);
