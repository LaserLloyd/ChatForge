/* GENERATED part ui-composer.js: ThemeForge 2.6.2, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: e05c17d5c529dc36 */
/* ui-composer.js: the box a message is written in (optional part of ThemeForge; needs ui-components.js, ui-layers.js,
   ui-menus.js, ui-files.js and ui-composer.css). Directions: docs/parts/composer.md

     const composer = UIComponents.composer(host, { chat: 'room-7', files: { send: upload }, onSend: ({ markdown, files }) => ask(markdown, files) });
     UIComponents.markdown(reply, { onQuote: composer.quote });
     composer.busy = true;          // Send is Stop until it is false again

   The look is that of .ui-composer in the core. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.pick || !UI.panel || !UI.attachments) { global.console.error('ui-composer.js needs ui-components.js, ui-layers.js, ui-menus.js and ui-files.js of the same release before it'); return; }
  if (UI.composer) return;
  const doc = global.document;
  const { node, t } = UI;
  const composers = new WeakMap();
  let count = 0;

  /* Is a word with a sign before the cursor, as in "/su" or "@ma"? { sign, query, from } or null. A sign counts at the start of the
     text (`first`), or anywhere but behind a Latin letter or a digit, so that an address like a@b.c opens nothing. */
  function typed(text, signs) {
    let best = null;
    signs.forEach(({ sign, first }) => {
      const from = text.lastIndexOf(sign);
      if (from < 0 || (best && from < best.from)) return;
      const query = text.slice(from + sign.length), before = text.slice(0, from);
      if (/\s/.test(query) || query.length > 60 || (first ? before.trim() !== '' : /[A-Za-z0-9._%+/-]$/.test(before))) return;
      best = { sign, query, from };
    });
    return best;
  }
  // The words of a Markdown quote, without its marks.
  const unmark = (s) => s.split('\n').map((l) => l.replace(/^\s*> ?/, '')).join('\n').trim();
  /* A word of an input method (Japanese, Chinese, Korean; on many phones every word) that is still being written in the field.
     then(): at once, or when that word has ended, and then behind it. Text put in meanwhile would take its place. A phone's keyboard
     leaves every word open until a blank comes: a word nobody has touched for a second is finished here. */
  function wording(field) {
    let on = false, last = '', waits = [], look = 0, touched = 0;
    const seen = (e) => { last = field.value; touched = Date.now(); if (e.type === 'compositionstart') on = true; else if (!e.isComposing) over(); };
    function over() {
      if (!on) return;
      on = false; global.clearInterval(look); const now = waits; waits = []; if (!now.length) return;
      // The input method may have marked the word: what comes now goes behind it.
      global.setTimeout(() => { const end = field.selectionEnd; if (end !== field.selectionStart) field.setSelectionRange(end, end); now.forEach((f) => f()); }, 0);
    }
    // An app that puts another text in the field, as for another conversation, ends the word without an event.
    const now = () => { if (on && field.value !== last) over(); return on; };
    const rest = () => {
      if (!now() || Date.now() - touched < 1000) return;
      const had = doc.activeElement === field; field.blur(); over(); if (had) field.focus({ preventScroll: true });      // leaving the field keeps the word as it stands
    };
    const all = [['compositionstart', seen], ['input', seen], ['compositionend', over], ['blur', over]];
    all.forEach(([type, f]) => field.addEventListener(type, f));
    return { get on() { return now(); }, then(f) { if (!now()) { f(); return; } waits.push(f); global.clearInterval(look); look = global.setInterval(rest, 100); }, off() { global.clearInterval(look); all.forEach(([type, f]) => field.removeEventListener(type, f)); } };
  }

  /* composer(host, options): see docs/parts/composer.md. */
  function composer(host, options = {}) {
    if (composers.has(host)) return composers.get(host);
    const o = Object.assign({ enter: 'auto', modEnter: 'send', files: true, menus: {} }, options), own = 'ui-composer-' + (++count), stops = [];
    const list = (x) => [].concat(x || []).filter(Boolean);
    // Elements the page has already (`use`) take their part here as they are: with their id, their picture and what listens to them.
    const use = o.use || {}, faces = { send: use.send && [...use.send.childNodes], square: use.stop && [...use.stop.childNodes] };
    const part = (el, tag, props, ...inside) => {
      if (!el) return node(tag, props, ...inside);
      Object.keys(props).forEach((k) => { if (k === 'class') el.classList.add(...props.class.split(' ')); else if (props[k] === true) el.setAttribute(k, ''); else el.setAttribute(k, props[k]); });
      return el;
    };
    const field = part(use.field, 'textarea', { class: 'ui-composer__input', rows: '1', dir: 'auto' });
    const attach = o.files ? part(use.attach, 'button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-composer__attach', type: 'button', 'data-ui-choose': true }, UI.icon('paperclip')) : null;
    const button = part(use.send, 'button', { class: 'ui-btn ui-btn--primary ui-btn--icon ui-composer__send' });
    // With `queue` people can send while an answer comes: Stop stands in the place of Send while there is nothing to send, else beside it.
    // Without it, a Stop of the page (`use.stop`) stands in the place of Send for as long as the answer comes.
    const halt = o.queue || use.stop ? part(use.stop, 'button', { class: 'ui-btn ui-btn--icon ui-composer__send ui-composer__stop', type: 'button', hidden: true }, UI.icon('square')) : null;
    // Where an app puts its own: beside the field, over it, and one place that is kept for speaking instead of typing.
    const slots = { above: node('div', { class: 'ui-composer__above' }, list(o.above)), start: node('div', { class: 'ui-composer__slot' }, attach, list(o.start)), end: node('div', { class: 'ui-composer__slot' }, list(o.end)), voice: node('div', { class: 'ui-composer__slot ui-composer__voice' }, list(o.voice)), below: node('div', { class: 'ui-composer__below' }, list(o.below)) };
    const quotesBox = node('div', { class: 'ui-composer__quotes', role: 'list' }), trays = node('div', { class: 'ui-composer__trays' });
    const root = node('form', { class: 'ui-composer', 'data-layout': o.layout, novalidate: true }, slots.above, quotesBox, trays, node('div', { class: 'ui-composer__row' }, slots.start, field, slots.end, slots.voice, halt, button), slots.below);
    const word = wording(field);
    let busy = false, ending = false, off = false, waits = false, chosen = [], enter = o.enter;

    /* ---- Each conversation has its own ----
       Text and quotes are kept on this device, under the key that draft() of the part chat uses, or where the app says (`drafts`,
       which may answer later); files wait in the page. */
    const boxes = new Map();
    let place = '', quotes = [], tray = null, timer = 0, changedHere = false, people = 0;
    const keep = (id) => UI.keep('ui-draft-' + id);
    const drafts = o.drafts === false ? { get() {}, set() {}, clear() {} } : o.drafts || { get: (id) => keep(id).get(), set: (id, what) => keep(id).set(what), clear: (id) => keep(id).clear() };
    const sorry = (e) => { global.console.error('UIComponents.composer: drafts', e); };
    const quiet = (work) => { try { const got = work(); return got && got.then ? got.then((x) => x, sorry) : got; } catch (e) { return sorry(e); } };
    const shape = (had) => { if (typeof had === 'string') had = { text: had }; return { text: had && typeof had.text === 'string' ? had.text : '', quotes: had && Array.isArray(had.quotes) ? had.quotes : [] }; };
    const read = (id) => { const had = id === '' ? null : quiet(() => drafts.get(id)); return had && had.then ? had.then(shape) : shape(had); };
    const store = (id, text, list) => { if (id === '') return; if (text.trim() || list.length) quiet(() => drafts.set(id, Object.assign({ text, at: Date.now() }, list.length && { quotes: list }))); else quiet(() => drafts.clear(id)); };
    // Only what changed here: a box that is still waiting for its draft, or another tab, must not empty it.
    const save = () => { global.clearTimeout(timer); if (!changedHere) return; changedHere = false; store(place, field.value, quotes); };
    const later = () => { changedHere = true; global.clearTimeout(timer); timer = global.setTimeout(save, 300); };
    const forget = (id) => { if (id === place) { global.clearTimeout(timer); changedHere = false; } if (id !== '') quiet(() => drafts.clear(id)); };
    global.addEventListener('pagehide', save); stops.push(() => { global.clearTimeout(timer); global.removeEventListener('pagehide', save); });

    function trayOf(id) {
      if (!boxes.has(id)) {
        const el = node('div', { class: 'ui-composer__tray' }), more = o.files === true ? {} : o.files || {};
        const box = { el, tray: null }; boxes.set(id, box); trays.append(el);
        box.tray = UI.attachments(el, { send: more.send, maxFiles: more.maxFiles, thumbs: more.thumbs, failed: more.failed, retry: more.retry, chip: more.chip, onRemove: (item) => {
          if (!tray.items.length && doc.activeElement === doc.body) field.focus({ preventScroll: true });       // the last cross went, and the focus with it
          if (more.onRemove) more.onRemove(item);
        }, onChange: (items) => {
          if (more.onChange) more.onChange(items, id);
          if (id !== place) return;
          if (waits && !items.some((x) => x.state === 'sending')) { waits = false; global.setTimeout(send, 0); }
          look();
        } });
        el.hidden = true;
      }
      return boxes.get(id).tray;
    }
    function go(id, first) {
      id = String(id);
      if (!first) { if (id === place) return; save(); }
      waits = false; chosen = []; menu.close();
      const was = boxes.get(place); if (was && was.tray.items.length) was.el.hidden = true; else if (was && !first) { was.tray.destroy(); was.el.remove(); boxes.delete(place); }
      place = id; tray = trayOf(id); boxes.get(id).el.hidden = !tray.items.length;
      const show = (had) => { quotes = had.quotes; showQuotes(); field.value = had.text; changed(); }, had = read(id);
      if (!had.then) { show(had); return; }
      show({ text: '', quotes: [] });
      had.then((x) => { if (id === place && root.isConnected && !field.value && !quotes.length && (x.text || x.quotes.length)) show(x); });      // never over what was typed meanwhile
    }
    // Somebody else is here now: nothing of anybody's stays in the page, and nothing is written for who left.
    function reset() {
      people++; global.clearTimeout(timer); changedHere = false;
      boxes.forEach((b) => { b.tray.destroy(); b.el.remove(); }); boxes.clear();
      go('', true);
    }
    /* ---- Quoted words, over the field ---- */
    function showQuotes() {
      quotesBox.replaceChildren(...quotes.map((q, i) => node('div', { class: 'ui-composer__quote', role: 'listitem' }, UI.icon('reply'),
        node('div', { class: 'ui-composer__quoted' }, q.name && node('strong', { text: q.name }), node('span', { dir: 'auto', text: unmark(q.markdown) })),
        node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', 'aria-label': t('composerUnquote', host), on: { click: () => unquote(i) } }, UI.icon('x')))));
      quotesBox.hidden = !quotes.length;
    }
    // quote('> words') as markdown.quote() gives it, or { text | markdown, name, id }.
    function quote(from) {
      const q = typeof from === 'string' ? { markdown: from } : Object.assign({}, from);
      if (!q.markdown) q.markdown = String(q.text || '');
      if (!/^\s*>/.test(q.markdown)) q.markdown = q.markdown.trim().split('\n').map((l) => ('> ' + l).trimEnd()).join('\n');
      delete q.text;
      if (!unmark(q.markdown)) return;
      if (!quotes.some((x) => x.markdown === q.markdown)) { quotes = quotes.concat(q); showQuotes(); look(); later(); }
      field.focus({ preventScroll: true });
    }
    function unquote(i) { quotes = quotes.filter((_q, n) => n !== i); showQuotes(); look(); later(); field.focus({ preventScroll: true }); }

    const empty = () => !field.value.trim() && !quotes.length && !(tray && tray.items.length);
    const may = () => !o.canSend || !!o.canSend({ text: field.value, files: tray ? tray.items : [] });      // an app's own reason why it cannot go yet
    const says = (el, word, own) => { el.setAttribute('aria-label', word); el.title = own || word; }, titles = o.titles || {};
    function look() {
      const stops = busy && !halt, end = t(ending ? 'composerStopping' : 'composerStop', host);
      const word = stops ? end : t(waits ? 'composerWaits' : 'chatSend', host), sign = stops ? 'square' : 'send';
      if (button.dataset.sign !== sign) { button.dataset.sign = sign; button.replaceChildren(...(faces[sign] || [UI.icon(sign)])); button.type = stops ? 'button' : 'submit'; }
      says(button, word, !waits && (stops ? !ending && titles.stop : titles.send));
      button.disabled = off || (stops ? ending : empty() || !may());
      if (halt) { halt.hidden = !busy; halt.disabled = off || ending; says(halt, end, !ending && titles.stop); button.hidden = busy && (!o.queue || empty()); }
      if (waits) button.setAttribute('aria-busy', 'true'); else button.removeAttribute('aria-busy');
      root.toggleAttribute('data-ui-empty', empty()); root.toggleAttribute('data-ui-busy', busy);
    }
    function words() {
      field.setAttribute('aria-label', o.label || t('composerText', host)); field.placeholder = o.placeholder === undefined ? t('composerText', host) : o.placeholder;
      field.setAttribute('enterkeyhint', sends() ? 'send' : 'enter');
      if (attach) says(attach, t('composerFiles', host), titles.attach);
      look();
    }
    const changed = () => { UI.autosize(field).update(); grow(); look(); if (o.onInput) o.onInput(field.value); };
    function write(text) { field.value = text; changed(); later(); }

    // Typed at the place of the cursor, with a blank before it where it would run into a word. The browser's own step back takes it out again.
    function insert(text, from = field.selectionStart, to = field.selectionEnd, focus = true) {
      const was = field.value, before = was.slice(0, from), gap = before && !/\s$/.test(before) && from === to && /^[A-Za-z0-9@/]/.test(text) && /[A-Za-z0-9.,!?:;)]$/.test(before) ? ' ' : '';
      if (focus) { field.focus({ preventScroll: true }); field.setSelectionRange(from, to); }
      let done = false; if (focus) try { done = text ? doc.execCommand('insertText', false, gap + text) : doc.execCommand('delete'); } catch (e) { /* not in this browser */ }
      if (!done || field.value === was) { field.setRangeText(gap + text, from, to, 'end'); field.dispatchEvent(new global.Event('input', { bubbles: true })); }
    }

    /* ---- Sending ----
       With files still on their way it goes out by itself once they are there. What onSend could not send comes back. */
    function send() {
      if ((busy && !o.queue) || off || empty() || !may()) return false;
      if (tray && tray.busy) { waits = !waits; look(); if (waits) UI.announce(t('composerWaits', host), root); return false; }
      waits = false; look();
      const items = tray ? tray.items : [];
      if (items.some((x) => x.state === 'failed')) { UI.toast(t('composerFailed', host), { kind: 'warning' }); return false; }
      const text = field.value.trim(), kept = quotes.slice(), at = place, to = tray, who = people;
      const message = { text, quotes: kept, markdown: kept.map((q) => q.markdown).concat(text || []).join('\n\n'), files: items.map((x) => ({ file: x.file, result: x.result })), mentions: chosen.filter((m) => field.value.includes(m.text)).map((m) => ({ id: m.id, label: m.label, sign: m.sign })), chat: place };
      let answer; try { answer = o.onSend ? o.onSend(message) : undefined; } catch (e) { answer = Promise.reject(e); }
      if (answer === false) return false;
      if (at === place) { quotes = []; showQuotes(); chosen = []; menu.close(); write(''); }
      forget(at); if (to) to.clear();
      if (answer && answer.then) answer.then((ok) => { if (ok === false && who === people) back(message, at, items); }, (e) => { global.console.error('UIComponents.composer: onSend failed', e); if (who === people) back(message, at, items); });
      return true;
    }
    function back(message, at, items) {
      const join = (now) => [message.text, now].filter((x) => x && x.trim()).join('\n\n');
      if (at === place) { quotes = message.quotes.concat(quotes); showQuotes(); write(join(field.value)); save(); } else Promise.resolve(read(at)).then((now) => store(at, join(now.text), message.quotes.concat(now.quotes)));
      const again = trayOf(at); items.forEach((x) => { if (x.result === undefined) again.add([x.file]); else again.have([{ name: x.file.name, size: x.file.size, type: x.file.type, result: x.result, url: x.file instanceof global.Blob ? URL.createObjectURL(x.file) : x.file.url }]); });
      look(); UI.toast(t('composerBack', host), { kind: 'warning' });
    }

    /* ---- Keys ---- */
    // A device that is only touched has no Shift to hold: there Enter breaks the line, and the button sends.
    const touched = () => global.matchMedia('(pointer: coarse)').matches && !global.matchMedia('(any-pointer: fine)').matches;
    const sends = () => (enter === 'auto' ? !touched() : enter === true || enter === 'send');
    const composing = (e) => e.isComposing || e.keyCode === 229;       // the Enter that ends a word of an input method
    field.addEventListener('keydown', (e) => {
      if (composing(e)) return;
      if (menu.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (e.key === 'Enter' && (!e.shiftKey || (o.modEnter === 'line' && (e.ctrlKey || e.metaKey))) && !e.altKey && (e.ctrlKey || e.metaKey || sends())) {
        e.preventDefault();
        if ((e.ctrlKey || e.metaKey) && sends() && o.modEnter === 'line') insert('\n'); else if (busy && !o.queue && o.onBusy) o.onBusy(); else send();
        return;
      }
      if (e.key === 'ArrowUp' && o.onUp && !field.value && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) { if (o.onUp() !== false) e.preventDefault(); return; }
      if (e.key === 'Backspace' && quotes.length && field.selectionEnd === 0) { e.preventDefault(); unquote(quotes.length - 1); }
    });
    field.addEventListener('input', () => { changed(); later(); });
    root.addEventListener('submit', (e) => { e.preventDefault(); if (send() && !sends()) field.focus({ preventScroll: true }); });
    // The second press of a double click must not stop what the first one sent.
    const stop = (e) => { e.preventDefault(); if (e.detail < 2 && !ending && o.onStop) o.onStop(); };
    button.addEventListener('click', (e) => { if (busy && !halt) stop(e); });
    if (halt) halt.addEventListener('click', stop);
    // The keyboard of a phone stays up, and the cursor where it was.
    root.addEventListener('pointerdown', (e) => { if (doc.activeElement === field && e.target.closest('.ui-composer__row button')) e.preventDefault(); });
    root.addEventListener('mousedown', (e) => { if (doc.activeElement === field && e.target.closest('.ui-composer__row button')) e.preventDefault(); });

    /* ---- A menu while one types: "/" for commands, "@" for people, or any other sign ----
       The cursor stays in the field; the list over it is only pointed at. */
    const signs = Object.keys(o.menus).map((sign) => { const m = o.menus[sign]; return Object.assign({ sign, first: sign === '/' }, Array.isArray(m) || typeof m === 'function' ? { items: m } : m); });
    const menu = (() => {
      let open = null, shown = [], at = 0, found = null, asked = 0, left = '';
      const list = node('div', { class: 'ui-composer__menu', role: 'listbox', id: own + '-menu', on: { mousedown: (e) => e.preventDefault() } });
      if (signs.length) field.setAttribute('aria-autocomplete', 'list');
      const called = (f) => (typeof f.of.label === 'function' ? f.of.label() : f.of.label) || f.sign;
      function close() { asked++; found = null; if (!open) return; const was = open; open = null; field.removeAttribute('aria-activedescendant'); field.removeAttribute('aria-controls'); was.close(); }
      function mark(n) {
        at = n; const rows = [...list.querySelectorAll('[role=option]')];
        rows.forEach((el, i) => el.setAttribute('aria-selected', String(i === n)));
        if (rows[n]) { field.setAttribute('aria-activedescendant', rows[n].id); rows[n].scrollIntoView({ block: 'nearest' }); } else field.removeAttribute('aria-activedescendant');
      }
      function draw(items, waiting) {
        shown = items; let group = '';
        list.setAttribute('aria-label', called(found));
        list.replaceChildren(...items.flatMap((item, n) => {
          const head = item.group && item.group !== group ? node('div', { class: 'ui-menu__label', role: 'presentation', text: item.group }) : null; group = item.group || '';
          return [head, node('div', { class: 'ui-menu__item ui-composer__option', role: 'option', id: own + '-o' + n, 'aria-disabled': item.disabled ? 'true' : null, on: { click: () => take(item), pointermove: () => { if (at !== n) mark(n); } } },
            item.picture ? item.picture() : item.icon && UI.icon(item.icon), node('span', { class: 'ui-menu__text' }, item.label, item.hint && node('span', { class: 'ui-menu__hint', text: item.hint })))];
        }).filter(Boolean));
        if (!items.length) { if (!waiting) { const f = found; close(); found = f; return; } list.append(node('p', { class: 'ui-composer__none', text: t('waitSearching', host) })); }
        if (!open) { open = UI.panel(root, { content: list, className: 'ui-composer__panel', sheet: false, above: true, label: called(found), onClose: () => { if (open) { open = null; left = found ? found.sign + found.from : ''; field.removeAttribute('aria-activedescendant'); } } }); field.setAttribute('aria-controls', list.id); }
        mark(items.findIndex((x) => !x.disabled)); open.place();
      }
      function look2() {
        // An input method has a list of its own, with the same keys: this one is away until the word is written.
        if (!signs.length || word.on || field.selectionStart !== field.selectionEnd || doc.activeElement !== field) { close(); return; }
        const now = typed(field.value.slice(0, field.selectionStart), signs);
        if (!now) { left = ''; close(); return; }
        if (left === now.sign + now.from) return;                 // put away with Escape: not again for the same word
        now.of = signs.find((s) => s.sign === now.sign);
        if (found && found.sign === now.sign && found.query === now.query && found.from === now.from) return;
        found = now; const mine = ++asked, { items } = now.of;
        if (typeof items !== 'function') {
          const words = UI.pick.sums.fold(now.query).split(/\s+/).filter(Boolean);
          const all = items.map((item, i) => [UI.pick.sums.score(item, words, false), i, item]).filter((x) => x[0] >= 0);
          if (words.length) all.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
          draw(all.map((x) => x[2])); return;
        }
        let answer; try { answer = items(now.query); } catch (e) { answer = Promise.reject(e); }
        if (Array.isArray(answer)) { draw(answer); return; }
        if (!open) draw([], true);
        Promise.resolve(answer).then((got) => { if (mine === asked) draw([...(got || [])]); }, (e) => { global.console.error('UIComponents.composer: menu ' + now.sign, e); if (mine === asked) close(); });
      }
      function take(item) {
        if (item.disabled || !found) return;
        const f = found, end = field.selectionStart; close();
        if (item.run) { field.focus({ preventScroll: true }); field.setSelectionRange(f.from, end); insert('', f.from, end); item.run(me); return; }
        const text = item.insert === undefined ? f.sign + item.label : item.insert;
        insert(text + ' ', f.from, end);
        chosen.push({ id: item.id, label: item.label, sign: f.sign, text }); UI.announce(item.label, root);
      }
      function key(e) {
        if (!open || e.ctrlKey || e.metaKey || e.altKey) return false;
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (step && shown.length) { let n = at; do n = (n + step + shown.length) % shown.length; while (shown[n].disabled && n !== at); mark(n); return true; }
        if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && shown[at]) { take(shown[at]); return true; }
        if (e.key === 'Escape') { left = found.sign + found.from; close(); return true; }
        return false;
      }
      field.addEventListener('input', look2);
      field.addEventListener('blur', close);
      field.addEventListener('compositionstart', close); field.addEventListener('compositionend', look2);
      const moved = () => { if (doc.activeElement === field) look2(); };
      doc.addEventListener('selectionchange', moved); stops.push(() => doc.removeEventListener('selectionchange', moved));
      return { close, key };
    })();
    /* ---- Over the keyboard of a phone ----
       Most phones lay the keyboard over the page and say so only here. The box goes up by what of it would be covered, with a
       margin, so that the messages over it get the rest and nothing lies behind it. */
    const eye = global.visualViewport;
    const lift = () => {
      root.style.marginBlockEnd = ''; root.removeAttribute('data-ui-keyboard');
      if (!root.contains(doc.activeElement) || eye.scale > 1.01) return;
      const up = eye.height < global.innerHeight - 120, over = root.getBoundingClientRect().bottom - (eye.offsetTop + eye.height);
      root.toggleAttribute('data-ui-keyboard', up);
      if (up && over > 0) root.style.marginBlockEnd = Math.ceil(over) + 'px';
    };
    if (eye) { ['resize', 'scroll'].forEach((type) => eye.addEventListener(type, lift)); root.addEventListener('focusin', lift); root.addEventListener('focusout', lift); stops.push(() => ['resize', 'scroll'].forEach((type) => eye.removeEventListener(type, lift))); }
    /* ---- One line, or the field over its buttons (layout: 'grow') ----
       Measured each time as one line beside the buttons, so that it cannot flip to and fro. */
    function grow() {
      if (o.layout !== 'grow') return;
      root.dataset.layout = 'line';
      if (field.value) {
        const { height } = field.style; field.style.fieldSizing = 'fixed'; field.style.height = 'auto';
        const more = field.scrollHeight - field.clientHeight > 8;
        field.style.fieldSizing = ''; field.style.height = height;
        if (more) root.dataset.layout = 'stack';
      }
      UI.autosize(field).update();
    }
    // Another width, another number of lines.
    function lines() {
      if (o.layout !== 'grow' || !global.ResizeObserver) return;
      let wide = 0; const see = new global.ResizeObserver(() => { if (host.clientWidth !== wide) { wide = host.clientWidth; grow(); } });
      see.observe(host); stops.push(() => see.disconnect());
    }

    /* ---- A long text that is pasted ----
       It goes in as always, whole; over `longText` characters in the field it is offered as a file instead. */
    function long(e) {
      const pasted = e.clipboardData && e.clipboardData.getData('text/plain'), most = typeof o.longText === 'function' ? o.longText() : o.longText;
      if (!pasted || e.defaultPrevented) return;
      const before = field.value, from = field.selectionStart, to = field.selectionEnd, at = place;
      if (before.length - (to - from) + pasted.length <= most) return;
      const text = pasted.replace(/\r\n?/g, '\n'), after = before.slice(0, from) + text + before.slice(to);
      // Taken out again: all as it was, or only the words where one went on writing.
      const attach = () => {
        if (at !== place) return;
        const now = field.value, n = now === after ? from : now.indexOf(text);
        if (n >= 0) { field.focus({ preventScroll: true }); insert(now === after ? before.slice(from, to) : '', n, n + text.length); }
        me.take([new global.File([pasted], o.longTextName || 'pasted-text.txt', { type: 'text/plain' })]);
      };
      if (o.onLongText) o.onLongText({ text: pasted, attach });
      else UI.toast(t('composerLong', host, { count: most }), { timeout: 12000, action: { label: t('composerLongFile', host), onClick: attach } });
    }
    if (o.longText && o.files) field.addEventListener('paste', long);

    const zone = o.files ? UI.dropZone(o.files.zone || root, Object.assign({ paste: field }, o.files === true ? {} : o.files, { button: attach, onFiles: (files) => {
      // Those over `maxFiles` together with what is there already are refused like any other.
      const room = o.files.onRefused && o.files.maxFiles ? Math.max(0, o.files.maxFiles - tray.items.length) : Infinity;
      if (files.length > room) o.files.onRefused(files.slice(room).map((file) => ({ file, why: 'count' })));
      tray.add(files.slice(0, room));
      if (!touched() || doc.activeElement === field) field.focus({ preventScroll: true });        // a finger that chose a picture does not want the keyboard
    } })) : null;
    const me = {
      node: root, field, slots, buttons: { attach, send: button, stop: halt || button },
      get text() { return field.value; }, set text(v) { write(String(v)); },
      get quotes() { return quotes.map((q) => Object.assign({}, q)); }, quote,
      get files() { return tray; }, choose() { if (zone) zone.choose(); }, take(files) { if (zone) zone.take(files); },
      insert: (text, how) => word.then(() => insert(String(text), undefined, undefined, !(how && how.focus === false))), send, focus: () => field.focus(),
      get busy() { return busy; }, set busy(v) { busy = !!v; if (!busy) ending = false; look(); },
      get stopping() { return ending; }, set stopping(v) { ending = busy && !!v; look(); },
      get placeholder() { return field.placeholder; }, set placeholder(v) { o.placeholder = v === null ? undefined : v; words(); if (!field.value) UI.autosize(field).update(); },
      get disabled() { return off; }, set disabled(v) { off = !!v; field.disabled = off; root.querySelectorAll('.ui-composer__row button').forEach((b) => { b.disabled = off; }); if (zone) zone.disabled = off; look(); },
      get enter() { return enter; }, set enter(v) { enter = v; words(); },
      // Another conversation: what was typed and attached stays with the one it was for.
      get chat() { return place; }, set chat(id) { go(id); },
      clear() { quotes = []; showQuotes(); chosen = []; if (tray) tray.clear(); write(''); forget(place); }, reset, refresh() { boxes.forEach((b) => b.tray.refresh()); look(); },
      destroy() { save(); stops.forEach((f) => f()); menu.close(); if (zone) zone.destroy(); boxes.forEach((b) => b.tray.destroy()); root.remove(); host.classList.remove('ui-composer-host'); composers.delete(host); }
    };
    host.classList.add('ui-composer-host'); host.append(root); lines();
    composers.set(host, me);
    doc.addEventListener('ui-strings', words); stops.push(() => doc.removeEventListener('ui-strings', words));
    words(); go(o.chat === undefined ? '' : o.chat, true);
    return me;
  }

  UI.composer = composer;
  UI.composer.of = (host) => composers.get(host) || null;
  UI.composer.sums = { typed, unmark };
  UI.part('composer', /*@version*/'2.6.2', true);
})(window);
