/* GENERATED part ui-picker.js: ThemeForge 2.5.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: a8aacdc744280b90 */
/* ui-picker.js: the bar to pick a character, a voice, a model or an account with
   (optional part of ThemeForge; needs ui-components.js, ui-layers.js, ui-menus.js and
   ui-lists.js). Directions: docs/parts/picker.md

     const bar = UIComponents.picker(host, { items: [{ id: 'ada', name: 'Ada', image: '/ada.webp', status: 'live' }], value: 'ada', onPick: open });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.pick || !UI.sortable) { global.console.error('ui-picker.js needs ui-components.js, ui-layers.js, ui-menus.js and ui-lists.js of the same release before it'); return; }
  if (UI.picker) return;
  const doc = global.document;
  const { node, t } = UI;
  const pickers = new WeakMap();
  const TONES = 6;

  // The same name always gets the same tone.
  const tone = (text) => [...String(text)].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % TONES;
  function letters(name) {
    const words = String(name).trim().split(/\s+/).filter(Boolean);
    const first = (w) => { try { return [...new Intl.Segmenter().segment(w)][0].segment; } catch (e) { return [...w][0]; } };
    return words.length ? (first(words[0]) + (words.length > 1 ? first(words[words.length - 1]) : '')).toLocaleUpperCase() : '?';
  }

  // The face of one item: picture, emoji, or the letters of its name on a tone of its own.
  function face(item, className) {
    const tile = () => node('span', { class: className + ' ui-face', 'data-ui-tone': String(tone(item.id || item.name)), 'aria-hidden': 'true', text: item.emoji || letters(item.name) });
    if (!item.image || !UI.safeUrl(item.image)) return tile();
    const img = node('img', { class: className, src: item.image, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' });
    img.addEventListener('error', () => img.replaceWith(tile()), { once: true });
    return img;
  }

  // Items with `fixed` keep their place; the others fill the places between them in the order given.
  const around = (list, moved) => { let n = 0; return list.map((i) => (i.fixed ? i : moved[n++])); };
  // Items of one group side by side, the groups in the order given or in the order their first item has.
  const groupOf = (i) => String(i.group || '');
  const grouped = (list, names = [...new Set(list.map(groupOf))]) => list.slice().sort((a, b) => names.indexOf(groupOf(a)) - names.indexOf(groupOf(b)));
  // The item's own data-* attributes: plain values only, and none that the picker itself needs.
  const extras = (data) => Object.entries(data && typeof data === 'object' ? data : {}).filter(([k, v]) => k && /^(string|number|boolean)$/.test(typeof v));
  let made = 0;

  /* picker(host, { items, value, label, size, orientation, groups, face, dot, order, tab, search, add, addTile, addGroup, addLabel, menu, recent, name, onPick, onOrder })
     item: { id, name, image, emoji, status, statusText, badge, group, note, disabled, ariaLabel, style, className, data, fixed } */
  function picker(host, options = {}) {
    if (pickers.has(host)) return pickers.get(host);
    const o = Object.assign({ items: [], search: 'auto', recent: 6 }, options);
    let items = o.items.slice(), value = o.value === undefined ? null : o.value, sorter = null, way = 'horizontal';
    const store = o.name ? UI.keep('ui-picker:' + o.name) : null;
    const memory = Object.assign({ recent: [], order: [] }, store && store.get());
    if (o.order === 'keep') { const place = (i) => { const n = memory.order.indexOf(String(i.id)); return n < 0 ? 1e6 : n; }; items = around(items, items.filter((i) => !i.fixed).map((i, n) => [i, n]).sort((a, b) => place(a[0]) - place(b[0]) || a[1] - b[1]).map((x) => x[0])); }
    // groups: true, or the headings in their order, which also stand with nothing in them.
    const listed = Array.isArray(o.groups) ? o.groups.map(String) : [];
    const home = () => (o.groups && o.add && o.addTile && o.addGroup ? String(o.addGroup) : '');       // the group of the add tile
    const names = () => [...new Set(listed.concat(items.map(groupOf), home() || []))];
    const shown = () => (o.groups ? grouped(items, names()) : items);
    // The app's own face, where it draws one; otherwise picture, emoji or letters.
    const faceOf = (item, className) => { const own = o.face && o.face(item); return own ? node('span', { class: className + ' ui-picker__own', 'aria-hidden': 'true' }, own) : face(item, className); };
    const row = node('div', { class: 'ui-picker__row', role: 'group', 'data-ui-roving': true });
    const more = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-picker__more', type: 'button', 'aria-haspopup': 'dialog', on: { click: () => search() } }, UI.icon('search'));
    const tile = o.add && o.addTile ? node('button', { class: 'ui-picker__tile', type: 'button', on: { click: (e) => o.add(e) } }, node('span', { class: 'ui-picker__pic' }, UI.icon('plus')), node('span', { class: 'ui-picker__name' })) : null;
    const plus = o.add && !tile ? node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-picker__add', type: 'button', on: { click: (e) => o.add(e) } }, UI.icon('plus')) : null;
    if (o.tab === 'each') row.removeAttribute('data-ui-roving');
    host.classList.add('ui-picker');
    if (o.size) host.setAttribute('data-ui-size', o.size);
    host.replaceChildren(row, more, ...(plus ? [plus] : []));
    const words = () => {
      row.setAttribute('aria-label', o.label || t('pickerLabel', host));
      more.setAttribute('aria-label', t('pickerSearch', host)); more.title = t('pickerSearch', host);
      if (plus) { plus.setAttribute('aria-label', o.addLabel || t('pickerAdd', host)); plus.title = plus.getAttribute('aria-label'); }
      if (tile) tile.lastChild.textContent = o.addLabel || t('pickerAdd', host);
    };
    const nodes = new Map(), heads = new Map();
    function make(item, id) {
      const data = extras(item.data), own = o.dot && o.dot(item);
      const dot = own ? node('i', { class: 'ui-picker__dot ui-picker__dot--own', 'aria-hidden': 'true' }, own) : item.status && node('i', { class: 'ui-dot ui-dot--' + item.status + ' ui-picker__dot', 'aria-hidden': 'true' });
      const el = node('button', { class: 'ui-picker__item' + (item.className ? ' ' + item.className : ''), type: 'button', 'aria-label': item.ariaLabel || null, style: item.style || null, 'data-id': id, 'data-name': item.name, 'data-ui-fixed': item.fixed ? true : null, 'aria-disabled': item.disabled ? 'true' : null, title: item.note || item.name },
        node('span', { class: 'ui-picker__pic' }, faceOf(item, 'ui-picker__face'), dot, item.badge && node('span', { class: 'ui-picker__badge', text: String(item.badge) })),
        node('span', { class: 'ui-picker__name', text: item.name }),
        item.statusText && node('span', { class: 'ui-visually-hidden', text: item.statusText }));
      data.forEach(([k, v]) => { const name = 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()); try { if (!el.hasAttribute(name) && name !== 'data-ui-fixed') el.setAttribute(name, String(v)); } catch (e) { if (e.name !== 'InvalidCharacterError') throw e; } });
      el.addEventListener('click', () => { const now = items.find((x) => String(x.id) === id); if (now && !now.disabled) choose(now.id, true); });
      return el;
    }
    // Only the picker's own elements move, and only when their order is wrong: what the app put into the row stays where it is.
    function lay(want) {
      const mine = new Set(want);
      let before = null;
      want.forEach((el) => {
        let next = before ? before.nextElementSibling : row.firstElementChild;
        while (next && !mine.has(next)) next = next.nextElementSibling;
        if (next !== el) { if (before) before.after(el); else if (next) next.before(el); else row.append(el); }
        before = el;
      });
    }
    function draw() {
      const focus = row.contains(doc.activeElement) ? doc.activeElement.dataset.id : null;
      const list = shown(), live = new Set(list.map((i) => String(i.id)));
      nodes.forEach((n, id) => { if (!live.has(id)) { n.el.remove(); nodes.delete(id); } });
      const want = [], groups = new Set(), own = home(), first = o.addTile === 'start';
      const head = (group) => {
        if (!heads.has(group)) heads.set(group, node('span', { class: 'ui-picker__group', role: 'heading', 'aria-level': '3', id: 'ui-picker-group-' + (++made), text: group }));
        groups.add(group); want.push(heads.get(group));
      };
      const put = (item, group) => {
        const id = String(item.id), look = JSON.stringify([item.name, item.image, item.emoji, item.status, item.statusText, item.badge, item.disabled, item.className, item.fixed, extras(item.data), item.ariaLabel, item.style]);
        let n = nodes.get(id);
        // A face or a dot of the app can show anything of the item, so another object for it is drawn again.
        if (!n || n.look !== look || ((o.face || o.dot) && n.item !== item)) {
          const el = make(item, id);
          el.tabIndex = n ? n.el.tabIndex : -1;                     // the one stop for Tab stays the only one, also while the focus is in the bar
          if (n) n.el.replaceWith(el);
          n = { el, look, item }; nodes.set(id, n);
        }
        n.el.setAttribute('aria-pressed', String(String(value) === id));
        if (group) n.el.setAttribute('aria-describedby', heads.get(group).id); else n.el.removeAttribute('aria-describedby');
        want.push(n.el);
      };
      (o.groups ? names() : ['']).forEach((group) => {
        const members = o.groups ? list.filter((i) => groupOf(i) === group) : list;
        if (group && (members.length || listed.includes(group) || group === own)) head(group);
        if (own && group === own && first) want.push(tile);
        members.forEach((item) => put(item, group));
        if (own && group === own && !first) want.push(tile);
      });
      heads.forEach((el, group) => { if (!groups.has(group)) { el.remove(); heads.delete(group); } });
      if (tile && !own) { if (first) want.unshift(tile); else want.push(tile); }
      lay(want);
      more.hidden = o.search === false || (o.search === 'auto' && items.length < 8);
      if (focus && nodes.has(focus)) nodes.get(focus).el.focus({ preventScroll: true });
      if (o.tab === 'each') { nodes.forEach((n) => { n.el.tabIndex = 0; }); if (tile) tile.tabIndex = 0; return; }
      // One stop for Tab, on what is picked; core moves it with the arrows.
      const tab = nodes.get(String(value)) || nodes.get(String(list[0] && list[0].id));
      if (!row.contains(doc.activeElement)) { nodes.forEach((n) => { n.el.tabIndex = n === tab ? 0 : -1; }); if (tile) tile.tabIndex = tab ? -1 : 0; }
    }
    // The chosen one into view, by scrolling the bar itself and nothing around it.
    function reveal(smooth) {
      const n = nodes.get(String(value));
      if (!n || !row.clientWidth) return;
      const r = n.el.getBoundingClientRect(), box = row.getBoundingClientRect();
      const by = (from, to, low, high) => (from < low + 24 || to > high - 24 ? (from + to) / 2 - (low + high) / 2 : 0);
      const left = row.scrollWidth > row.clientWidth ? by(r.left, r.right, box.left, box.right) : 0;
      const top = row.scrollHeight > row.clientHeight ? by(r.top, r.bottom, box.top, box.bottom) : 0;
      if (left || top) row.scrollBy({ left, top, behavior: smooth && !UI.reducedMotion() ? 'smooth' : 'auto' });
    }
    function lie(next) {
      way = next === 'vertical' || next === 'grid' ? next : 'horizontal';
      if (way === 'horizontal') host.removeAttribute('data-ui-orientation'); else host.setAttribute('data-ui-orientation', way);
    }
    function choose(id, byHand) {
      if (id === null || id === undefined) { value = null; draw(); return; }          // nothing chosen
      const item = items.find((i) => String(i.id) === String(id));
      if (!item) return;
      const before = value;
      value = item.id;
      memory.recent = [String(id)].concat(memory.recent.filter((x) => x !== String(id))).slice(0, 20);
      if (store) store.set(memory);
      draw(); reveal(true);
      if (byHand && o.onPick) o.onPick(item, before);
      if (byHand) host.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: { id: item.id, item } }));
    }
    // Everything there is, to search: what was used last first, then the groups.
    async function search() {
      const recent = memory.recent.map((id) => items.find((i) => String(i.id) === id)).filter((i) => i && String(i.id) !== String(value)).slice(0, o.recent);
      const line = (i, group) => ({ id: i.id, value: i.id, label: i.name, hint: i.note || i.statusText || '', group, picture: () => faceOf(i, 'ui-picker__small'), disabled: i.disabled });
      const list = (recent.length && items.length > 8 ? recent.map((i) => line(i, t('recent', host))) : []).concat(items.map((i) => line(i, i.group || '')));
      const got = await UI.pick({ label: o.label || t('pickerLabel', host), placeholder: t('pickerSearch', host), items: list, value });
      if (got) choose(got.value, true);
    }
    if (o.order) {
      sorter = UI.sortable(row, { items: '.ui-picker__item:not([data-ui-fixed])', id: (el) => el.dataset.id, name: (el) => el.dataset.name, onChange: (e) => {
        const was = shown(), moved = e.order.map((id) => was.find((i) => String(i.id) === id)).filter(Boolean);
        // An item dragged into another group goes back to its own; the groups keep their order.
        items = around(was, moved);
        if (o.groups) items = grouped(items, names());
        memory.order = items.map((i) => String(i.id));
        if (store) store.set(memory);
        draw();
        if (o.onOrder) o.onOrder(items.map((i) => i.id));
      } });
    }
    let stopMenu = null;
    if (o.menu) stopMenu = UI.contextMenu(row, (e, target) => { const el = target.closest('.ui-picker__item'), item = el && items.find((i) => String(i.id) === el.dataset.id); return item ? o.menu(item) : null; });
    // A wheel that only goes up and down still moves the row.
    const wheel = (e) => { if (way !== 'horizontal' || e.deltaX || e.ctrlKey || row.scrollWidth <= row.clientWidth) return; const was = row.scrollLeft; row.scrollLeft += (e.deltaMode ? e.deltaY * 24 : e.deltaY) * (global.getComputedStyle(row).direction === 'rtl' ? -1 : 1); if (row.scrollLeft !== was) e.preventDefault(); };
    row.addEventListener('wheel', wheel, { passive: false });
    // In a grid the arrows up and down go a row; core's, one item, stay for the rest. With tab: 'each' core has no
    // part in the row, so every arrow, Home and End are moved here.
    row.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const all = [...row.querySelectorAll('.ui-picker__item, .ui-picker__tile')], i = all.indexOf(e.target);
      if (i < 0) return;
      let to = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? UI.sortable.sums.beside(all, e.target, e.key === 'ArrowDown' ? 1 : -1) : undefined;
      if (to === undefined) {
        if (o.tab !== 'each') return;
        const rtl = global.getComputedStyle(row).direction === 'rtl';
        const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
        to = step ? all[(i + step + all.length) % all.length] : e.key === 'Home' ? all[0] : e.key === 'End' ? all[all.length - 1] : undefined;
        if (to === undefined) return;
      }
      e.preventDefault();
      if (to) to.focus();
    });
    doc.addEventListener('ui-strings', words);
    lie(o.orientation); words(); draw();
    global.requestAnimationFrame(() => reveal(false));
    // A bar in a drawer or a tab that was closed has no size yet: the chosen one is brought into view when it gets one.
    let sized = false;
    const watch = global.ResizeObserver ? new global.ResizeObserver(() => { const now = !!row.clientWidth; if (now && !sized) reveal(false); sized = now; }) : null;
    if (watch) watch.observe(row);
    const me = {
      get value() { return value; }, set value(id) { choose(id, false); },
      get items() { return items.slice(); }, set items(list) { items = list.slice(); draw(); },
      get orientation() { return way; }, set orientation(next) { lie(next); reveal(false); },
      update(id, change) { items = items.map((i) => (String(i.id) === String(id) ? Object.assign({}, i, change) : i)); draw(); },
      next(by = 1) { const usable = shown().filter((i) => !i.disabled); if (!usable.length) return; const n = usable.findIndex((i) => String(i.id) === String(value)); choose(usable[((n < 0 && by < 0 ? 0 : n) + by + usable.length) % usable.length].id, true); },
      search,
      destroy() { if (watch) watch.disconnect(); if (sorter) sorter.destroy(); if (stopMenu) stopMenu(); row.removeEventListener('wheel', wheel); doc.removeEventListener('ui-strings', words); host.replaceChildren(); host.classList.remove('ui-picker'); pickers.delete(host); }
    };
    pickers.set(host, me);
    return me;
  }

  UI.picker = picker;
  UI.picker.face = face;
  UI.picker.sums = { letters, tone };
  UI.part('picker', /*@version*/'2.5.0', true);
})(window);
