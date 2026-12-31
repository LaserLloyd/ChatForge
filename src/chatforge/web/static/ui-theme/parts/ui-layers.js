/* GENERATED part ui-layers.js: ThemeForge 2.6.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 49710a8641ce98ae */
/* ui-layers.js: the phone's Back button, dragging and swiping, for the parts that lie over the
   page (optional part of ThemeForge; needs ui-components.js). Directions: docs/parts/layers.md

     var release = UIComponents.back(function () { closeMyPanel(); });  // Back closes it
     release();                                                          // it closed by itself
     var stop = UIComponents.drag(handle, { start, move, end });         // one pointer, any kind
     var open = UIComponents.panel(button, { content: list });           // opens at a field, a sheet on a phone
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI) { global.console.error('ui-layers.js needs ui-components.js before it'); return; }
  if (UI.back) return;
  const doc = global.document;

  /* ---- Back ----------------------------------------------------------------
     Every open layer is one history entry, and an entry carries how many layers are open at it
     ({ uiLayers: n }, beside whatever state the app keeps). Back lands on an entry with a lower
     number: the layers above that number close. Entries are put right after the current task, so
     a layer that replaces another takes its entry over instead of racing it. Going back is not
     done at once, so nothing else is decided until the browser has landed. */

  const stack = [];
  let queued = false;
  let going = 0;                     // our own way back, not landed yet
  let after = [];                    // what waits for the entries to be right
  const depth = () => (global.history.state && global.history.state.uiLayers) || 0;
  const stateWith = (n) => {
    const state = Object.assign({}, global.history.state);
    if (n) state.uiLayers = n; else delete state.uiLayers;
    return Object.keys(state).length ? state : null;
  };

  function settle() {
    queued = false;
    if (going) return;
    try {
      const want = stack.length;
      const have = depth();
      for (let n = have + 1; n <= want; n++) global.history.pushState(stateWith(n), '');
      if (have > want) {
        // A browser with nowhere to go never answers.
        going = global.setTimeout(landed, 400);
        global.history.go(want - have);
      }
    } catch (e) { /* a page that may not touch its history: Back leaves it, as before */ }
    if (!going) { const list = after; after = []; list.forEach((fn) => fn()); }
  }
  function landed() {
    global.clearTimeout(going);
    going = 0;
    settle();
  }
  function settleSoon() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(settle);
  }

  // back(fn): Back calls fn once and the layer is gone. Returns release(), for a layer that
  // closed by itself.
  function back(fn) {
    const entry = { fn };
    stack.push(entry);
    settleSoon();
    return function release() {
      const i = stack.indexOf(entry);
      if (i < 0) return;
      stack.splice(i, 1);
      settleSoon();
    };
  }

  // For an app that adds an entry of its own just after closing a layer: fn runs once Back's
  // entries are right, at once when they are already.
  back.settled = (fn) => { if (going || queued) after.push(fn); else fn(); };

  global.addEventListener('popstate', () => {
    if (going) { landed(); return; }
    const n = depth();
    while (stack.length > n) {
      const entry = stack.pop();
      try { entry.fn(); } catch (e) { global.console.error('ui-layers: closing on Back failed', e); }
    }
    // Forward, or an entry left behind: nothing is open there, so step over it.
    if (n > stack.length) settleSoon();
  });
  // A reload keeps the entry's state, but nothing is open any more.
  if (depth()) { try { global.history.replaceState(stateWith(0), ''); } catch (e) { /* as above */ } }

  /* ---- Drag ----------------------------------------------------------------
     drag(target, { filter, start, move, end, slop }): follows one mouse, pen or finger from a
     press on `target`. A move shorter than `slop` (6 px) is a click and calls nothing.
     Handlers get { x, y, dx, dy, vx, vy, event }; end also gets `cancelled`. start may return
     false to leave the press alone. Give `target` touch-action: none (or pan-x / pan-y for the
     direction the page keeps). */

  function drag(target, on) {
    const slop = on.slop === undefined ? 6 : on.slop;
    let s = null;
    const facts = (e) => ({ x: e.clientX, y: e.clientY, dx: e.clientX - s.x, dy: e.clientY - s.y, vx: s.vx, vy: s.vy, event: e });
    const down = (e) => {
      if (s && s.late && !s.moved) s = null;       // that press ended elsewhere
      if (s || (e.pointerType === 'mouse' && e.button !== 0) || (on.filter && !on.filter(e))) return;
      s = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, at: e.timeStamp, vx: 0, vy: 0, moved: false, late: !!(on.late && on.late(e)) };
      // Now, not at the first move: a quick move can leave a slim bar before it is noticed. Later where the press may turn
      // out to be a click on a link: a pointer that is followed takes the click away from it.
      if (!s.late) try { target.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
    };
    const move = (e) => {
      if (!s || e.pointerId !== s.id) return;
      // Not followed yet, so a button let go elsewhere was never heard: this is a mouse passing by.
      if (s.late && !s.moved && e.pointerType === 'mouse' && !e.buttons) { s = null; return; }
      const ms = Math.max(1, e.timeStamp - s.at);
      s.vx = 0.7 * ((e.clientX - s.lx) / ms) + 0.3 * s.vx;
      s.vy = 0.7 * ((e.clientY - s.ly) / ms) + 0.3 * s.vy;
      s.lx = e.clientX; s.ly = e.clientY; s.at = e.timeStamp;
      if (!s.moved) {
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < slop) return;
        if (on.start && on.start(facts(e)) === false) { s = null; return; }
        s.moved = true;
        if (s.late) try { target.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
        // Frames inside the page would swallow the pointer.
        doc.documentElement.setAttribute('data-ui-dragging', '');
      }
      if (on.move) on.move(facts(e));
    };
    const up = (e) => {
      if (!s || e.pointerId !== s.id) return;
      const info = Object.assign(facts(e), { cancelled: e.type !== 'pointerup' });
      const moved = s.moved;
      s = null;
      try { target.releasePointerCapture(e.pointerId); } catch (err) { /* already gone */ }
      if (!moved) return;
      doc.documentElement.removeAttribute('data-ui-dragging');
      // The click that follows a drag is not a press on the thing that was dragged.
      const eat = (c) => { c.preventDefault(); c.stopPropagation(); };
      target.addEventListener('click', eat, { capture: true, once: true });
      global.setTimeout(() => target.removeEventListener('click', eat, true), 0);
      if (on.end) on.end(info);
    };
    const pairs = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
    pairs.forEach(([type, fn]) => target.addEventListener(type, fn));
    return function stop() {
      pairs.forEach(([type, fn]) => target.removeEventListener(type, fn));
      if (s && s.moved) doc.documentElement.removeAttribute('data-ui-dragging');
      s = null;
    };
  }

  // What a drag uncovers can be a picture or a link right where the press began. The browser would
  // start dragging that instead, and cancel this one.
  doc.addEventListener('dragstart', (e) => { if (doc.documentElement.hasAttribute('data-ui-dragging')) e.preventDefault(); }, true);

  const reducedMotion = UI.still;

  /* ---- A panel at a field --------------------------------------------------
     panel(at, { content, label, title, className, sheet, match, above, focus, onClose }): what a field or a button opens, under
     it (above: over it where there is room), or on a phone as a sheet from below with `title` over it. A second press on `at` is the caller's to
     answer. Returns { node, sheet, place(), close() }. */

  const phone = () => global.matchMedia('(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 499px)').matches;
  const panels = [];                 // the open ones; the last is on top
  const STOPS = 'button, input, select, textarea, a[href], [tabindex]';

  function panel(at, options = {}) {
    const sheet = options.sheet === undefined ? phone() : !!options.sheet;
    const { node } = UI, content = [].concat(options.content);
    const kind = options.className ? ' ' + options.className : '';
    const pop = sheet
      ? node('dialog', { class: 'ui-dialog ui-dialog--sheet' + kind, 'aria-label': options.label, closedby: 'any' },
        node('button', { class: 'ui-dialog__handle', type: 'button', tabindex: -1, 'aria-label': UI.t('close') }),
        node('div', { class: 'ui-dialog__header' }, node('h2', { class: 'ui-dialog__title', text: options.title || options.label || '' }), node('button', { class: 'ui-dialog__close', type: 'button', 'aria-label': UI.t('close') })), content)
      : node('div', { class: 'ui-popover' + kind, popover: 'manual', role: 'group', 'aria-label': options.label }, content);
    const eye = global.visualViewport, st = pop.style;
    let open = true, up = null, home = '', frame = 0;

    function place() {
      const view = eye ? { x: eye.offsetLeft, y: eye.offsetTop, w: eye.width, h: eye.height } : { x: 0, y: 0, w: global.innerWidth, h: global.innerHeight };
      if (sheet) {                                       // above the keyboard of a phone
        st.marginBlockEnd = Math.max(0, global.innerHeight - view.y - view.h) + 'px';
        st.maxHeight = view.h * .92 + 'px';
        return;
      }
      const a = at.getBoundingClientRect(), rtl = global.getComputedStyle(at).direction === 'rtl';
      const below = view.y + view.h - a.bottom - 14, above = a.top - view.y - 14;
      if (options.match) st.minWidth = Math.min(a.width, view.w - 16) + 'px';
      st.maxHeight = 'none';
      // The side it opened to stays, or it would jump while a search makes it shorter.
      if (up === null) up = options.above ? above > Math.min(below, 240) : pop.offsetHeight > below && above > below;
      st.maxHeight = Math.max(120, up ? above : below) + 'px';
      const w = pop.offsetWidth, x = rtl ? a.right - w : a.left;
      st.left = Math.max(view.x + 8, Math.min(x, view.x + view.w - w - 8)) + 'px';
      st.top = (up ? a.top - 6 - pop.offsetHeight : a.bottom + 6) + 'px';
    }
    // A field moves without a word to anybody, as when the page above it grows: so it is looked at with each drawing.
    function follow() {
      const a = at.getBoundingClientRect(), now = [a.left, a.top, a.width, a.height].map(Math.round).join();
      if (!at.isConnected || !a.width || a.bottom < 0 || a.top > global.innerHeight) { close(); return; }
      if (now !== home) { home = now; place(); }
      frame = global.requestAnimationFrame(follow);
    }
    const press = (e) => { if (!pop.contains(e.target) && !at.contains(e.target)) close(); };
    const key = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        if (panels[panels.length - 1] !== pop) return;       // one that opened from inside this one goes first
        e.preventDefault(); e.stopPropagation(); close();
      } else if (e.key === 'Tab' && !sheet && e.target.closest && e.target.closest('.ui-popover, dialog[open]') === pop) {
        // Past its last field the panel closes, and the browser goes on from `at`.
        const stops = [...pop.querySelectorAll(STOPS)].filter((n) => n.tabIndex >= 0 && !n.disabled && n.getClientRects().length);
        if (e.target === stops[e.shiftKey ? 0 : stops.length - 1] || !stops.includes(e.target)) close();
      }
    };
    function close() {
      if (!open) return;
      open = false;
      panels.splice(panels.indexOf(pop), 1);
      const held = pop.contains(doc.activeElement) || doc.activeElement === doc.body;
      global.cancelAnimationFrame(frame);
      doc.removeEventListener('pointerdown', press, true);
      doc.removeEventListener('keydown', key);
      if (eye) ['resize', 'scroll'].forEach((type) => eye.removeEventListener(type, place));
      if (sheet) { if (pop.open) pop.close(); } else if (pop.matches(':popover-open')) pop.hidePopover();
      pop.inert = true;                                  // it only fades from here on
      Promise.allSettled((pop.getAnimations ? pop.getAnimations() : []).map((a) => a.finished)).then(() => pop.remove());
      if (held && at.isConnected) (options.back || at).focus({ preventScroll: true });
      if (options.onClose) options.onClose();
    }

    panels.push(pop);
    pop.dir = global.getComputedStyle(at).direction;
    const modal = [...doc.querySelectorAll('dialog[open]')].filter((d) => d.matches(':modal')).pop();
    (at.closest('dialog[open], [popover]') || modal || doc.body).append(pop);
    if (sheet) {
      pop.addEventListener('close', close);
      pop.showModal();
    } else {
      Object.assign(st, { position: 'fixed', margin: '0', inset: 'auto' });
      pop.addEventListener('toggle', (e) => { if (e.newState === 'closed') close(); });
      pop.showPopover();
      doc.addEventListener('pointerdown', press, true);
      doc.addEventListener('keydown', key);
      follow();
    }
    if (eye) ['resize', 'scroll'].forEach((type) => eye.addEventListener(type, place));
    place();
    if (options.focus) options.focus.focus({ preventScroll: true });
    return { node: pop, sheet, place, close, get open() { return open; } };
  }

  /* ---- Drawn in place of a native field --------------------------------------
     standIn(native, { box, field, under, empty, sync, key }): the native field stays in the page, unseen, and stays the one
     that knows the value; `field` in `box` is what people see and use. sync() is called when the native one may say
     something else. Returns { mirror(), name(), release() }. */

  let labels = 0;
  // What names a field: its label, without the text of the controls inside it.
  function nameOf(native) {
    const label = native.labels && native.labels[0], by = native.getAttribute('aria-labelledby');
    if (by) return { by, text: by.split(/\s+/).map((id) => { const n = doc.getElementById(id); return n ? n.textContent.trim() : ''; }).join(' ').trim() };
    if (native.hasAttribute('aria-label') || !label) return { text: native.getAttribute('aria-label') || native.title || '' };
    const own = label.contains(native) ? label.querySelector('.ui-label') : label;
    if (own) { if (!own.id) own.id = 'ui-label-' + (++labels); return { by: own.id, text: own.textContent.trim() }; }
    const words = label.cloneNode(true);
    words.querySelectorAll('select, input, textarea, button, .ui-combo, .ui-date, .ui-help, .ui-error').forEach((n) => n.remove());
    return { text: words.textContent.replace(/\s+/g, ' ').trim() };
  }

  // hear(native, props, sync): a script that sets the value tells nobody, nor does a form that is reset. Returns what ends it.
  function hear(native, props, sync, also) {
    const reset = (e) => { if (e.target === native.form) global.setTimeout(sync, 0); };
    const watch = new global.MutationObserver(sync);
    [native, also].filter(Boolean).forEach((n) => watch.observe(n, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'readonly', 'aria-invalid', 'aria-describedby', 'aria-label', 'required', 'label', 'selected', 'min', 'max', 'step'] }));
    native.addEventListener('change', sync);
    doc.addEventListener('reset', reset);
    doc.addEventListener('ui-strings', sync);
    props.forEach((k) => {
      const was = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(native), k);
      Object.defineProperty(native, k, { configurable: true, enumerable: true, get() { return was.get.call(native); }, set(v) { was.set.call(native, v); sync(); } });
    });
    return () => {
      watch.disconnect(); native.removeEventListener('change', sync); doc.removeEventListener('reset', reset); doc.removeEventListener('ui-strings', sync);
      props.forEach((k) => { delete native[k]; });
    };
  }

  function standIn(native, o) {
    const { box, field, under } = o;
    let complaint = false;
    const mirror = () => {
      const name = nameOf(native);
      if (name.by) { field.setAttribute('aria-labelledby', name.by); field.removeAttribute('aria-label'); } else { field.setAttribute('aria-label', name.text || UI.t(o.empty || 'pickerLabel', native)); field.removeAttribute('aria-labelledby'); }
      ['aria-invalid', 'aria-describedby'].forEach((k) => { if (native.hasAttribute(k)) field.setAttribute(k, native.getAttribute(k)); else field.removeAttribute(k); });
      if (native.required) field.setAttribute('aria-required', 'true'); else field.removeAttribute('aria-required');
      field.disabled = native.disabled;
    };
    // As wide as the native field was: all of its place, or what it needed itself.
    if (box && !o.full) {
      const css = global.getComputedStyle(native), rect = native.getBoundingClientRect(), place = native.parentElement, inner = global.getComputedStyle(place);
      const full = rect.width ? rect.width >= place.clientWidth - parseFloat(inner.paddingLeft) - parseFloat(inner.paddingRight) - 2 : css.width !== 'auto';
      if (native.style.width) box.style.width = native.style.width;
      else if (!full) { box.setAttribute('data-ui-fit', ''); if (rect.width) box.style.minWidth = rect.width / 16 + 'rem'; }
    }
    native.classList.add(under);
    native.tabIndex = -1;
    native.setAttribute('aria-hidden', 'true');
    if (box) native.after(box);
    const onFocus = () => { if (!complaint) field.focus(); };
    // The browser says "please fill this in" at the native field, and only for as long as that has the focus.
    const onInvalid = () => { complaint = true; global.setTimeout(() => { complaint = false; }, 0); };
    const onKey = (e) => { if (e.key === 'Tab' || e.ctrlKey || e.metaKey) return; e.preventDefault(); field.focus(); o.key(new KeyboardEvent('keydown', { key: e.key, altKey: e.altKey, cancelable: true })); };
    native.addEventListener('focus', onFocus);
    native.addEventListener('invalid', onInvalid);
    native.addEventListener('keydown', onKey);
    // The framework that made the native field may move it or take it away.
    const gone = new global.MutationObserver(() => { if (!native.isConnected) o.gone(); else if (box && native.nextSibling !== box) native.after(box); });
    gone.observe(native.parentNode, { childList: true });
    return {
      mirror, name: () => nameOf(native).text,
      release() {
        gone.disconnect();
        native.removeEventListener('focus', onFocus); native.removeEventListener('invalid', onInvalid); native.removeEventListener('keydown', onKey);
        native.classList.remove(under); native.removeAttribute('aria-hidden'); native.removeAttribute('tabindex');
        if (box) box.remove();
      }
    };
  }

  UI.standIn = standIn;
  UI.standIn.hear = hear;
  UI.standIn.nameOf = nameOf;
  UI.back = back;
  UI.drag = drag;
  UI.panel = panel;
  UI.panel.phone = phone;
  UI.reducedMotion = reducedMotion;

  /* ---- Core's sheets and drawers: Back closes them ------------------------- */

  const held = new WeakMap();
  // `toggle` on a dialog is newer than dialogs are, so the open attribute is watched instead.
  new global.MutationObserver((list) => {
    list.forEach((m) => {
      const d = m.target;
      if (d.tagName !== 'DIALOG' || !(d.classList.contains('ui-dialog--sheet') || d.classList.contains('ui-drawer'))) return;
      if (d.open && !held.has(d)) {
        held.set(d, back(() => { held.delete(d); if (d.open) d.close('cancel'); }));
      } else if (!d.open && held.has(d)) {
        const release = held.get(d);
        held.delete(d);
        release();
      }
    });
  }).observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
  UI.part('layers', /*@version*/'2.6.3', false);
})(window);
