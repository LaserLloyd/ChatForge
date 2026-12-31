/* GENERATED part ui-menus.js: ThemeForge 2.6.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 284f2daf28f6c39f */
/* ui-menus.js: menus made from a list, right-click menus, a searchable command palette and
   keyboard shortcuts (optional part of ThemeForge; needs ui-components.js).
   Directions: docs/parts/menus.md

     UIComponents.menu([{ label: 'Rename', icon: 'pencil', run: rename }, '-', { label: 'Delete', danger: true, run: remove }], { at: button });
     UIComponents.commands.add({ id: 'new', label: 'New note', keys: 'mod+shift+n', run: newNote });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-menus.js needs ui-components.js of the same release before it'); return; }
  if (UI.menu) return;
  const doc = global.document;
  const { node, t, keep } = UI;
  const MAC = /Mac|iPhone|iPad/.test(global.navigator.platform || '');
  const LONG_PRESS = 500;            // ms a finger rests before it means "more"
  const RECENT = 5;

  // A menu or box opened while a modal dialog is up has to live inside that dialog.
  function hostOf(at) {
    const near = at && at.closest && at.closest('dialog[open]');
    if (near) return near;
    const modal = [...doc.querySelectorAll('dialog[open]')].filter((d) => { try { return d.matches(':modal'); } catch (e) { return true; } });
    return modal[modal.length - 1] || doc.body;
  }

  /* ---- Menus from a list ----------------------------------------------------
     item: { label, icon, lead, tail, keys, hint, run, href, danger, disabled, checked, radio, items, id, className } | '-' | { heading } */

  let current = null;                // the one menu open now
  let again = null;                  // the button of a menu that this very press is closing

  function row(item, close, drill) {
    if (item === '-') return node('hr', { class: 'ui-menu__separator' });
    if (item.heading) return node('div', { class: 'ui-menu__label', text: item.heading });
    const off = !!item.disabled;
    const link = item.href && !off && UI.safeUrl(item.href);
    const el = node(link ? 'a' : 'button', {
      class: 'ui-menu__item' + (item.danger ? ' ui-menu__item--danger' : '') + (item.className ? ' ' + item.className : ''), id: item.id || null,
      role: item.radio ? 'menuitemradio' : item.checked === undefined ? 'menuitem' : 'menuitemcheckbox',
      'aria-checked': item.radio || item.checked !== undefined ? String(!!item.checked) : null,
      'aria-disabled': off ? 'true' : null, 'aria-haspopup': item.items ? 'menu' : null,
      type: link ? null : 'button', href: link ? item.href : null, download: link && item.download ? (item.download === true ? '' : item.download) : null, title: item.title || null, tabindex: -1, 'data-ui-keep-open': item.items || item.stay ? '' : null
    },
    // An icon by its name, or the app's own small picture.
    item.icon && (typeof item.icon === 'string' ? UI.icon(item.icon) : item.icon.nodeType ? item.icon.cloneNode(true) : null),
    item.lead && node('span', { class: 'ui-menu__lead' }, item.lead),
    node('span', { class: 'ui-menu__text' }, item.label, item.hint && node('span', { class: 'ui-menu__hint', text: item.hint })),
    item.tail && node('span', { class: 'ui-menu__tail' }, item.tail),
    item.badge !== undefined && item.badge !== null && item.badge !== '' && node('span', { class: 'ui-badge ui-menu__badge', text: String(item.badge) }),
    item.keys && node('kbd', { class: 'ui-kbd ui-menu__keys', text: show(item.keys) }),
    item.items && UI.icon('chevron-right', { className: 'ui-menu__more' }));
    // A key that makes no attribute name (empty, a space, '=', '>') is left out: it must not cost the whole menu.
    if (item.data) Object.keys(item.data).filter(Boolean).forEach((k) => {
      try { el.setAttribute('data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), String(item.data[k])); } catch (e) { if (e.name !== 'InvalidCharacterError') throw e; }
    });
    if (item.radio) el.uiItem = item;
    el.addEventListener('click', (e) => {
      if (off) { e.preventDefault(); return; }
      if (item.items) { drill(item); return; }
      if (item.stay) {
        // A choice of one: the radio rows that stand together with it are its group.
        if (item.radio) {
          const group = [el];
          for (const way of ['previousElementSibling', 'nextElementSibling']) for (let n = el[way]; n && n.uiItem; n = n[way]) group.push(n);
          group.forEach((n) => { n.uiItem.checked = n === el; n.setAttribute('aria-checked', String(n === el)); });
          if (item.run) item.run(true);
          return;
        }
        // A tick that stays open shows its new state at once; run gets it.
        if (item.checked !== undefined) { item.checked = !item.checked; el.setAttribute('aria-checked', String(item.checked)); }
        if (item.run) item.run(item.checked === undefined ? e : item.checked);
        return;
      }
      close(link && !item.download && !(e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) ? { e, link: el.href } : undefined);
      if (item.run) item.run(e);
    });
    return el;
  }

  function place(pop, at, side) {
    // What can be seen: a phone's keyboard or a zoom leaves less than the window has.
    const st = pop.style, seen = global.visualViewport, x0 = seen ? Math.max(0, seen.offsetLeft) : 0, y0 = seen ? Math.max(0, seen.offsetTop) : 0;
    const vw = Math.min(doc.documentElement.clientWidth, seen ? x0 + seen.width : Infinity), vh = Math.min(doc.documentElement.clientHeight, seen ? y0 + seen.height : Infinity);
    st.left = '0px'; st.top = '0px';
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const box = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y };
    const rtl = global.getComputedStyle(pop).direction === 'rtl', gap = at.getBoundingClientRect ? 6 : 0;
    let x = rtl ? box.right - w : box.left;
    if (x + w > vw - 8) x = at.getBoundingClientRect ? box.right - w : box.left - w;
    let y = box.bottom + gap;
    if (y + h > vh - 8 && box.top - gap - h >= y0 + 8) y = box.top - gap - h;
    // Beside `at`, tops level: the side asked for, else the other, else below or above as ever.
    if (side === 'start' || side === 'end') {
      const before = box.left - gap - w, after = box.right + gap, left = (side === 'start') !== rtl;
      const free = (left ? [before, after] : [after, before]).find((v) => v >= x0 + 8 && v + w <= vw - 8);
      if (free !== undefined) { x = free; y = box.top; }
    }
    st.left = Math.max(x0 + 8, Math.min(x, vw - w - 8)) + 'px';
    st.top = Math.max(y0 + 8, Math.min(y, vh - h - 8)) + 'px';
  }

  // A sheet stands at the bottom of what can be seen, so a phone's keyboard does not cover it. Some of the page stays free above it.
  function stand(pop) {
    const st = pop.style, seen = global.visualViewport, root = doc.documentElement;
    const x = seen ? seen.offsetLeft : 0, y = seen ? seen.offsetTop : 0, w = seen ? seen.width : root.clientWidth, h = seen ? seen.height : root.clientHeight;
    st.left = x + 'px'; st.width = w + 'px'; st.maxHeight = Math.max(96, h - 56) + 'px'; st.top = '0px';
    st.top = y + h - pop.offsetHeight + 'px';
  }
  const phone = () => global.matchMedia('(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 499px)').matches;

  /* Is any of it on the screen? Not when it was scrolled out of the window or out of a box that scrolls. */
  function onScreen(el) {
    const b = el.getBoundingClientRect(); let l = Math.max(0, b.left), t = Math.max(0, b.top), r = Math.min(global.innerWidth, b.right), u = Math.min(global.innerHeight, b.bottom);
    let free = false;                    // placed by a box further out: what lies between does not cut it off
    for (let n = el; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) {
      const s = global.getComputedStyle(n), out = free; if (s.position === 'absolute') free = true; else if (s.position !== 'static') free = false;
      if (n !== el && !(out && s.position === 'static') && /auto|scroll|hidden|clip/.test(s.overflowX + s.overflowY)) { const c = n.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); u = Math.min(u, c.bottom); }
      if (s.position === 'fixed') break;
    }
    return r > l && u > t;
  }

  const tell = (open, me) => doc.dispatchEvent(new CustomEvent('ui-menu', { detail: { open, menu: me } }));

  // menu(items, { at, side, sheet, label, id, className, onClose }): `at` is a button or { x, y }. Returns { node, close }.
  function menu(items, options = {}) {
    const at = options.at || { x: 8, y: 8 };
    const anchor = at.getBoundingClientRect ? at : null;
    const shut = anchor && again === anchor;
    if (current) current.close();
    if (shut) { again = null; return { node: null, close() {} }; }
    const before = doc.activeElement;
    // A sheet does not hang on its button, and closes by the handlers here.
    const sheet = options.sheet === true || (options.sheet === 'phone' && phone());
    const name = options.label || t('menu');
    const pop = node('div', { class: 'ui-menu ui-menu--made' + (sheet ? ' ui-menu--sheet' : '') + (options.className ? ' ' + options.className : ''), id: options.id || null, popover: anchor && !sheet ? 'auto' : 'manual', role: 'menu', 'aria-label': name });
    const put = () => (sheet ? stand(pop) : place(pop, at, options.side));
    let release = null, left = false;              // takes the sheet's Back entry off; whether a link was followed out of it
    // What dims the page behind a sheet: a popover's own ::backdrop lets every press through. It closes on the click,
    // so that nothing under it gets one.
    const dim = sheet ? node('div', { class: 'ui-menu__dim', popover: 'manual', 'aria-hidden': 'true', on: { mousedown: (e) => e.preventDefault(), click: (e) => { e.stopPropagation(); close(); } } }) : null;
    const me = { node: pop, close };
    let done = false, inside = false;
    // The menu goes first, so that what an item opens can take the focus. `went` is a followed link.
    function close(went) {
      if (done) return;
      done = true;
      if (current === me) current = null;
      const held = pop.contains(doc.activeElement) || doc.activeElement === doc.body;
      stopListening();
      pop.remove();
      if (dim) dim.remove();
      if (release) {
        const off = release; release = null;
        // Going back now would call a navigation off. So afterwards, and only when the page stays (a router, or a #). Where
        // the address turns out to be a download, the entry is still there: then Back steps over it.
        if (went && /^https?:/i.test(went.link || '')) global.setTimeout(() => { if (went.e.defaultPrevented || went.link.split('#')[0] === global.location.href.split('#')[0]) off(); else left = true; }, 0);
        else off();
      }
      if (anchor && anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'false');
      if (held && before && before.isConnected) before.focus({ preventScroll: true });
      tell(false, me);
      if (options.onClose) options.onClose();
    }
    const fill = (list, trail) => {
      inside = !!trail;
      let head = null, words = '';
      if (trail) {
        head = row({ label: trail.label === undefined || trail.label === null ? trail.title : trail.label, icon: 'chevron-left', stay: true, run: () => { fill(trail.list, trail.up); focusOn(trail.at); if (sheet || options.side) put(); } }, close);
        words = head.textContent.trim() || trail.title || name;
        head.classList.add('ui-menu__back');
        head.setAttribute('aria-label', t('back', anchor) + ': ' + words);
      }
      // The menu is named after the level it shows.
      pop.setAttribute('aria-label', trail ? words : name);
      pop.replaceChildren(...(head ? [head, row('-')] : []),
        ...list.filter(Boolean).map((item) => row(item, close, (sub) => {
          fill(sub.items, { label: sub.label, title: sub.title, list, up: trail, at: list.filter(Boolean).indexOf(item) + (trail ? 2 : 0) });
          focusOn(2);
          put();
        })));
      pop.scrollTop = 0;
    };
    const focusOn = (i) => { const el = pop.children[i]; if (el && el.focus) el.focus(); };
    const outside = (e) => { if (!pop.contains(e.target)) close(); };
    // Something on the page scrolled. A menu at the pointer goes, unless it was the last of a scroll that was still running
    // as it opened; one with a button follows it (below), and goes when there is none any more.
    const opened = Date.now();
    const slid = (e) => { if (!pop.contains(e.target) && (anchor ? !anchor.isConnected || !anchor.getClientRects().length : Date.now() - opened >= 350)) close(); };
    // Another size, as when a phone puts its keyboard away or is turned: the menu only goes when its button is gone.
    const sized = () => {
      if (!sheet && anchor && (!anchor.isConnected || (anchor.checkVisibility && !anchor.checkVisibility()))) { close(); return; }
      put(); home = anchor && anchor.getBoundingClientRect();
    };
    // The button can move with no word to anybody: the page lays itself out after the window did, a reply grows above it. So
    // while the menu is open it is looked at with each drawing. A button that is hidden meanwhile (shown on hover only) has no
    // place to follow; one that was scrolled out of sight takes the menu with it.
    let home = anchor && anchor.getBoundingClientRect(), look = 0;
    const follow = () => {
      look = global.requestAnimationFrame(follow);
      if (!anchor.isConnected) { close(); return; }
      if (!anchor.getClientRects().length) return;
      const b = anchor.getBoundingClientRect(); if (Math.abs(b.top - home.top) < .5 && Math.abs(b.left - home.left) < .5 && Math.abs(b.right - home.right) < .5 && Math.abs(b.bottom - home.bottom) < .5) return;
      home = b; if (onScreen(anchor)) put(); else close();
    };
    // A menu at the pointer opens while the button or the finger is still down, on some systems. The browser would
    // take the release for a press outside and close it, so there only a new press outside closes it.
    const press = (e) => {
      if (anchor && anchor.contains(e.target)) {
        // The press closes the menu, and the click that follows is not for opening it anew.
        again = anchor;
        const over = (ms) => () => global.setTimeout(() => { again = null; }, ms);
        doc.addEventListener('click', over(0), { capture: true, once: true }); doc.addEventListener('pointerup', over(400), { capture: true, once: true });
      }
      else { again = null; if (!anchor) outside(e); }
    };
    const esc = (e) => { if ((!anchor || sheet) && e.key === 'Escape' && !pop.contains(e.target)) { e.preventDefault(); e.stopPropagation(); close(); } };
    const eye = global.visualViewport;
    const stopListening = () => { global.cancelAnimationFrame(look); if (eye) ['resize', 'scroll'].forEach((type) => eye.removeEventListener(type, sized)); global.removeEventListener('resize', sized); doc.removeEventListener('scroll', slid, true); doc.removeEventListener('pointerdown', press, true); doc.removeEventListener('keydown', esc, true); };
    fill(items);
    pop.addEventListener('keydown', (e) => {
      const rtl = global.getComputedStyle(pop).direction === 'rtl';
      if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') && doc.activeElement.getAttribute('aria-haspopup')) { e.preventDefault(); doc.activeElement.click(); }
      else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') && inside) { e.preventDefault(); pop.firstElementChild.click(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      // Tab goes on from the button: the menu closes first, and the browser moves the focus from there.
      else if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        close();
        const back = anchor || before;
        if (back && back.isConnected) back.focus({ preventScroll: true });
      }
    });
    pop.addEventListener('toggle', (e) => { if (e.newState === 'closed') close(); });
    pop.style.right = 'auto'; pop.style.bottom = 'auto'; pop.style.left = '0px'; pop.style.top = '0px';
    const host = hostOf(anchor || before);
    if (dim) { host.append(dim); if (dim.showPopover) dim.showPopover(); }
    host.append(pop);
    current = me;
    if (pop.showPopover) pop.showPopover();
    put();
    if (sheet && UI.back) release = UI.back(() => { release = null; if (left) global.history.back(); else close(); });
    if (anchor && anchor.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded', 'true');
    // Core focuses the first item when the browser says the menu is open; this is for the ones that never say.
    const first = [...pop.children].find((n) => n.matches('.ui-menu__item'));
    if (first) first.focus({ preventScroll: true });
    global.addEventListener('resize', sized); if (eye) ['resize', 'scroll'].forEach((type) => eye.addEventListener(type, sized));
    if (!sheet) {
      if (anchor && !done) look = global.requestAnimationFrame(follow);
      doc.addEventListener('scroll', slid, true);
      doc.addEventListener('pointerdown', press, true);
    }
    doc.addEventListener('keydown', esc, true);
    if (!done) tell(true, me);
    return me;
  }
  Object.defineProperty(menu, 'current', { get: () => current });

  /* contextMenu(target, items, { native, label, sheet }): right click, the menu key, Shift+F10, and a long
     press on touch. `items` is a list or (event, element) => list; nothing means the browser's
     own menu. Shift with the right button always gives the browser's own. */
  function contextMenu(target, items, options = {}) {
    const native = options.native === undefined ? 'input, textarea, select, [contenteditable]' : options.native;
    let press = 0, from = null, byKey = 0;
    const open = (e, at) => {
      if (native && e.target.closest && e.target.closest(native)) return false;
      const list = typeof items === 'function' ? items(e, e.target) : items;
      if (!list || !list.length) return false;
      menu(list, { at, label: options.label, sheet: options.sheet });
      return true;
    };
    const onMenu = (e) => {
      if (e.defaultPrevented || (e.shiftKey && !byKey)) return;
      global.clearTimeout(press);
      const focus = doc.activeElement;
      const at = byKey && target.contains(focus) ? focus : { x: e.clientX, y: e.clientY };
      if (open(e, at)) { e.preventDefault(); e.stopPropagation(); }
    };
    const onKey = (e) => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { byKey = 1; global.setTimeout(() => { byKey = 0; }, 300); } };
    // iPhones and iPads send no contextmenu event for a long press.
    const down = (e) => {
      global.clearTimeout(press);
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      from = { x: e.clientX, y: e.clientY };
      press = global.setTimeout(() => {
        if (current || !open(e, from)) return;
        const eat = (c) => { c.preventDefault(); c.stopPropagation(); };
        doc.addEventListener('click', eat, { capture: true, once: true });
        doc.addEventListener('pointerdown', () => doc.removeEventListener('click', eat, true), { capture: true, once: true });
      }, LONG_PRESS);
    };
    const move = (e) => { if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) global.clearTimeout(press); };
    const up = () => { global.clearTimeout(press); from = null; };
    const on = [['contextmenu', onMenu], ['keydown', onKey], ['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
    on.forEach(([type, fn]) => target.addEventListener(type, fn));
    return () => { up(); on.forEach(([type, fn]) => target.removeEventListener(type, fn)); };
  }

  /* ---- Shortcuts -------------------------------------------------------------
     'mod+k' is Command on a Mac and Ctrl elsewhere. 'g i' is one key after the other. */

  const NAMES = { ' ': 'space', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right', escape: 'esc', '+': 'plus' };
  const SYMBOL = { up: '↑', down: '↓', left: '←', right: '→', enter: '↵', plus: '+' };

  const chord = (text) => {
    const bits = text.toLowerCase().split('+').filter(Boolean);
    const last = bits.pop() || '';
    const mods = new Set(bits.map((b) => ({ cmd: 'meta', command: 'meta', control: 'ctrl', option: 'alt' }[b] || b)));
    if (mods.delete('mod')) mods.add(MAC ? 'meta' : 'ctrl');
    return ['ctrl', 'alt', 'shift', 'meta'].filter((m) => mods.has(m)).concat(NAMES[last] || last).join('+');
  };
  const normal = (keys) => keys.trim().split(/\s+/).map(chord).join(' ');

  // The chord a key event stands for, '' for a modifier alone.
  function pressed(e) {
    let key = (e.key || '').toLowerCase();
    if (!key || ['control', 'shift', 'alt', 'meta', 'altgraph', 'dead', 'process', 'unidentified'].includes(key)) return '';
    // With another alphabet, or Option on a Mac, the letter printed on the key still counts.
    if ((e.ctrlKey || e.metaKey || e.altKey) && !/^[\x21-\x7e]$/.test(key) && /^(Key|Digit)/.test(e.code || '')) key = e.code.replace(/^(Key|Digit)/, '').toLowerCase();
    key = NAMES[key] || key;
    const letter = key.length > 1 || /[a-z0-9]/.test(key);
    const graph = e.getModifierState && e.getModifierState('AltGraph');
    return [e.ctrlKey && !graph && 'ctrl', e.altKey && !graph && 'alt', e.shiftKey && letter && 'shift', e.metaKey && 'meta', key].filter(Boolean).join('+');
  }

  function show(keys) {
    const look = (c) => c.split('+').map((k) => (MAC && { ctrl: '⌃', alt: '⌥', shift: '⇧', meta: '⌘' }[k]) ||
      SYMBOL[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1))).join(MAC ? '' : '+');
    return normal(keys).split(' ').map(look).join(' ');
  }

  const commands = new Map();
  let waiting = '', waitTimer = 0;
  const allowed = (c) => !c.when || c.when();
  const typing = (el) => !!(el && el.closest && el.closest('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=range]), textarea, select, [contenteditable]:not([contenteditable="false"])'));

  function onKeydown(e) {
    if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;  // 229: a word being composed (Japanese and others)
    const now = pressed(e);
    if (!now) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    const busy = typing(e.composedPath ? e.composedPath()[0] : e.target);
    const tryKeys = waiting ? [waiting + ' ' + now, now] : [now];
    const list = [...commands.values()].filter((c) => c.keys && allowed(c) && (!plain || !busy || c.typing) && (c.over || !UI.layers.isOpen()));
    global.clearTimeout(waitTimer);
    waiting = '';
    for (const keys of tryKeys) {
      const hit = list.find((c) => c.keys.includes(keys));
      if (hit) {
        if (e.repeat && !hit.repeat) { e.preventDefault(); return; }
        e.preventDefault();
        run(hit);
        return;
      }
      if (list.some((c) => c.keys.some((k) => k.startsWith(keys + ' ')))) {
        waiting = keys;
        waitTimer = global.setTimeout(() => { waiting = ''; }, 1200);
        return;
      }
    }
  }
  global.addEventListener('keydown', onKeydown);

  function run(c) {
    const list = recent.get();
    recent.set([c.id, ...(Array.isArray(list) ? list : []).filter((id) => id !== c.id)].slice(0, RECENT));
    return c.run && c.run();
  }
  const recent = keep('ui-commands:v1');

  /* ---- A box to search and pick from ------------------------------------------
     pick({ label, placeholder, items, source, value }): a promise with the chosen item, or
     null. item: { id, label, hint, icon, group, keys, words, disabled }. source(query) may
     return more items, or a promise of them (a search on the server). A group is a heading, not a
     search key: its name counts only when nothing matches without it. */

  const fold = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function score(item, words, group) {
    const label = fold(item.label), all = label + ' ' + fold(item.hint) + ' ' + fold(item.words) + (group ? ' ' + fold(item.group) : '');
    let sum = 0;
    for (const w of words) {
      if (label.startsWith(w)) sum += 4;
      else if (label.split(/[\s/._-]+/).some((p) => p.startsWith(w))) sum += 3;
      else if (label.includes(w)) sum += 2;
      else if (all.includes(w)) sum += 1;
      else return -1;
    }
    return sum;
  }

  let picking = null;
  function pick(options = {}) {
    if (picking) picking.close();
    return new Promise((resolve) => {
      const id = 'ui-pick-' + Math.random().toString(36).slice(2, 8);
      const input = node('input', { class: 'ui-input ui-pick__field', type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': id, 'aria-autocomplete': 'list',
        autocomplete: 'off', spellcheck: 'false', 'aria-label': options.label || t('pickSearch'), placeholder: options.placeholder || t('pickSearch') });
      const list = node('div', { class: 'ui-pick__list', id, role: 'listbox', 'aria-label': options.label || t('pickSearch') });
      const close = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': t('close') }, UI.icon('x'));
      const box = node('dialog', { class: 'ui-dialog ui-dialog--center ui-pick', 'aria-label': options.label || t('pickSearch') },
        node('div', { class: 'ui-pick__top' }, UI.icon('search'), input, close), list);
      let shown = [], at = 0, asked = 0, more = [], waiting = false, answer = null;
      const finish = (item) => { answer = item; box.close(); };

      const draw = () => {
        const words = fold(input.value).split(/\s+/).filter(Boolean);
        const match = (group) => (options.items || []).map((item, i) => [score(item, words, group), i, item]).filter((x) => x[0] >= 0);
        let all = match(false);
        // Not while the source has still to answer: its real matches must not come after a heading's.
        if (!all.length && !more.length && !waiting) all = match(true);
        if (words.length) all.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
        shown = all.map((x) => x[2]).concat(more);
        // Groups stay together, in the order their first item has.
        const groups = new Map();
        shown.forEach((item) => { const g = item.under || item.group || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(item); });
        shown = [...groups.values()].flat();
        at = Math.max(0, words.length ? shown.findIndex((x) => !x.disabled) : shown.findIndex((x) => options.value !== undefined && x.id === options.value));
        let i = 0;
        list.replaceChildren(...[...groups].flatMap(([g, items]) => [
          g && node('div', { class: 'ui-menu__label', role: 'presentation', text: g }),
          ...items.map((item) => {
            const n = i++;
            return node('div', { class: 'ui-menu__item ui-pick__item', role: 'option', id: id + '-' + n, 'aria-disabled': item.disabled ? 'true' : null,
              'aria-current': options.value !== undefined && item.id === options.value ? 'true' : null,
              on: { click: () => { if (!item.disabled) finish(item); }, pointermove: () => { if (at !== n) mark(n); } } },
            item.picture ? item.picture() : item.icon && UI.icon(item.icon),
            node('span', { class: 'ui-menu__text' }, item.label, item.hint && node('span', { class: 'ui-menu__hint', text: item.hint })),
            item.keys && node('kbd', { class: 'ui-kbd ui-menu__keys', text: show(item.keys) }));
          })]).filter(Boolean));
        if (!shown.length) list.append(node('p', { class: 'ui-pick__none', text: waiting ? t('waitSearching') : t('pickNone', null, { query: input.value }) }));
        mark(at, true);
      };
      const mark = (n, scroll) => {
        at = n;
        [...list.querySelectorAll('[role=option]')].forEach((el, i) => el.setAttribute('aria-selected', String(i === n)));
        const el = list.querySelector('[aria-selected="true"]');
        if (el) { input.setAttribute('aria-activedescendant', el.id); if (scroll && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
      };
      const ask = () => {
        more = [];
        waiting = !!options.source;
        draw();
        if (!options.source) return;
        const mine = ++asked;
        const answered = (found) => {
          if (mine !== asked || !box.open) return;
          more = found || [];
          waiting = false;
          const keepAt = shown.length ? at : -1;
          draw();
          if (keepAt >= 0 && keepAt < shown.length) mark(keepAt, true);
        };
        new Promise((done) => done(options.source(input.value.trim()))).then(answered, (e) => { global.console.error('UIComponents.pick: source failed', e); answered([]); });
      };
      input.addEventListener('input', ask);
      box.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key];
        if (step && shown.length) {
          e.preventDefault();
          let n = Math.abs(step) === 1 ? (at + step + shown.length) % shown.length : Math.min(shown.length - 1, Math.max(0, at + step));
          for (let k = 0; k < shown.length && shown[n].disabled; k++) n = (n + (step > 0 ? 1 : -1) + shown.length) % shown.length;
          mark(n, true);
        } else if (e.key === 'Enter' && e.target === input) {
          e.preventDefault();
          if (shown[at] && !shown[at].disabled) finish(shown[at]);
        }
      });
      close.addEventListener('click', () => finish(null));
      box.addEventListener('click', (e) => { if (e.target === box) finish(null); });
      box.addEventListener('close', () => { if (picking === box) picking = null; box.remove(); resolve(answer); });
      hostOf(doc.activeElement).append(box);
      picking = box;
      box.showModal();
      input.focus();
      ask();
    });
  }

  /* ---- Commands ------------------------------------------------------------- */

  const visible = () => [...commands.values()].filter((c) => !c.hidden && allowed(c));
  // A command's words may be functions, asked when they are drawn: they follow the language by themselves.
  const said = (c, word) => (typeof c[word] === 'function' ? c[word]() : c[word]);

  const api = {
    // add({ id, label, group, icon, hint, keys, run, when, hidden, typing, over }): returns remove().
    add(command) {
      if (Array.isArray(command)) { const off = command.map(api.add); return () => off.forEach((fn) => fn()); }
      const c = Object.assign({}, command, { keys: command.keys ? [].concat(command.keys).map(normal) : null });
      if (!c.id) throw new Error('UIComponents.commands.add: an id is needed');
      const clash = c.keys && [...commands.values()].find((o) => o.id !== c.id && o.keys && !o.when && !c.when && o.keys.some((k) => c.keys.includes(k)));
      if (clash) global.console.warn('UIComponents.commands: ' + c.id + ' and ' + clash.id + ' use the same keys');
      commands.set(c.id, c);
      return () => { if (commands.get(c.id) === c) commands.delete(c.id); };
    },
    run(id) { const c = commands.get(id); return c && allowed(c) ? (run(c), true) : false; },
    list: () => visible().map((c) => ({ id: c.id, label: said(c, 'label'), group: said(c, 'group'), keys: c.keys ? c.keys.slice() : null })),
    // Other keys for a command, from the person's own settings; null takes them away.
    keys(id, keys) { const c = commands.get(id); if (!c) return false; c.keys = keys ? [].concat(keys).map(normal) : null; return true; },
    show,
    // The palette: every command, the last used first, and what `source` finds.
    // recent: false leaves the last used ones in their own groups, a number says how many stand first.
    async open(options = {}) {
      const most = options.recent === undefined || options.recent === true ? RECENT : Number(options.recent) || 0, last = (recent.get() || []);
      const list = visible().map((c) => ({ id: c.id, label: said(c, 'label'), hint: said(c, 'hint'), icon: c.icon, group: said(c, 'group'), keys: c.keys && c.keys[0], words: said(c, 'words'), command: c }));
      const first = last.map((id) => list.find((x) => x.id === id)).filter(Boolean).slice(0, most).map((x) => Object.assign({}, x, { under: t('recent') }));        // a heading only: it is still found by its own group
      const chosen = await pick(Object.assign({ label: t('commands'), placeholder: t('commandsHint') }, options,
        { items: first.concat(list.filter((x) => !first.some((f) => f.id === x.id))) }));
      if (!chosen) return null;
      if (chosen.command) run(chosen.command); else if (chosen.run) chosen.run();
      return chosen.id === undefined ? null : chosen.id;
    },
    // The sheet that lists every shortcut.
    help() {
      const groups = new Map();
      [...commands.values()].filter((c) => c.keys && c.label && allowed(c)).forEach((c) => { const g = said(c, 'group') || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); });
      const box = node('dialog', { class: 'ui-dialog ui-dialog--wide ui-keys', 'aria-label': t('shortcuts') },
        node('div', { class: 'ui-dialog__header' }, node('h2', { class: 'ui-dialog__title', text: t('shortcuts') }),
          node('button', { class: 'ui-dialog__close', type: 'button', 'aria-label': t('close') })),
        node('div', { class: 'ui-keys__groups' }, [...groups].map(([g, list]) => node('section', {}, g && node('h3', { class: 'ui-menu__label', text: g }),
          node('dl', { class: 'ui-keys__list' }, list.map((c) => [node('dt', { text: said(c, 'label') }), node('dd', {}, c.keys.map((k) => node('kbd', { class: 'ui-kbd', text: show(k) })))]))))));
      box.addEventListener('close', () => box.remove());
      box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
      hostOf(doc.activeElement).append(box);
      box.showModal();
      return box;
    },
    // The two everyone expects: Ctrl/Command+K for the palette, ? for the shortcuts.
    standard(options = {}) {
      return api.add([
        { id: 'ui-palette', label: () => t('commands'), keys: options.palette || 'mod+k', hidden: true, typing: true, run: () => api.open(options) },
        { id: 'ui-shortcuts', label: () => t('shortcuts'), keys: options.help || '?', icon: 'circle-question-mark', run: () => api.help() }]);
    },
    // field(button, { value, onChange }): press the button, then the keys to use. Escape keeps
    // the old ones, Backspace takes them away.
    field(button, options = {}) {
      let value = options.value ? normal(options.value) : '';
      let listening = false;
      const draw = () => { button.textContent = listening ? t('keysPress') : value ? show(value) : t('keysNone'); button.setAttribute('aria-pressed', String(listening)); };
      const stop = () => { listening = false; draw(); };
      const set = (keys) => { value = keys; stop(); if (options.onChange) options.onChange(value); };
      const onKey = (e) => {
        if (!listening) return;
        if (e.key === 'Tab') { stop(); return; }
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Escape') stop();
        else if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey && !e.metaKey) set('');
        else { const k = pressed(e); if (k) set(k); }
      };
      const onClick = () => { listening = !listening; draw(); };
      button.addEventListener('keydown', onKey);
      button.addEventListener('click', onClick);
      button.addEventListener('blur', stop);
      draw();
      return { get value() { return value; }, set(keys) { value = keys ? normal(keys) : ''; draw(); },
        destroy() { button.removeEventListener('keydown', onKey); button.removeEventListener('click', onClick); button.removeEventListener('blur', stop); } };
    }
  };

  UI.menu = menu;
  UI.contextMenu = contextMenu;
  UI.pick = pick;
  UI.pick.sums = { fold, score };
  UI.commands = api;
  UI.part('menus', /*@version*/'2.6.3', true);
})(window);
