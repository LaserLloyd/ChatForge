/* GENERATED part ui-files.js: ThemeForge 2.4.4, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 8f81427d0a731e17 */
/* ui-files.js: files dropped, pasted or chosen, and the row of what waits to be sent
   (optional part of ThemeForge; needs ui-components.js). Directions: docs/parts/files.md

     const tray = UIComponents.attachments(row, { send: (file, on) => upload(file, on) });
     UIComponents.dropZone(area, { accept: 'image/*,.pdf', maxSize: 20e6, onFiles: tray.add });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-files.js needs ui-components.js of the same release before it'); return; }
  if (UI.dropZone) return;
  const doc = global.document;
  const { node, t } = UI;
  const zones = new WeakMap(), trays = new WeakMap();

  // The same rule as <input accept>: ".pdf", "image/png", "image/*".
  function accepts(accept, file) {
    const rules = String(accept || '').split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
    if (!rules.length) return true;
    const name = String(file.name || '').toLowerCase(), type = String(file.type || '').toLowerCase();
    return rules.some((r) => (r[0] === '.' ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r));
  }
  function sizeText(bytes) {
    const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];
    let n = Math.max(0, +bytes || 0), i = 0;
    while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
    try { return new Intl.NumberFormat(UI.locale ? UI.locale() || undefined : undefined, { style: 'unit', unit: units[i], unitDisplay: i ? 'short' : 'long', maximumFractionDigits: n < 10 && i ? 1 : 0 }).format(n); } catch (e) { return Math.round(n * 10) / 10 + ' ' + ['B', 'kB', 'MB', 'GB', 'TB'][i]; }
  }
  // Which files may come in: { files, refused: [{ file, why: 'type' | 'size' | 'count' | 'folder' }] }.
  function sift(list, o) {
    const files = [], refused = [];
    list.forEach((file) => {
      const why = !accepts(o.accept, file) ? 'type' : o.maxSize && file.size > o.maxSize ? 'size' : files.length >= (o.multiple === false ? 1 : o.maxFiles || Infinity) ? 'count' : '';
      if (why) refused.push({ file, why }); else files.push(file);
    });
    return { files, refused };
  }

  /* dropZone(zone, { accept, multiple, maxSize, maxFiles, paste, page, button, targets, hint, onFiles, onRefused })
     zone: null for a chooser or a paste without an element of its own. targets: [{ id, label, detail, icon, accept }]
     are areas to drop on; onFiles(files, id). Beside them nothing is taken, and Escape calls the drop off.
     A function (drag) => list instead is asked when files come, and before any other way in; hint is a
     line over the areas (docs/parts/files.targets.md).
     page: true takes files dropped anywhere on the page; paste: true (or an element) takes
     pictures from the clipboard; strict: false lets accept count only for the button that chooses.
     Returns { choose, take, disabled, destroy }. */
  function dropZone(zone, options = {}) {
    if (zone && zones.has(zone)) return zones.get(zone);
    const o = Object.assign({ accept: (zone && zone.dataset.accept) || '', maxSize: (zone && +zone.dataset.maxSize) || 0, multiple: true, strict: true }, options);
    const dynamic = typeof o.targets === 'function';
    const targets = !dynamic && o.targets && o.targets.length ? o.targets : null;
    const aimed = dynamic || !!targets;
    // With a function or a hint the overlay is also said. A plain list stays as it was.
    const speaks = aimed && (dynamic || !!o.hint);
    const acceptFor = (to) => (to && to.accept) || o.accept;
    const input = node('input', { type: 'file', hidden: true, accept: acceptFor(targets && targets[0]) || null, multiple: o.multiple !== false, tabindex: -1 });
    // Without a zone, what stands for it: where the paste is heard, else nothing on the page.
    const host = zone || (o.paste instanceof global.Element ? o.paste : node('div'));
    (zone || doc.body).append(input);
    if (zone) zone.classList.add('ui-drop');
    // For dragging only: whoever does not drag has the app's own buttons.
    const area = (x) => node('div', { class: 'ui-drop__target', 'data-ui-target': x.id }, x.icon && UI.icon(x.icon), node('span', { text: x.label }), x.detail && node('small', { text: x.detail }));
    const areas = zone && aimed ? node('div', { class: 'ui-drop__targets', 'aria-hidden': 'true', hidden: true }, (targets || []).map(area)) : null;
    if (areas) { zone.append(areas); zone.setAttribute('data-ui-targets', ''); }
    let depth = 0, off = false;
    const areaAt = (e) => { const n = e.target && (e.target.nodeType === 3 ? e.target.parentNode : e.target), a = n && n.closest && n.closest('[data-ui-target]'); return a && areas && areas.contains(a) ? a : null; };
    let marked = null, later = 0, spoken = '';
    const mark = (a) => {
      if (!areas) return;
      areas.querySelectorAll('.ui-drop__target').forEach((x) => x.toggleAttribute('data-ui-over', x === a));
      if (a === marked) return;
      marked = a; global.clearTimeout(later);
      // Said once the pointer rests there: going to and fro is not read out.
      if (a && speaks) later = global.setTimeout(() => {
        const x = now && now.find((y) => String(y.id) === a.getAttribute('data-ui-target'));
        const words = x ? x.label + (x.detail ? ', ' + x.detail : '') : '';
        if (words && words !== spoken) UI.announce(spoken = words, host);
      }, 500);
    };
    // What is offered to these files. A function is asked each time, so rights that changed in between count.
    const ask = (drag) => {
      if (!dynamic) return targets || [];
      try { return [...(o.targets(drag) || [])].filter(Boolean); } catch (e) { global.console.error('UIComponents.dropZone: targets', e); return []; }
    };
    const dragOf = (files, event) => ({ types: files.map((f) => f.type), count: files.length, event });
    // `now` is what the drag over the zone is offered, asked once when it comes in.
    let now = null, hinted = '', told = '', toldAt = 0;
    const none = () => dynamic && !(now && now.length);
    function offer(e) {
      if (now) return false;
      const drag = dragOf([...(e.dataTransfer.items || [])].filter((i) => i.kind === 'file'), e);
      now = ask(drag);
      if (!areas) return true;
      let hint = o.hint;
      if (typeof hint === 'function') { try { hint = hint(drag); } catch (x) { global.console.error('UIComponents.dropZone: hint', x); hint = ''; } }
      hinted = hint ? String(hint) : '';
      // With a line of words the areas stand in a row of their own, under it.
      if (speaks) { const set = now.map(area); areas.replaceChildren(...(hinted ? [node('div', { class: 'ui-drop__hint', text: hinted }), node('div', { class: 'ui-drop__row' }, set)] : set)); }
      return true;
    }
    // The same words again within a few seconds (out of the zone and back in) are not repeated.
    function appear() {
      const words = (hinted || t('filesDrop', host)) + ': ' + now.map((x) => x.label).join(', ');
      if (words !== told || Date.now() - toldAt > 4000) UI.announce(words, host);
      told = words; toldAt = Date.now(); spoken = '';
    }
    /* Switched off by the app, or behind an open dialog: then a file dropped here goes nowhere, and does not open in place of the page. */
    const shut = (e) => {
      if (off) return true;
      const open = [...doc.querySelectorAll('dialog[open]')].filter((x) => x.matches(':modal'));
      // A zone in a dialog of its own counts, also when that one stands over another; not while something stands over it.
      return open.some((x) => x.contains(host)) ? open.some((x) => !x.contains(host) && x.contains(e.target)) : !!open.length;
    };
    const target = o.page ? global : zone;
    // offered: what a drag was shown; any other way in asks now. A named target that is not offered is refused.
    function give(list, id, offered, event) {
      const all = [...list];
      if (!offered) offered = all.length ? ask(dragOf(all, event)) : [];
      const named = id !== undefined && id !== null;
      const to = aimed ? offered.find((x) => String(x.id) === String(id)) || (dynamic && named ? null : offered[0]) : null;
      const { files, refused } = dynamic && !to ? { files: [], refused: all.map((file) => ({ file, why: 'target' })) }
        : sift(all, Object.assign({}, o, { accept: o.strict === false ? '' : acceptFor(to) }));
      if (refused.length) {
        if (o.onRefused) o.onRefused(refused);
        else {
          const r = refused[0], name = r.file.name;
          UI.toast(r.why === 'target' ? t('filesNoPlace', host, { name }) : r.why === 'size' ? t('filesBig', host, { name, size: sizeText(o.maxSize) }) : r.why === 'count' ? t('filesMany', host, { count: o.multiple === false ? 1 : o.maxFiles }) : t('filesType', host, { name }), { kind: 'warning' });
        }
      }
      if (!files.length) return;
      if (o.onFiles) { if (to) o.onFiles(files, to.id); else o.onFiles(files); }
      if (zone) zone.dispatchEvent(new CustomEvent('ui-files', { bubbles: true, detail: Object.assign({ files, refused }, to && { target: to.id }) }));
    }
    const has = (e) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    let off2 = false;                    // called off with Escape, until these files have left
    const clear = () => { depth = 0; off2 = false; now = null; host.removeAttribute('data-ui-over'); if (areas) areas.hidden = true; mark(null); };
    const enter = (e) => {
      if (!has(e) || shut(e)) return;
      e.preventDefault(); depth++;
      if (off2) return;
      const first = offer(e);
      if (none()) return;                // nothing applies: no overlay
      host.setAttribute('data-ui-over', ''); if (areas) areas.hidden = false; if (!host.hasAttribute('data-ui-drop-label')) host.setAttribute('data-ui-drop-label', t('filesDrop', host));
      if (first && areas && speaks) appear();
    };
    // Taken from the browser, so that it does not open in place of the page, and given to nobody.
    const refuse = (e) => { if (!e.defaultPrevented) { e.preventDefault(); e.dataTransfer.dropEffect = 'none'; } };
    const over = (e) => {
      if (!has(e)) return;
      if (shut(e)) { refuse(e); return; }
      if (!off2) { offer(e); if (none()) { refuse(e); return; } }
      e.preventDefault(); const a = areaAt(e); e.dataTransfer.dropEffect = off2 || (areas && !a) ? 'none' : 'copy'; mark(a);
    };
    // Most systems end the drag themselves at Escape; where the page hears the key it does the same.
    const esc = (e) => { if (e.key !== 'Escape' || !areas || areas.hidden) return; e.preventDefault(); e.stopPropagation(); const n = depth; clear(); depth = n; off2 = true; };
    const leave = (e) => { if (has(e) && --depth <= 0) clear(); };
    const drop = (e) => {
      if (!has(e)) return;
      if (shut(e)) { e.preventDefault(); clear(); return; }
      const at = areaAt(e);
      if (!off2) offer(e);
      const offered = now, no = off2 || none() || (areas && !at);
      e.preventDefault(); clear(); if (no) return;
      // A folder comes along as a file that cannot be read.
      const entries = [...(e.dataTransfer.items || [])].filter((i) => i.kind === 'file');
      const folder = entries.map((i) => { const x = i.webkitGetAsEntry && i.webkitGetAsEntry(); return !!x && x.isDirectory; });
      const files = [...e.dataTransfer.files];
      if (folder.some(Boolean)) UI.toast(t('filesFolder', host), { kind: 'warning' });
      give(files.filter((_f, i) => !folder[i]), at ? at.getAttribute('data-ui-target') : undefined, offered, e);
    };
    const paste = (e) => { const files = [...((e.clipboardData && e.clipboardData.files) || [])]; if (!files.length || shut(e)) return;
      // A document or a table puts a picture of itself beside its text: then the text is what was meant.
      const words = e.clipboardData.getData && e.clipboardData.getData('text/plain'); // (a copied file can bring its own name as text)
      const names = words ? words.trim().split(/\s*[\r\n]+\s*/).every((x) => files.some((f) => f.name === x)) : true;
      if (words && words.trim() && !names && files.every((f) => /^image\//.test(f.type))) return;
      e.preventDefault(); give(files, undefined, null, e); };
    const picked = (e) => { const files = [...input.files]; input.value = ''; if (!off) give(files, undefined, null, e); };
    const choose = () => { if (!off) input.click(); };
    const button = o.button || (zone && zone.querySelector('[data-ui-choose]'));
    if (button) button.addEventListener('click', choose);
    const pasteOn = o.paste === true ? doc : o.paste || null;
    const on = [['dragenter', enter], ['dragover', over], ['dragleave', leave], ['drop', drop]];
    if (target) on.forEach(([type, fn]) => target.addEventListener(type, fn));
    global.addEventListener('dragend', clear); if (areas) doc.addEventListener('keydown', esc, true);
    if (pasteOn) pasteOn.addEventListener('paste', paste);
    input.addEventListener('change', picked);
    const me = { choose, take: (list, id) => give(list, id), get disabled() { return off; }, set disabled(v) { off = !!v; if (off) clear(); }, destroy() {
      if (target) on.forEach(([type, fn]) => target.removeEventListener(type, fn)); global.removeEventListener('dragend', clear); doc.removeEventListener('keydown', esc, true);
      if (pasteOn) pasteOn.removeEventListener('paste', paste);
      if (button) button.removeEventListener('click', choose);
      input.remove(); clear(); if (areas) areas.remove();
      if (zone) { zone.classList.remove('ui-drop'); zone.removeAttribute('data-ui-targets'); zones.delete(zone); }
    } };
    if (zone) zones.set(zone, me);
    return me;
  }

  /* attachments(tray, { send, maxFiles, onChange, thumbs, failed, retry }): send(file, { progress(0..1), signal })
     uploads one file and returns what the app needs of it; without send the files just wait. */
  function attachments(tray, options = {}) {
    if (trays.has(tray)) return trays.get(tray);
    options = Object.assign({}, options);
    let list = [], count = 0;
    tray.classList.add('ui-tray');
    tray.setAttribute('role', 'list');
    const tell = () => { tray.hidden = !list.length; if (options.onChange) options.onChange(me.items); };
    function start(item) {
      if (!options.send) { item.state = 'waiting'; return; }
      item.stop = new AbortController(); item.state = 'sending'; look(item);
      const progress = (n) => { if (item.state !== 'sending') return; item.bar.hidden = false; item.bar.value = Math.max(0, Math.min(1, n)); };
      Promise.resolve().then(() => options.send(item.file, { progress, signal: item.stop.signal })).then((result) => { item.result = result; item.state = 'done'; }, (e) => {
        if (item.stop.signal.aborted) return;
        global.console.error('UIComponents.attachments: ' + item.file.name, e);
        let why = options.failed;
        if (typeof why === 'function') { try { why = why(e, item.file); } catch (x) { global.console.error(x); why = ''; } }
        item.why = typeof why === 'string' ? why : '';
        item.state = 'failed'; UI.announce(item.why ? item.file.name + ': ' + item.why : t('filesFailed', tray, { name: item.file.name }), tray);
      }).then(() => { if (list.includes(item)) { look(item); tell(); } });
    }
    function look(item) {
      item.el.setAttribute('data-state', item.state);
      item.bar.hidden = item.state !== 'sending';
      item.again.hidden = item.state !== 'failed';
      item.note.textContent = item.state === 'failed' ? item.why || t('filesNotSent', tray) : item.file.size >= 0 ? sizeText(item.file.size) : '';
    }
    function remove(id) {
      const item = list.find((x) => x.id === id);
      if (!item) return;
      const next = item.el.nextElementSibling || item.el.previousElementSibling, held = item.el.contains(doc.activeElement);
      if (item.stop) item.stop.abort();
      if (item.url) URL.revokeObjectURL(item.url);
      list = list.filter((x) => x !== item);
      item.el.remove();
      if (held && next) next.querySelector('.ui-attachment__remove').focus();
      tell();
    }
    /* What the server has already, for a form that is opened again: [{ name, size, type, url, result }]. It is not sent once more. */
    function have(files) { put([...files].map((f) => ({ name: String(f.name || ''), size: f.size === undefined ? -1 : f.size, type: String(f.type || ''), url: f.url && UI.safeUrl(f.url) ? f.url : '', result: f.result })), true); }
    function add(files) { put(files, false); }
    function put(files, there) {
      const room = (options.maxFiles || Infinity) - list.length, wanted = [...files];
      if (wanted.length > room) UI.toast(t('filesMany', tray, { count: options.maxFiles }), { kind: 'warning' });
      wanted.slice(0, Math.max(0, room)).forEach((file) => {
        const item = { id: ++count, file, state: there ? 'done' : 'waiting', there }, picture = options.thumbs !== false && /^image\/(?!svg)/.test(file.type) && (!there || !!file.url);
        if (there) item.result = file.result; else if (picture) item.url = URL.createObjectURL(file);
        const thumb = picture ? node('img', { class: 'ui-attachment__thumb', alt: '' }) : node('span', { class: 'ui-attachment__thumb ui-tray__icon' }, UI.icon(/^(audio|video)\//.test(file.type) ? 'play' : options.thumbs === false && /^image\//.test(file.type) ? 'image' : 'file-text'));
        if (picture) thumb.src = there ? file.url : item.url;
        item.note = node('span', { class: 'ui-tray__note' });
        item.bar = node('progress', { class: 'ui-progress ui-tray__bar', max: 1, 'aria-label': file.name, hidden: true });
        // With the app's word for it, the button says it.
        item.again = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm' + (options.retry ? '' : ' ui-btn--icon'), type: 'button', hidden: true, 'aria-label': options.retry ? options.retry + ': ' + file.name : t('filesRetry', tray, { name: file.name }), on: { click: () => start(item) } }, options.retry || UI.icon('refresh-cw'));
        item.el = node('div', { class: 'ui-attachment', role: 'listitem' }, thumb,
          node('span', { class: 'ui-tray__text' }, node('span', { class: 'ui-attachment__name', text: file.name, title: file.name }), item.note, item.bar), item.again,
          node('button', { class: 'ui-attachment__remove', type: 'button', 'aria-label': t('filesRemove', tray, { name: file.name }), on: { click: () => remove(item.id) } }));
        list.push(item); tray.append(item.el);
        look(item); if (!there) start(item); look(item);
      });
      tell();
    }
    const me = {
      add, have, remove,
      get items() { return list.map((x) => ({ id: x.id, file: x.file, state: x.state, result: x.result, there: x.there })); },
      get busy() { return list.some((x) => x.state === 'sending'); },
      clear() { list.slice().forEach((x) => remove(x.id)); },
      destroy() { options.onChange = null; me.clear(); trays.delete(tray); }
    };
    trays.set(tray, me);
    tell();
    return me;
  }

  /* dropGuard(): a file let go outside every drop zone no longer opens in place of the page. It stands
     back from what was handled already, from file fields and from what is dragged within the page.
     links: an element, a selector or true for the page: a link let go there does not open either, also one from this page.
     Returns what undoes it. */
  function dropGuard({ links = null } = {}) {
    let inside = false;
    const link = (e) => {
      if (!links || e.defaultPrevented || !e.dataTransfer || ![...e.dataTransfer.types].includes('text/uri-list')) return false;
      const at = e.composedPath().find((n) => n.nodeType === 1); if (!at || at.closest('input, textarea') || at.isContentEditable) return false;        // a field takes the address as text
      return links === true || e.composedPath().some((n) => (typeof links === 'string' ? n.nodeType === 1 && n.matches(links) : n === links));
    };
    const stop = (e) => {
      if (link(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'none'; return; }
      if (inside || e.defaultPrevented || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
      const at = e.composedPath()[0];
      if (at && at.matches && at.matches('input[type=file]:not(:disabled)')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'none';
    };
    // Last of all, also after a handler that the app adds later: only then is it known that nobody takes the file.
    const last = (e) => { global.removeEventListener(e.type, stop); global.addEventListener(e.type, stop); };
    const start = (e) => { inside = !e.defaultPrevented; }, end = () => { inside = false; };
    // The pointer too: a dragged element that is removed never says that its drag ended, and during a drag there are no pointer events.
    const on = [['dragover', stop], ['drop', stop], ['dragstart', start], ['dragend', end], ['pointerdown', end], ['pointermove', end]];
    on.forEach(([type, fn]) => global.addEventListener(type, fn)); ['dragover', 'drop'].forEach((type) => global.addEventListener(type, last, true));
    return () => { on.forEach(([type, fn]) => global.removeEventListener(type, fn)); ['dragover', 'drop'].forEach((type) => global.removeEventListener(type, last, true)); };
  }

  UI.dropGuard = dropGuard;
  UI.dropZone = dropZone;
  UI.attachments = attachments;
  UI.fileSize = sizeText;
  UI.dropZone.sums = { accepts, sift };
  UI.part('files', /*@version*/'2.4.4', true);
})(window);
