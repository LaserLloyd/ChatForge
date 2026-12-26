/* GENERATED part ui-layers.js: ThemeForge 2.4.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 77e126cc4a750d8b */
/* ui-layers.js: the phone's Back button, dragging and swiping, for the parts that lie over the
   page (optional part of ThemeForge; needs ui-components.js). Directions: docs/parts/layers.md

     var release = UIComponents.back(function () { closeMyPanel(); });  // Back closes it
     release();                                                          // it closed by itself
     var stop = UIComponents.drag(handle, { start, move, end });         // one pointer, any kind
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

  const reducedMotion = () => {
    if (doc.documentElement.getAttribute('data-motion') === 'reduce') return true;
    try { return global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };

  UI.back = back;
  UI.drag = drag;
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
  UI.part('layers', /*@version*/'2.4.3', false);
})(window);
