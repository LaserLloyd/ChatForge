/* GENERATED part ui-select.js: ThemeForge 2.5.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 0a5c51a677f832a7 */
/* ui-select.js: a drop-down that looks like the app: search, pictures, several at once, free text,
   choices from a server (optional part of ThemeForge; needs ui-components.js and ui-layers.js).
   Directions: docs/parts/select.md

     <select class="ui-select" name="model" data-ui-select> … </select>
     UIComponents.select(field, { source: (query) => fetch('/api/people?q=' + query).then((r) => r.json()) });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.panel) { global.console.error('ui-select.js needs ui-components.js and ui-layers.js of the same release before it'); return; }
  if (UI.select) return;
  const doc = global.document;
  const { node, t } = UI;
  const FEW = 8;                     // a list this long gets a search field
  const BLOCK = 150;                 // rows drawn at once; scrolling draws more
  const fields = new WeakMap();
  const extra = new WeakMap();       // an <option> made here -> all its item says
  let made = 0;

  const fold = (s) => String(s === undefined || s === null ? '' : s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // How well an item fits what was typed: every word has to be in it somewhere; -1 is not at all.
  function score(item, words) {
    const label = fold(item.label), all = [label, fold(item.hint), fold(item.words), fold(item.group), fold(item.value)].join(' ');
    let sum = 0;
    for (const w of words) {
      if (!all.includes(w)) return -1;
      sum += label.startsWith(w) ? 4 : label.split(/[\s/._-]+/).some((p) => p.startsWith(w)) ? 3 : label.includes(w) ? 2 : 1;
    }
    return sum;
  }

  /* ---- Items and <option>s: the native field stays the one that knows ------------ */

  const plain = (item) => (item !== null && typeof item === 'object' ? Object.assign({}, item, { label: item.label === undefined ? String(item.value) : item.label }) : { value: item, label: String(item) });

  function itemOf(option) {
    const box = option.parentElement, group = box && box.tagName === 'OPTGROUP' ? box : null, d = option.dataset;
    return Object.assign({ hint: d.hint, icon: d.icon, image: d.image, badge: d.badge, words: d.words, group: group ? group.label : '' }, extra.get(option),
      { value: option.value, label: option.label || option.value, disabled: option.disabled || !!(group && group.disabled), option });
  }

  function optionOf(item) {
    const option = node('option', { value: item.value, label: item.label, text: item.label, disabled: item.disabled });
    extra.set(option, item);
    return option;
  }

  // The <option>s for a list of items, those of one group in an <optgroup>.
  function optionsOf(items) {
    const out = [], groups = new Map();
    items.forEach((item) => {
      if (!item.group) { out.push(optionOf(item)); return; }
      if (!groups.has(item.group)) { const box = node('optgroup', { label: item.group }); groups.set(item.group, box); out.push(box); }
      groups.get(item.group).append(optionOf(item));
    });
    return out;
  }

  function face(item) {
    if (item.picture) return item.picture(item);
    if (item.image && UI.safeUrl(item.image)) return node('img', { class: 'ui-combo__image', src: item.image, alt: '', loading: 'lazy', decoding: 'async' });
    if (item.icon) return item.icon.nodeType ? item.icon.cloneNode(true) : UI.icon(item.icon);
    return null;
  }

  // What names a field: its label, without the text of the controls inside it.
  function nameOf(native) {
    const label = native.labels && native.labels[0];
    if (native.hasAttribute('aria-labelledby')) return { by: native.getAttribute('aria-labelledby') };
    if (native.hasAttribute('aria-label') || !label) return { text: native.getAttribute('aria-label') || native.title || '' };
    const own = label.contains(native) ? label.querySelector('.ui-label') : label;
    if (own) { if (!own.id) own.id = 'ui-combo-label-' + (++made); return { by: own.id, text: own.textContent.trim() }; }
    return { text: [...label.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim() };
  }
  const spoken = (name) => name.text || (name.by || '').split(/\s+/).map((id) => { const n = doc.getElementById(id); return n ? n.textContent.trim() : ''; }).join(' ').trim();
  const named = (name) => (name.by ? { 'aria-labelledby': name.by } : { 'aria-label': name.text || t('pickerLabel') });

  /* select(native, { items, source, search, placeholder, clear, create, all, title })
     native: a <select>, one or `multiple`, or an <input>, where any text may be typed. */
  function select(native, options = {}) {
    if (fields.has(native)) return fields.get(native);
    const d = native.dataset;
    const flag = (name) => (options[name] !== undefined ? options[name] : d[name] === undefined ? undefined : d[name] !== 'false');
    const o = Object.assign({}, options, { search: flag('search'), clear: flag('clear'), create: flag('create'), all: flag('all') });
    const free = native.tagName === 'INPUT', many = !free && native.multiple;
    const chain = free && (native.list || null);
    const added = new Set();         // options that came from `source` or `create`, for as long as they are chosen
    let own = free && o.items ? o.items.map(plain) : null;

    /* ---- The field ---- */
    const value = node('span', { class: 'ui-combo__value' });
    const arrow = UI.icon('chevron-down', { className: 'ui-combo__arrow' });
    const small = native.classList.contains('ui-input--sm') ? ' ui-input--sm' : '';
    const field = free ? native : node('button', { class: many ? 'ui-combo__open' : 'ui-input ui-combo__field' + small, type: 'button', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }, value, arrow);
    const wipe = node('button', { class: 'ui-chip__remove ui-combo__clear', type: 'button', tabindex: -1, on: { click: clear } });
    const chips = many ? node('span', { class: 'ui-combo__chips' }) : null;
    const box = node('span', { class: 'ui-combo' + (many ? ' ui-combo--many' : free ? ' ui-combo--free' : '') });
    if (free) {
      native.before(box);
      const open1 = node('button', { class: 'ui-combo__drop', type: 'button', tabindex: -1, 'aria-label': t('pickerLabel', native), on: { mousedown: (e) => e.preventDefault(), click: () => { native.focus(); toggle(); } } }, arrow);
      box.append(native, wipe, open1);
      Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', autocomplete: 'off' }).forEach(([k, v]) => native.setAttribute(k, v));
      native.removeAttribute('list');
    } else {
      size();
      native.classList.add('ui-combo__native');
      native.tabIndex = -1;
      native.setAttribute('aria-hidden', 'true');
      box.append(...(many ? [chips, field, wipe] : [field, wipe]));
      native.after(box);
    }

    // As wide as the native field was: all of its place, or what its longest choice needs.
    function size() {
      const css = global.getComputedStyle(native), rect = native.getBoundingClientRect(), place = native.parentElement;
      if (native.style.width) { box.style.width = native.style.width; return; }
      const inner = rect.width && global.getComputedStyle(place);
      const full = rect.width ? rect.width >= place.clientWidth - parseFloat(inner.paddingLeft) - parseFloat(inner.paddingRight) - 2 : css.width !== 'auto';
      if (full || many) return;
      box.setAttribute('data-ui-fit', '');
      if (rect.width) box.style.minWidth = rect.width / 16 + 'rem';
    }

    const list0 = () => (own || (free ? (chain ? [...chain.options] : []).map(itemOf) : [...native.options].filter((x) => !x.hidden).map(itemOf)));
    const chosen = () => (free ? [] : [...native.selectedOptions].filter((x) => x.value !== '').map(itemOf));
    const blank = () => (free ? null : [...native.options].find((x) => x.value === ''));
    const isOff = () => native.matches(':disabled');

    // The field drawn from what the native one says now.
    function sync() {
      const now = chosen(), empty = free ? !native.value : !now.length;
      if (!free) {
        const hint = o.placeholder || d.placeholder || (blank() && blank().label) || t('selectChoose', native);
        const text = now.map((x) => x.label).join(', ');
        value.textContent = many ? '' : text || hint;
        if (many) value.append(now.length ? node('span', { class: 'ui-visually-hidden', text }) : hint);
        value.toggleAttribute('data-ui-empty', empty);
        const old = field.querySelector('.ui-combo__face');
        if (old) old.remove();
        const picture = !many && now[0] && face(now[0]);
        if (picture) value.before(node('span', { class: 'ui-combo__face', 'aria-hidden': 'true' }, picture));
        const name = nameOf(native);
        field.removeAttribute('aria-label'); field.removeAttribute('aria-labelledby');
        Object.entries(named(name)).forEach(([k, v]) => field.setAttribute(k, v));
        ['aria-invalid', 'aria-describedby'].forEach((k) => { if (native.hasAttribute(k)) field.setAttribute(k, native.getAttribute(k)); else field.removeAttribute(k); });
        if (native.required) field.setAttribute('aria-required', 'true'); else field.removeAttribute('aria-required');
        field.disabled = native.disabled;
      }
      if (many) {
        chips.replaceChildren(...now.map((x) => node('span', { class: 'ui-chip ui-combo__chip' }, face(x), node('span', { class: 'ui-combo__name', text: x.label }),
          node('button', { class: 'ui-chip__remove', type: 'button', tabindex: -1, disabled: isOff(), 'aria-label': t('selectRemove', native, { name: x.label }), on: { click: () => { drop(x); field.focus(); } } }))));
      }
      wipe.hidden = !o.clear || empty || isOff();
      wipe.setAttribute('aria-label', t('clear', native));
    }
    let telling = false;             // these events are our own
    const drop = (item) => { item.option.selected = false; tell(); };
    function tell() {
      added.forEach((x) => { if (!x.selected) { x.remove(); added.delete(x); } });
      telling = true;
      ['input', 'change'].forEach((type) => native.dispatchEvent(new Event(type, { bubbles: true })));
      telling = false;
      sync();
    }
    function clear() {
      if (free) native.value = '';
      else if (many) [...native.options].forEach((x) => { x.selected = false; });
      else if (blank()) blank().selected = true;
      else native.selectedIndex = -1;
      tell();
      if (!open) field.focus();
    }
    const has = (item) => (free ? String(item.value) === native.value : [...native.selectedOptions].some((x) => x.value === String(item.value)));

    /* ---- The list ---- */
    let open = null, list = null, find = null, note = null;
    let shown = [], drawn = 0, at = -1, query = '', id = '';
    let answer = [], waiting = false, failed = '', asked = 0, timer = 0, call = null;
    const drivers = () => [find, open && open.sheet ? list : null, open && open.sheet && free ? null : field].filter(Boolean);
    const text = () => query.trim();

    function gather() {
      const words = fold(query).split(/\s+/).filter(Boolean);
      let all = o.source ? answer.slice() : list0();
      if (!free) all = all.filter((x) => x.value !== '' || (!many && !o.clear && !native.required && !words.length));
      if (words.length && !o.source) all = all.map((x, i) => [score(x, words), i, x]).filter((x) => x[0] >= 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]);
      // The groups stay together, in the order their first item has.
      const groups = new Map();
      all.forEach((x) => { const g = x.group || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
      all = [...groups.values()].flat();
      if (o.create && text() && !waiting && !all.some((x) => fold(x.label) === fold(text()))) all.push({ create: true, value: text(), label: t('selectCreate', native, { text: text() }), icon: 'plus' });
      return all;
    }
    function row(item, n) {
      return node('div', { class: 'ui-menu__item ui-combo__row', role: 'option', id: id + '-' + n, 'data-n': n, 'aria-selected': String(!item.create && has(item)), 'aria-disabled': item.disabled ? 'true' : null, 'aria-setsize': shown.length, 'aria-posinset': n + 1 },
        node('span', { class: 'ui-combo__tick', 'aria-hidden': 'true' }, UI.icon('check')), face(item),
        node('span', { class: 'ui-combo__text' }, node('span', { text: item.label }), item.hint && node('span', { class: 'ui-combo__hint', text: item.hint })),
        item.badge !== undefined && item.badge !== null && item.badge !== '' && node('span', { class: 'ui-badge', text: String(item.badge) }));
    }
    // Draws rows until row `upto` stands; a heading comes with the first of its group.
    function more(upto) {
      for (; drawn < Math.min(shown.length, upto + 1); drawn++) {
        const item = shown[drawn], group = item.group || '', before = drawn ? shown[drawn - 1].group || '' : null;
        if (group !== before || !list.lastElementChild) list.append(node('div', { role: group ? 'group' : 'presentation', class: 'ui-combo__group', 'aria-label': group || null }, group && node('div', { class: 'ui-menu__label', 'aria-hidden': 'true', text: group })));
        list.lastElementChild.append(row(item, drawn));
      }
    }
    function draw(keepAt) {
      const top = list.scrollTop, was = drawn, last = shown[at];
      shown = gather(); drawn = 0;
      list.replaceChildren();
      more(keepAt ? Math.max(was, BLOCK) : BLOCK);
      const none = !shown.length;
      note.hidden = !(waiting || failed || none);
      note.replaceChildren(...(waiting ? [node('span', { class: 'ui-spinner', 'aria-hidden': 'true' }), t('waitSearching', native)]
        : failed ? [node('span', { class: 'ui-error', text: failed }), node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click: ask } }, t('faultRetry', native))]
          : none ? [text() ? t('pickNone', native, { query: text() }) : t('selectEmpty', native)] : []));
      list.hidden = none;
      let first = -1;
      if (keepAt) { first = last ? shown.findIndex((x) => x.value === last.value && !!x.create === !!last.create) : at; list.scrollTop = top; }
      else if (!text() || free) first = shown.findIndex((x) => !x.create && has(x));
      if (first < 0 && !free) first = shown.findIndex((x) => !x.disabled);
      mark(first, !keepAt);
      open.place();
    }
    function mark(n, scroll) {
      const old = at >= 0 && list.querySelector('[data-ui-active]');
      if (old) old.removeAttribute('data-ui-active');
      at = n;
      if (n >= 0) more(n + 20);
      const el = n >= 0 ? doc.getElementById(id + '-' + n) : null;
      drivers().forEach((x) => { if (el) x.setAttribute('aria-activedescendant', el.id); else x.removeAttribute('aria-activedescendant'); });
      if (!el) return;
      el.setAttribute('data-ui-active', '');
      if (scroll) el.scrollIntoView({ block: 'nearest' });
    }
    function step(by, wrap) {
      if (!shown.length) return;
      const size = shown.length;
      let n = wrap ? (at < 0 ? (by > 0 ? 0 : size - 1) : (at + by + size) % size) : Math.max(0, Math.min(size - 1, at + by));
      for (let k = 0; k < size && shown[n].disabled; k++) n = (n + (by > 0 ? 1 : -1) + size) % size;
      mark(n, true);
    }

    // Asks `source`, or filters what is here. Only the newest answer counts.
    function ask(soon) {
      failed = '';
      if (!o.source) { draw(); return; }
      const mine = ++asked;
      global.clearTimeout(timer);
      if (call) call.abort();
      call = new AbortController();
      const signal = call.signal;
      waiting = true;
      draw(true);
      timer = global.setTimeout(async () => {
        let got = [], wrong = '';
        try { got = (await o.source(text(), { signal })) || []; } catch (e) { if (mine === asked) global.console.error('UIComponents.select: source failed', e); wrong = t('selectFailed', native); }
        if (mine !== asked || !open) return;
        answer = got.map(plain); waiting = false; failed = wrong;
        draw();
        if (!wrong) count();
      }, soon === true ? 0 : 180);
    }
    let saying = 0;
    function count() { global.clearTimeout(saying); saying = global.setTimeout(() => { if (open) UI.announce(t('selectFound', native, { count: shown.length }), list); }, 600); }

    function take(item) {
      if (!item || item.disabled) return;
      if (item.create) { create(item.value); return; }
      if (free) {
        native.value = typedBefore = String(item.value);
        shut(); tell();
        return;
      }
      let x = item.option && native.contains(item.option) ? item.option : [...native.options].find((y) => y.value === String(item.value));
      if (!x) { x = optionOf(item); native.append(x); added.add(x); }
      if (many) x.selected = !x.selected; else x.selected = true;
      if (!many) shut();
      tell();
      if (open) draw(true);
    }
    // `create: true` takes the words as they are; a function may ask a server first and give the item, or nothing.
    async function create(words) {
      waiting = true; draw(true);
      let got = null;
      try { got = o.create === true ? words : await o.create(words); failed = ''; } catch (e) { global.console.error('UIComponents.select: create failed', e); failed = (e && e.message) || t('selectFailed', native); }
      waiting = false;
      if (got === null || got === undefined || got === false) { if (open) draw(true); return; }
      const item = plain(got);
      native.append(optionOf(item));
      query = ''; if (find) find.value = '';
      if (o.source) answer = answer.concat(item);
      take(item);
      if (open) draw();
    }

    function searchable() { return !free && (o.search === undefined || o.search === 'auto' ? !!o.source || !!o.create || list0().length >= FEW : o.search); }

    function show(seed = '') {
      if (open || isOff() || (free && native.readOnly)) return;
      const name = nameOf(native), said = spoken(name);
      id = 'ui-combo-' + (++made); at = -1; shown = []; drawn = 0; answer = []; failed = '';
      query = seed;
      list = node('div', { class: 'ui-combo__list', id, role: 'listbox', 'aria-label': said || t('pickerLabel', native), 'aria-multiselectable': many ? 'true' : null });
      note = node('p', { class: 'ui-combo__note', role: 'status', hidden: true });
      const sheet = UI.panel.phone(), foot = node('div', { class: 'ui-combo__foot' });
      const button = (word, run, look) => node('button', { class: 'ui-btn ui-btn--sm' + look, type: 'button', on: { click: run } }, t(word, native));
      if (many && o.all) foot.append(button('selectAll', () => every(true), ' ui-btn--ghost'), button('selectNone', () => every(false), ' ui-btn--ghost'));
      if (sheet && (many || free)) foot.append(button('selectDone', () => shut(), ' ui-btn--primary'));
      find = searchable() || (free && sheet) ? node('input', { class: 'ui-input', type: 'text', role: 'combobox', enterkeyhint: 'done', 'aria-expanded': 'true', 'aria-controls': id, 'aria-autocomplete': 'list', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('pickSearch', native) + (said ? ': ' + said : ''), placeholder: free ? native.placeholder : t('pickSearch', native) }) : null;
      if (find) find.value = seed;
      const content = [find && node('div', { class: 'ui-search ui-combo__find' }, UI.icon('search'), find), list, note, foot.childElementCount ? foot : null].filter(Boolean);
      if (sheet) list.tabIndex = 0;
      // On a phone the keyboard stays away until the search field is touched: the list is what one came for.
      open = UI.panel(box, { content, sheet, label: said, title: said, match: true, className: 'ui-combo__panel', back: field, focus: sheet ? (free ? find : list) : find, onClose: closed });
      field.setAttribute('aria-expanded', 'true');
      field.setAttribute('aria-controls', id);
      list.addEventListener('mousedown', (e) => { if (!sheet) e.preventDefault(); });
      list.addEventListener('click', (e) => { const el = e.target.closest('.ui-combo__row'); if (el) take(shown[Number(el.dataset.n)]); });
      list.addEventListener('pointermove', (e) => { const el = e.target.closest('.ui-combo__row'); if (el && e.pointerType === 'mouse' && Number(el.dataset.n) !== at) mark(Number(el.dataset.n)); });
      list.addEventListener('scroll', () => { if (drawn < shown.length && list.scrollTop + list.clientHeight > list.scrollHeight - 400) more(drawn + BLOCK); });
      if (find) find.addEventListener('input', () => {
        query = find.value;
        if (free) { native.value = find.value; native.dispatchEvent(new Event('input', { bubbles: true })); }
        ask(); if (!o.source) count();
      });
      open.node.addEventListener('keydown', keys);
      ask(true);
    }
    function closed() {
      open = null;
      global.clearTimeout(timer);
      if (call) call.abort();
      asked++; waiting = false;
      field.setAttribute('aria-expanded', 'false');
      field.removeAttribute('aria-controls'); field.removeAttribute('aria-activedescendant');
      find = null;
      if (free && typedBefore !== native.value) { typedBefore = native.value; if (UI.panel.phone()) native.dispatchEvent(new Event('change', { bubbles: true })); }
      sync();
    }
    let typedBefore = native.value;
    const shut = () => { if (open) open.close(); };
    const toggle = () => { if (open) shut(); else { query = ''; show(); } };
    function every(on) { shown.forEach((x) => { if (x.option && !x.disabled) x.option.selected = on; }); tell(); draw(true); }

    /* ---- Keys: the same ones on the field, in the search and on the list ---- */
    let chars = '', charsAt = 0;
    function letter(c) {
      const now = Date.now();
      chars = now - charsAt > 700 ? c : chars + c;
      charsAt = now;
      // The same letter again goes to the next one that begins with it.
      const same = [...chars].every((x) => x === chars[0]), want = fold(same ? chars[0] : chars), from = same ? at + 1 : Math.max(0, at);
      for (let k = 0; k < shown.length; k++) { const n = (from + k) % shown.length; if (!shown[n].disabled && fold(shown[n].label).startsWith(want)) { mark(n, true); return; } }
    }
    function keys(e) {
      if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
      const from = e.target || field;
      if (from.closest('.ui-combo__foot, .ui-combo__note, .ui-dialog__header, .ui-dialog__handle')) return;
      const typing = from.tagName === 'INPUT', plainKey = !e.ctrlKey && !e.metaKey && !e.altKey, done = () => { e.preventDefault(); e.stopPropagation(); };
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        done();
        if (!open) { query = ''; show(); } else if (e.altKey && e.key === 'ArrowUp') shut(); else step(e.key === 'ArrowDown' ? 1 : -1, true);
      } else if (open && (e.key === 'PageDown' || e.key === 'PageUp')) { done(); step(e.key === 'PageDown' ? 10 : -10); }
      else if (!typing && (e.key === 'Home' || e.key === 'End')) { done(); if (!open) show(); mark(-1); step(e.key === 'Home' ? 1 : -1, true); }
      else if (e.key === 'Enter') {
        if (!open) { if (!free) { done(); show(); } return; }
        if (at >= 0) { done(); take(shown[at]); } else if (free) { if (open.sheet) done(); shut(); } else done();
      } else if (e.key === ' ' && !typing) { done(); if (!open) show(); else if (Date.now() - charsAt < 700) letter(' '); else take(shown[at]); }
      else if (e.key === 'Tab' && open && !open.sheet) { if (!find && !many && !free && at >= 0 && !has(shown[at])) take(shown[at]); else if (!find) shut(); }
      else if (e.key === 'Backspace' && many && !(typing && from.value)) { const now = chosen(); if (now.length) { done(); drop(now[now.length - 1]); if (open) draw(true); } }
      else if (e.key === 'Delete' && !typing && o.clear && !open) { done(); clear(); }
      else if (e.key.length === 1 && plainKey && !typing) {
        done();
        if (!open) { const asks = searchable() && !UI.panel.phone(); show(asks ? e.key : ''); if (asks) return; }
        if (find) { find.focus(); find.value += e.key; find.dispatchEvent(new Event('input', { bubbles: true })); } else letter(e.key);
      }
    }
    field.addEventListener('keydown', keys);
    if (free) {
      const inline = () => { native.inputMode = UI.panel.phone() ? 'none' : modeBefore; };
      const modeBefore = native.inputMode;
      native.addEventListener('pointerdown', inline);
      native.addEventListener('click', () => { if (!open) { query = ''; if (UI.panel.phone()) query = native.value; show(query); } });
      native.addEventListener('input', () => { if (telling || (open && open.sheet)) return; query = native.value; sync(); if (!open) show(query); else { ask(); if (!o.source) count(); } });
      native.addEventListener('blur', () => { if (open && !open.sheet) global.setTimeout(() => { if (open && doc.activeElement !== native && !open.node.contains(doc.activeElement)) shut(); }, 0); });
    } else {
      field.addEventListener('click', toggle);
      if (many) box.addEventListener('click', (e) => { if (e.target === box || e.target === chips) { e.preventDefault(); if (isOff()) return; field.focus(); toggle(); } });
    }

    /* ---- What the page does to the native field ---- */
    let complaint = false;
    const onFocus = () => { if (!complaint) field.focus(); };
    // The browser says "please choose" at the native field, and only for as long as that has the focus.
    const onInvalid = () => { complaint = true; global.setTimeout(() => { complaint = false; }, 0); };
    const onNative = (e) => { if (e.key === 'Tab' || e.ctrlKey || e.metaKey) return; e.preventDefault(); field.focus(); keys(new KeyboardEvent('keydown', { key: e.key, altKey: e.altKey, cancelable: true })); };
    const onReset = (e) => { if (e.target === native.form) global.setTimeout(sync, 0); };
    const onWords = () => sync();
    native.addEventListener('change', sync);
    doc.addEventListener('reset', onReset);
    doc.addEventListener('ui-strings', onWords);
    const watch = new global.MutationObserver(() => { sync(); if (open && !o.source && !waiting) draw(true); });
    watch.observe(free ? chain || native : native, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'aria-invalid', 'aria-describedby', 'aria-label', 'required', 'label', 'selected'] });
    // A script that sets select.value tells nobody: so it is heard here.
    const heard = free ? ['value'] : ['value', 'selectedIndex'];
    heard.forEach((k) => {
      const was = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(native), k);
      Object.defineProperty(native, k, { configurable: true, enumerable: true, get() { return was.get.call(native); }, set(v) { was.set.call(native, v); sync(); } });
    });
    let gone = null;
    if (!free) {
      native.addEventListener('focus', onFocus);
      native.addEventListener('invalid', onInvalid);
      native.addEventListener('keydown', onNative);
      // The framework that made the native field may move it or take it away.
      gone = new global.MutationObserver(() => { if (!native.isConnected) me.destroy(); else if (native.nextSibling !== box) native.after(box); });
      gone.observe(native.parentNode, { childList: true });
    }

    const me = {
      node: box,
      get value() { return many ? [...native.selectedOptions].map((x) => x.value) : native.value; },
      set value(v) { if (many) { const want = [].concat(v === null || v === undefined ? [] : v).map(String); [...native.options].forEach((x) => { x.selected = want.includes(x.value); }); sync(); } else native.value = v === null || v === undefined ? '' : v; },
      get chosen() { return free ? list0().filter(has) : chosen(); },
      get items() { return list0(); },
      set items(next) {
        const items = next.map(plain);
        if (free) { own = items; } else { const keep = [...native.selectedOptions].map((x) => x.value), first = blank(); native.replaceChildren(...(first ? [first] : []), ...optionsOf(items)); [...native.options].forEach((x) => { x.selected = keep.includes(x.value); }); if (!many && !native.selectedOptions.length && first) first.selected = true; }
        sync();
        if (open) draw(true);
      },
      open: () => { field.focus(); query = ''; show(); }, close: shut, update: sync,
      destroy() {
        shut(); watch.disconnect(); if (gone) gone.disconnect();
        heard.forEach((k) => { delete native[k]; });
        native.removeEventListener('change', sync); doc.removeEventListener('reset', onReset); doc.removeEventListener('ui-strings', onWords);
        if (free) {
          ['role', 'aria-autocomplete', 'aria-expanded'].forEach((k) => native.removeAttribute(k));
          if (chain) native.setAttribute('list', chain.id);
          if (box.isConnected) box.replaceWith(native);
        } else {
          native.removeEventListener('focus', onFocus); native.removeEventListener('invalid', onInvalid); native.removeEventListener('keydown', onNative);
          native.classList.remove('ui-combo__native'); native.removeAttribute('aria-hidden'); native.removeAttribute('tabindex');
          box.remove();
        }
        fields.delete(native);
      }
    };
    fields.set(native, me);
    if (o.items && !free) {
      const want = o.value === undefined ? null : o.value;
      me.items = o.items;
      if (want !== null) me.value = want;
      else if (!many && !blank() && (o.placeholder || o.clear) && !native.querySelector('[selected]')) native.selectedIndex = -1;
    } else if (o.value !== undefined) me.value = o.value;
    sync();
    return me;
  }

  UI.select = select;
  UI.select.sums = { fold, score };
  UI.wire('select[data-ui-select]:not([data-ui-select="off"]), input[data-ui-select], [data-ui-selects] select:not([data-ui-select="off"])', (el) => select(el));
  UI.part('select', /*@version*/'2.5.0', true);
})(window);
