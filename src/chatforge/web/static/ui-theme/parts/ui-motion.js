/* GENERATED part ui-motion.js: ThemeForge 2.4.4, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 5e405db5c4eab4a9 */
/* ui-motion.js: making a movement for any character of ui-stage.js with sliders and a time line, no code
   (optional part of ThemeForge; needs ui-layers.js and ui-stage.js).
   Directions: docs/parts/motion.md

     const m = UIComponents.motion(host, { rig, clip: 'tuckIn', onSave: ({ rig, file }) => keep(rig) });
     const e = UIComponents.motion.edit(rig, 'nod'); e.set('tracks', 'head.nod', 300, 1); rig = e.save();
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage || !UI.drag) { global.console.error('ui-motion.js needs ui-layers.js and ui-stage.js of the same release before it'); return; }
  if (UI.motion) return;
  const doc = global.document, { node } = UI, { cleanClip, keyed } = UI.stage.sums;
  const KINDS = ['tracks', 'swap', 'hide', 'order', 'mask'], EASES = ['', 'linear', 'snap', 'hold'], MOST = { length: 60000, keys: 400, undo: 100 };
  const NAME = /^[A-Za-z][\w-]{0,59}$/, KEY = /^[\w.-]{1,80}$/, BAD = ['__proto__', 'constructor', 'prototype'];
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), copy = (v) => JSON.parse(JSON.stringify(v)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const uniq = (l) => [...new Set(l)], good = (k) => typeof k === 'string' && KEY.test(k) && !BAD.includes(k);
  const fill = (s, ...v) => s.replace(/\{(\d)\}/g, (m, i) => v[i]);

  const WORDS = {
    name: 'Name', length: 'Length in ms', when: 'Plays by itself', never: 'only when asked', play: 'Play', pause: 'Pause', time: 'Time', undo: 'Undo', redo: 'Redo', add: 'Add a row', addNow: 'Add', start: 'Start from', startNow: 'Use', record: 'Record with the slider',
    recordHint: 'Hold the slider and move it: the time line runs until you let go.', recordAll: 'Record', recordStop: 'Stop recording', deskHint: 'Move any slider, two at once if you like. The movement repeats until you stop.', video: 'Save as video', filming: 'Recording the video…', mark: 'Mark', sound: 'Sound', noSound: 'none', addKey: 'Add a point here', removeRow: 'Remove the row', removeKey: 'Remove the point', at: 'At ms', value: 'Value', ease: 'How it gets there', letGo: 'let go', yes: 'hidden', no: 'shown',
    eases: { '': 'soft', linear: 'even', snap: 'quick', hold: 'jump' }, kinds: { tracks: 'Move', swap: 'Drawing', hide: 'Hide', order: 'Depth', mask: 'Cut to' }, save: 'Save', copy: 'Copy as text', copied: 'Copied', copyFailed: 'Could not copy', file: 'Save as a file', load: 'Open a file',
    empty: 'Nothing moves yet. Add a row, or start from one of the ready movements.', fine: 'No problems found.', badName: 'Use letters, digits, - and _ for the name.', saved: 'Saved.', point: '{0}, {1} ms, {2}',
    startsOff: '{0} does not start at 0: the character jumps when it begins.', endsOff: '{0} does not end at 0: the character jumps back at the end.', stuck: '{0} is not let go: it springs back at the end.', unknownPart: 'This character has no {0}: that row does nothing here.', noFit: 'This movement needs parts this character does not have.', skipped: 'Left out, because this character has no {0}.', notClip: 'That file is not a movement.', newer: 'That movement needs a newer ThemeForge.'
  };

  /* Ready movements to begin with. They use channels nearly every character has. */
  const STARTERS = {
    nod: { length: 900, tracks: { 'head.nod': [[0, 0], [180, .7], [360, -.1], [560, .5], [900, 0]] } },
    shake: { length: 1000, tracks: { 'head.turn': [[0, 0], [160, -.7], [400, .7], [640, -.5], [1000, 0]] } },
    hop: { length: 700, tracks: { 'body.rise': [[0, 0], [120, -.4], [300, 1.1, 'snap'], [520, -.3], [700, 0]] } },
    lookAround: { length: 2600, tracks: { 'eyes.x': [[0, 0], [250, -1], [1000, -1], [1300, 1], [2200, 1], [2600, 0]], 'head.turn': [[0, 0], [450, -.5], [1050, -.5], [1550, .5], [2250, .5], [2600, 0]] } },
    peekaboo: { length: 2000, tracks: { 'head.nod': [[0, 0], [300, 1], [1300, 1], [1600, -.2], [2000, 0]], lids: [[0, 0], [250, 1], [1300, 1], [1420, 0], [2000, 0]] } }
  };

  /* What a character can do: its channels, and every name a row can use. */
  function offer(rig) {
    const channels = [], tags = [];
    rig.parts.forEach((p) => { channels.push(...Object.keys(p.moves || {})); if (p.swap && p.swap.by && p.swap.by !== 'mouth') channels.push(p.swap.by); tags.push(p.id, ...(p.tags || [])); });
    const all = uniq(tags).filter(good), of = (t) => rig.parts.filter((p) => p.id === t || (p.tags || []).includes(t));
    return { channels: uniq(channels).filter(good), tags: all, drawings: (t) => uniq(of(t).flatMap((p) => Object.keys(p.arts || {}))) };
  }

  /* Fewer points that say the same (Ramer, Douglas and Peucker): what a hand draws has a point for every picture. */
  function thin(points, most = .03) {
    if (points.length < 3) return points.slice();
    const [a, b] = [points[0], points[points.length - 1]]; let far = 0, where = 0;
    for (let i = 1; i < points.length - 1; i++) { const v = a[1] + (b[1] - a[1]) * ((points[i][0] - a[0]) / ((b[0] - a[0]) || 1)), d = Math.abs(points[i][1] - v); if (d > far) { far = d; where = i; } }
    return far <= most ? [a, b] : thin(points.slice(0, where + 1), most).slice(0, -1).concat(thin(points.slice(where), most));
  }

  /* No row longer than what the screen and a phone can take: it is thinned until it fits, so the end stays. */
  function fit(clip) {
    if (clip) Object.keys(clip.tracks).forEach((k) => { let l = clip.tracks[k]; for (let m = .02; l.length > MOST.keys && m < 2; m *= 1.6) l = thin(l, m); clip.tracks[k] = l.slice(0, MOST.keys); });
    if (clip) { ['swap', 'hide', 'order', 'mask'].forEach((kind) => Object.keys(clip[kind]).forEach((k) => { const l = clip[kind][k]; if (l.length > MOST.keys) clip[kind][k] = l.slice(0, MOST.keys - 1).concat(l.slice(-1)); })); clip.marks = clip.marks.slice(0, MOST.keys); }
    return clip;
  }

  const needs = (clip) => ({ channels: Object.keys(clip.tracks), tags: uniq(['swap', 'hide', 'order', 'mask'].flatMap((k) => Object.keys(clip[k]))) });

  /* apply(rig, file): the character with the movement in it, and what had to be left out. */
  function apply(given, file, words = WORDS) {
    if (!file || file.format !== 'forge-clip') throw new Error(words.notClip); if (!(file.version >= 1)) throw new Error(words.notClip); if (file.version > 1) throw new Error(words.newer);
    const clip = fit(cleanClip(file.clip)); if (!clip || !NAME.test(file.name) || BAD.includes(file.name)) throw new Error(words.notClip);
    const { rig } = UI.stage.check(given), can = offer(rig), notes = []; let kept = 0;
    KINDS.forEach((kind) => Object.keys(clip[kind]).forEach((k) => { if ((kind === 'tracks' ? can.channels : can.tags).includes(k)) kept++; else { delete clip[kind][k]; notes.push(fill(words.skipped, k)); } }));
    if (!kept) throw new Error(words.noFit);
    rig.clips[file.name] = clip; return { rig, notes };
  }

  /* ---- The movement as data, without a screen ---- */
  function edit(given, name = 'mine', words = WORDS) {
    let rig = UI.stage.check(given).rig; const can = offer(rig), blank = { length: 1200, layer: 'gesture' }, listeners = [];
    if (!NAME.test(name) || BAD.includes(name)) throw new Error(words.badName);
    let clip = fit(cleanClip(own(rig.clips, name) ? copy(rig.clips[name]) : own(STARTERS, name) ? copy(STARTERS[name]) : blank)), past = [], ahead = [], held = false;
    const tell = () => listeners.forEach((f) => { try { f(me); } catch (e) { global.console.error(e); } });
    /* Every change goes through here. While something is held (a drag, a recording) it is one step back, not a hundred. */
    const snap = () => JSON.stringify([clip, name]);
    const change = (fn) => { const before = snap(), r = fn(); if (snap() === before) return r; if (held !== true) { past.push(before); if (past.length > MOST.undo) past.shift(); if (held === 'first') held = true; } ahead = []; tell(); return r; };
    const list = (kind, key) => (kind === 'marks' ? clip.marks : KINDS.includes(kind) && own(clip[kind], key) ? clip[kind][key] : []);
    const time = (ms) => Math.round(clamp(Number(ms) || 0, 0, clip.length));
    const worth = (kind, v) => {
      if (kind === 'tracks') { if (!Number.isFinite(+v)) throw new Error('a value is a number'); return Math.round(clamp(+v, -1.25, 1.25) * 1000) / 1000; }
      if (kind === 'hide') return !!v; if (kind === 'marks') return String(v).slice(0, 60);
      if (v === null || v === '') return null; if (kind === 'order') { if (!Number.isFinite(+v)) throw new Error('a depth is a number'); return +v; } return String(v);
    };
    const step = (from, to) => { if (!from.length) return false; to.push(snap()); [clip, name] = JSON.parse(from.pop()); held = false; tell(); return true; };
    const me = {
      get name() { return name; }, set name(n) { if (!NAME.test(n) || BAD.includes(n)) throw new Error(words.badName); change(() => { name = n; }); },
      get clip() { return copy(clip); }, get rig() { return copy(rig); }, get clips() { return Object.keys(rig.clips); }, offer: can,
      rows() { return KINDS.flatMap((kind) => Object.keys(clip[kind]).map((key) => ({ kind, key, keys: copy(clip[kind][key]) }))).concat(clip.marks.length ? [{ kind: 'marks', key: '', keys: copy(clip.marks) }] : []); },
      /* Put a point: one at the same moment is replaced. Gives back its place in the row. */
      set(kind, key, ms, value, ease) {
        if (kind !== 'marks' && (!KINDS.includes(kind) || !good(key))) throw new Error('no such row');
        const k = [time(ms), worth(kind, value)], old = list(kind, key).find((x) => x[0] === k[0]), e = ease === undefined ? old && old[2] : ease; if (kind === 'tracks' && EASES.includes(e) && e) k.push(e);
        return change(() => { const l = list(kind, key).filter((x) => x[0] !== k[0]); if (l.length >= MOST.keys) throw new Error('too many points'); l.push(k); l.sort((a, b) => a[0] - b[0]); if (kind === 'marks') clip.marks = l; else clip[kind][key] = l; return l.indexOf(k); });
      },
      move(kind, key, i, ms, value) { const l = list(kind, key), k = l[i]; if (!k) return -1; const v = value === undefined ? k[1] : worth(kind, value); return change(() => { const n = [time(ms), v].concat(k.slice(2)), rest = l.filter((x) => x !== k && x[0] !== n[0]).concat([n]).sort((a, b) => a[0] - b[0]); if (kind === 'marks') clip.marks = rest; else clip[kind][key] = rest; return rest.indexOf(n); }); },
      /* Without a place it takes the row away. */
      remove(kind, key, i) { change(() => { const l = i === undefined ? [] : list(kind, key).filter((x, n) => n !== i); if (kind === 'marks') clip.marks = l; else if (KINDS.includes(kind)) { if (l.length) clip[kind][key] = l; else delete clip[kind][key]; } }); return me; },
      /* What a hand drew between two moments takes the place of what was there. */
      record(key, points) { if (!good(key) || points.length < 2) return me; const p = thin(points.map(([ms, v]) => [time(ms), worth('tracks', v)]).filter((x, i, l) => !i || x[0] > l[i - 1][0])), a = p[0][0], b = p[p.length - 1][0]; change(() => { clip.tracks[key] = list('tracks', key).filter((x) => x[0] < a || x[0] > b).concat(p.map((x) => [x[0], x[1], 'linear'])).sort((x, y) => x[0] - y[0]); fit(clip); }); return me; },
      value(kind, key, ms) { const l = list(kind, key); return kind === 'tracks' ? (l.length ? Number(keyed(l, ms)) || 0 : 0) : l.reduce((v, x) => (x[0] <= ms ? x[1] : v), null); },
      /* length (what lies after it moves to the end), layer, priority, interrupt, trigger. */
      about(more) { change(() => { const n = cleanClip(Object.assign(copy(clip), more)); if (!n) throw new Error('a movement needs a length'); const cut = (l) => { const seen = new Map(); l.forEach((x) => { const y = x.slice(); y[0] = Math.min(y[0], n.length); seen.set(y[0], y); }); return [...seen.values()]; }; KINDS.forEach((k) => Object.keys(n[k]).forEach((x) => { n[k][x] = cut(n[k][x]); })); n.marks = cut(n.marks); clip = n; }); return me; },
      from(what) { const c = fit(cleanClip(typeof what === 'string' ? copy((own(rig.clips, what) && rig.clips[what]) || STARTERS[what] || null) : what)); if (!c) return false; change(() => { clip = c; }); return true; },
      hold(on) { held = on ? 'first' : false; return me; }, undo: () => step(past, ahead), redo: () => step(ahead, past), get can() { return { undo: past.length > 0, redo: ahead.length > 0 }; },
      /* What would look wrong, in words, each with its row. */
      check() {
        const out = [], say = (kind, key, text) => out.push({ kind, key, text });
        me.rows().forEach(({ kind, key, keys }) => {
          if (kind === 'marks') return; const last = keys[keys.length - 1][1];
          if (!(kind === 'tracks' ? can.channels : can.tags).includes(key)) say(kind, key, fill(words.unknownPart, key));
          else if (kind === 'tracks') { if (Math.abs(me.value(kind, key, 0)) > .02) say(kind, key, fill(words.startsOff, key)); if (Math.abs(me.value(kind, key, clip.length)) > .02) say(kind, key, fill(words.endsOff, key)); }
          else if (last !== null && last !== false) say(kind, key, fill(words.stuck, key));
        });
        return out;
      },
      file() { return { format: 'forge-clip', version: 1, name, needs: needs(clip), clip: copy(clip) }; },
      /* The character with this movement in it; it stays in there for the next one. */
      save() { const r = copy(rig); r.clips[name] = copy(clip); rig = UI.stage.check(r).rig; return copy(rig); },
      on(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
    };
    return me;
  }

  /* ---- The screen ---- */
  let count = 0;
  function motion(host, options = {}) {
    const o = Object.assign({ clip: 'mine' }, options), w = Object.assign({}, WORDS, o.words), id = 'ui-motion-' + (++count);
    const e = edit(o.rig, o.clip, w); let now = 0, running = false, raf = 0, before = 0, picked = null, take = null, over = false, off = null, live = null, passed = 0;
    const sounds = Object.assign({}, o.sounds), heard = new Map();           // live: the sliders being recorded, by channel; passed: marks up to here have sounded
    const button = (text, click, more = {}) => node('button', Object.assign({ class: 'ui-btn ui-btn--sm', type: 'button', on: { click } }, more), text);
    const labelled = (text, control) => node('label', { class: 'ui-motion__field' }, node('span', {}, text), control);
    const select = (list, value, change, more = {}) => { const s = node('select', Object.assign({ class: 'ui-select' }, more), ...list.map((x) => (x.group ? node('optgroup', { label: x.group }, ...x.items.map((y) => node('option', { value: y[0] }, y[1]))) : node('option', { value: x[0] }, x[1])))); s.value = value; s.addEventListener('change', () => change(s.value)); return s; };
    const input = (type, value, change, more = {}) => { const i = node('input', Object.assign({ class: 'ui-input', type }, more)); i.value = value; i.addEventListener('change', () => change(i.value)); return i; };

    const seat = node('div', { class: 'ui-motion__stage' }), bar = node('div', { class: 'ui-motion__bar' }), about = node('div', { class: 'ui-motion__about' }), rows = node('div', { class: 'ui-motion__rows', role: 'group', 'aria-label': w.time }), key = node('div', { class: 'ui-motion__key' }), notes = node('ul', { class: 'ui-motion__notes' }), said = node('p', { class: 'ui-motion__said', role: 'status' });
    const play = button(w.play, () => (running ? halt() : run()), { class: 'ui-btn ui-btn--primary ui-btn--sm' }), undo = button(w.undo, () => { settle(); e.undo(); }), redo = button(w.redo, () => { settle(); e.redo(); });
    const record = button(w.recordAll, () => (live ? halt() : startDesk()), { 'aria-pressed': 'false', id: id + '-record' }), desk = node('div', { class: 'ui-motion__desk', role: 'group', 'aria-label': w.recordAll, hidden: true });
    /* A choice and its button: with the arrow keys a list changes at every step. */
    const choose = (list, value, label, go, fn, name) => { const s = select(list, value, () => {}, { 'aria-label': label, id: id + '-' + name }); return node('span', { class: 'ui-motion__pair' }, s, button(go, () => { if (s.value !== value) fn(s.value); }, { id: id + '-' + name + '-go' })); };
    const scrub = node('input', { type: 'range', class: 'ui-motion__time', min: 0, step: 10, 'aria-label': w.time, on: { input: () => { const to = +scrub.value; halt(); show(to); } } }), clock = node('output', { class: 'ui-motion__clock' });
    const pick = node('input', { type: 'file', accept: '.json,application/json', hidden: true, on: { change: async () => { const f = pick.files[0]; pick.value = ''; if (f) await open(f); } } });
    const foot = node('div', { class: 'ui-motion__bar' }, button(w.save, save, { class: 'ui-btn ui-btn--primary ui-btn--sm' }), button(w.copy, async () => tell((await UI.copy(JSON.stringify(e.file(), null, 1))) ? w.copied : w.copyFailed)), button(w.file, download), button(w.load, () => pick.click()), pick);
    const el = node('div', { class: 'ui-motion', tabindex: -1, on: { keydown: keys } }, node('div', { class: 'ui-motion__top' }, seat, about), bar, desk, node('div', { class: 'ui-motion__ruler' }, clock, scrub), rows, key, notes, foot, said);
    host.append(el);
    const bot = UI.stage(seat, { avatar: e.rig, clock: 'manual', ring: false }); bot.ready.then(() => { if (!over) show(now); });

    const tell = (text) => { said.textContent = text; }, gone = new global.AbortController();
    if (bot.supports().film) {
      const video = button(w.video, async () => {
        if (video.getAttribute('aria-disabled')) return;
        halt(); video.setAttribute('aria-disabled', 'true'); tell(w.filming);
        try { const f = await bot.film(e.clip, { signal: gone.signal }); give(f.blob, e.name + '.' + f.ext); tell(w.saved); } catch (x) { tell(x.message); }
        video.removeAttribute('aria-disabled');
      });
      foot.insertBefore(video, pick);
    }
    const place = (ms) => (100 * ms) / e.clip.length + '%';
    function show(ms, dt = 0) {
      const c = e.clip; now = clamp(ms, 0, c.length); scrub.value = now; clock.textContent = Math.round(now) + ' ms'; el.style.setProperty('--ui-motion-now', String(now / c.length));
      // A slider being recorded shows where the hand is; the others follow their rows, so that a key starts from there.
      if (live) live.forEach((s) => { if (s.points) c.tracks[s.key] = [[0, +s.input.value]]; else s.input.value = e.value('tracks', s.key, now); });
      bot.pose(c, now, dt);
    }
    /* ended: the movement ran out by itself, so what it just sounded may finish. */
    /* A take ends before anything else changes the movement; a preview that only plays goes on. */
    const settle = () => { if (live || take) halt(); };
    function halt(ended) { if (ended !== true) hush(); if (!running) return; running = false; global.cancelAnimationFrame(raf); play.textContent = w.play; if (take) finish(); if (live) stopDesk(); }
    function run() { if (running || over) return; running = true; before = 0; if (now >= e.clip.length - 5) now = 0; passed = now - 1; play.textContent = w.pause; raf = global.requestAnimationFrame(tick); }
    function tick(at) {
      if (!running || over) return; const dt = before ? Math.min(100, at - before) : 0, end = e.clip.length; before = at; let next = now + dt;
      if (take) take.points.push([Math.min(next, end), +take.from.value]);
      if (live) live.forEach((s) => { const p = s.points, at = Math.min(next, end); if (p && at > p[p.length - 1][0]) p.push([at, +s.input.value]); });
      ring(Math.min(next, end));
      if (next >= end) {
        if (take) { show(end, dt / 1000); halt(true); return; }
        if (!live && o.loop === false) { show(end); halt(true); return; }
        next %= end; passed = -1; ring(next);
        // Round again: what a slider drew up to the end is kept, and it goes on from the start.
        if (live) live.forEach((s) => { if (s.points) { keep(s); s.points = [[0, +s.input.value]]; } });
      }
      show(next, Math.max(.001, dt / 1000)); raf = global.requestAnimationFrame(tick);
    }
    function finish() { const t = take; take = null; e.record(t.key, t.points); }

    /* The marks the preview has just passed; only a running time line gets here, never a hand on it. */
    function ring(to) {
      e.clip.marks.forEach(([ms, name]) => {
        if (ms <= passed || ms > to || !own(sounds, name)) return;
        try {
          if (typeof sounds[name] === 'function') { sounds[name](); return; }
          let a = heard.get(name); if (!a) { if (!UI.safeUrl(sounds[name])) return; a = new global.Audio(sounds[name]); heard.set(name, a); } a.currentTime = 0; const p = a.play(); if (p) p.catch(() => {});
        } catch (x) { global.console.warn('motion: the sound ' + name + ': ' + x.message); }
      });
      passed = to;
    }
    function hush() { heard.forEach((a) => a.pause()); }

    /* One take for any number of sliders. Each records while a finger or the mouse holds it, or, moved by keys, until the focus
       leaves it; the rest of its row, and the rows nobody touched, stay as they are. The whole take is one step back. */
    const keep = (s) => { const p = s.points; if (!p) return; if (p.length < 2) p.push([p[0][0] + 10, p[0][1]]); e.record(s.key, p); };
    // Where the hand let go counts, also when the page was too slow to draw a moment of the movement.
    const lift = (s) => { const p = s.points, l = p && p[p.length - 1], v = +s.input.value; if (l && l[1] !== v) p.push([Math.max(now, l[0] + 10), v]); keep(s); s.points = null; };
    function startDesk() {
      halt(); const keys = Object.keys(e.clip.tracks); if (!keys.length || over) return;
      live = new Map(); e.hold(true); record.textContent = w.recordStop; record.setAttribute('aria-pressed', 'true');
      desk.replaceChildren(...keys.map((k, n) => {
        const s = { key: k, points: null }, begin = () => { if (!s.points) s.points = [[now, +s.input.value]]; };
        s.input = node('input', { type: 'range', class: 'ui-motion__value', id: id + '-rec-' + n, min: -1.25, max: 1.25, step: .01, on: { pointerdown: begin, input: begin, pointerup: () => lift(s), pointercancel: () => lift(s), blur: () => { if (live) lift(s); } } });
        s.input.value = e.value('tracks', k, now); live.set(k, s); return labelled(k, s.input);
      }), node('small', {}, w.deskHint));
      // The rows are not drawn during a take, so their points are not where they seem: hands off until it is over.
      rows.inert = key.inert = about.inert = true; desk.hidden = false; run();
    }
    function stopDesk() {
      const sliders = live, focused = desk.contains(doc.activeElement); sliders.forEach(lift); live = null; e.hold(false); rows.inert = key.inert = about.inert = false;
      desk.hidden = true; desk.replaceChildren(); record.textContent = w.recordAll; record.setAttribute('aria-pressed', 'false');
      if (focused) record.focus({ preventScroll: true }); draw();
    }

    /* Which rows can be added: only what this character has. */
    const rowName = (r) => (r.kind === 'tracks' ? r.key : r.kind === 'marks' ? 'marks' : w.kinds[r.kind] + ': ' + r.key);
    const markName = () => Object.keys(sounds)[0] || 'mark';
    function addRow(v) { const at = v.indexOf(':'), kind = v.slice(0, at), k = v.slice(at + 1); if (kind === 'marks') { halt(); picked = { kind, key: '', i: e.set(kind, '', now, markName()) }; draw(); return; } if (!k) return; settle(); e.hold(true); if (kind === 'tracks') { e.set(kind, k, 0, 0); e.set(kind, k, e.clip.length, 0); } else e.set(kind, k, now, kind === 'hide' ? true : kind === 'swap' ? e.offer.drawings(k)[0] || null : kind === 'order' ? 0 : null); e.hold(false); picked = { kind, key: k, i: 0 }; draw(); }

    function draw() {
      if (over || live) return; const clip = e.clip, list = e.rows(), can = e.can, had = el.contains(doc.activeElement) ? doc.activeElement : null;
      scrub.max = clip.length; undo.disabled = !can.undo; redo.disabled = !can.redo;
      const used = new Set(list.map((r) => r.kind + ':' + r.key)), free = (kind, names) => names.filter((k) => !used.has(kind + ':' + k)).map((k) => [kind + ':' + k, k]);
      const groups = [['tracks', e.offer.channels], ['swap', e.offer.tags.filter((k) => e.offer.drawings(k).length > 1)], ['hide', e.offer.tags], ['order', e.offer.tags], ['mask', e.offer.tags]].map(([kind, names]) => ({ group: w.kinds[kind], items: free(kind, names) })).filter((g) => g.items.length);
      if (!clip.marks.length) groups.push({ group: w.mark, items: [['marks:', w.mark]] });
      record.disabled = !Object.keys(clip.tracks).length;
      const starts = Object.keys(STARTERS).concat(e.clips.filter((k) => !own(STARTERS, k)));
      bar.replaceChildren(play, record, undo, redo, choose([[':', w.add]].concat(groups), ':', w.add, w.addNow, addRow, 'add'), choose([['', w.start]].concat(starts.map((k) => [k, k])), '', w.start, w.startNow, (k) => { settle(); e.from(k); }, 'start'));
      const states = [].concat((clip.trigger && clip.trigger.state) || []).filter((s) => typeof s === 'string'), all = uniq(['', ...['neutral', 'curious', 'eager', 'bored', 'drowsy', 'relaxed'], ...states]);
      about.replaceChildren(labelled(w.name, input('text', e.name, (v) => { try { e.name = v.trim(); tell(''); } catch (x) { tell(x.message); } }, { id: id + '-name', maxlength: 60 })), labelled(w.length, input('number', clip.length, (v) => { if (+v >= 100) e.about({ length: +v }); else draw(); }, { id: id + '-length', min: 100, max: MOST.length, step: 100 })), labelled(w.when, select(all.map((s) => [s, s || w.never]), states[0] || '', (v) => e.about({ trigger: v ? { state: uniq([v, ...states.slice(1)]) } : undefined }), { id: id + '-when' })));
      if (picked && !list.some((r) => r.kind === picked.kind && r.key === picked.key && r.keys[picked.i])) picked = null;
      rows.replaceChildren(...(list.length ? list.map(row) : [node('p', { class: 'ui-motion__none' }, w.empty)]));
      panel(); const bad = e.check(); notes.replaceChildren(...bad.map((b) => node('li', {}, b.text)));
      // What had the focus was drawn again, or is gone: then the maker keeps it, so that Ctrl+Z goes on working.
      if (had && (had.disabled || doc.activeElement !== had)) { const f = had.id && doc.getElementById(had.id); (f && !f.disabled ? f : el).focus({ preventScroll: true }); }
      show(now);
    }
    function row(r, n) {
      const lane = node('div', { class: 'ui-motion__lane', dir: 'ltr', on: { dblclick: (ev) => { if (ev.target === lane) add(r, where(lane, ev.clientX)); } } }, node('span', { class: 'ui-motion__now' }), ...r.keys.map((k, i) => dot(r, n, k, i, () => lane)));
      return node('div', { class: 'ui-motion__row' }, node('span', { class: 'ui-motion__name', title: rowName(r) }, rowName(r)), lane, button('+', () => add(r, now), { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', title: w.addKey, 'aria-label': w.addKey + ': ' + rowName(r), id: id + '-plus-' + n }), button('×', () => e.remove(r.kind, r.key), { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', title: w.removeRow, 'aria-label': w.removeRow + ': ' + rowName(r), id: id + '-less-' + n }));
    }
    const where = (lane, x) => { const b = lane.getBoundingClientRect(); return b.width ? Math.round((clamp((x - b.left) / b.width, 0, 1) * e.clip.length) / 10) * 10 : 0; };
    function add(r, ms) { const v = e.value(r.kind, r.key, ms); halt(); const i = e.set(r.kind, r.key, ms, r.kind === 'marks' && !v ? markName() : v); picked = { kind: r.kind, key: r.key, i }; now = ms; draw(); }
    const spoken = (v) => (v === null ? w.letGo : v === true ? w.yes : v === false ? w.no : String(v));
    function dot(r, n, k, i, lane) {
      const on = picked && picked.kind === r.kind && picked.key === r.key && picked.i === i;
      const b = node('button', { type: 'button', class: 'ui-motion__dot', id: id + '-dot-' + n + '-' + i, 'aria-pressed': on ? 'true' : 'false', 'aria-label': fill(w.point, rowName(r), k[0], spoken(k[1])), title: spoken(k[1]), 'data-ui-ease': k[2] || 'soft' });
      b.style.left = place(k[0]);
      const choose = () => { picked = { kind: r.kind, key: r.key, i }; halt(); now = k[0]; draw(); const f = doc.getElementById(b.id); if (f) f.focus(); };
      let dragged = false, to = 0; b.addEventListener('click', () => { if (dragged) dragged = false; else choose(); });
      // The right button takes a point away. A finger that rests asks for the same menu, and that one means to drag.
      let hand = 'mouse'; b.addEventListener('pointerdown', (ev) => { hand = ev.pointerType || 'mouse'; });
      b.addEventListener('contextmenu', (ev) => { ev.preventDefault(); if (hand === 'mouse') e.remove(r.kind, r.key, i); });
      b.addEventListener('keydown', (ev) => {
        const side = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], up = { ArrowUp: 1, ArrowDown: -1 }[ev.key]; if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); e.remove(r.kind, r.key, i); return; } if (!side && !(up && r.kind === 'tracks')) return;
        ev.preventDefault(); const at = side ? k[0] + side * (ev.shiftKey ? 100 : 10) : k[0]; if (side && r.keys.some((x, j) => j !== i && x[0] === clamp(at, 0, e.clip.length))) return;
        const j = e.move(r.kind, r.key, i, at, up ? k[1] + up * .05 : undefined); picked = { kind: r.kind, key: r.key, i: j }; now = clamp(at, 0, e.clip.length); draw(); const f = doc.getElementById(id + '-dot-' + n + '-' + j); if (f) f.focus();
      });
      UI.drag(b, { slop: 4, start: () => { halt(); dragged = true; to = k[0]; }, move: (f) => { to = where(lane(), f.x); b.style.left = place(to); show(to); }, end: () => { const j = e.move(r.kind, r.key, i, to); picked = { kind: r.kind, key: r.key, i: j }; now = to; draw(); global.setTimeout(() => { dragged = false; }); } });
      return b;
    }
    /* The chosen point, in numbers and words. For a movement also the slider that records. */
    function panel() {
      if (!picked) { key.replaceChildren(); key.hidden = true; return; } key.hidden = false;
      const { kind, key: k, i } = picked, p = (kind === 'marks' ? e.clip.marks : e.clip[kind][k])[i], change = (v) => { try { e.move(kind, k, i, p[0], v); } catch (x) { tell(x.message); draw(); } }, more = [];
      more.push(labelled(w.at, input('number', p[0], (v) => { const j = e.move(kind, k, i, +v); picked = { kind, key: k, i: j }; now = clamp(+v || 0, 0, e.clip.length); draw(); }, { id: id + '-at', min: 0, max: e.clip.length, step: 10 })));
      if (kind === 'tracks') {
        const s = input('range', p[1], change, { class: 'ui-motion__value', id: id + '-value', min: -1.25, max: 1.25, step: .01 }); s.addEventListener('input', () => { const c = e.clip; c.tracks[k][i][1] = +s.value; bot.pose(c, p[0]); });
        const rec = node('input', { type: 'range', class: 'ui-motion__value', min: -1.25, max: 1.25, step: .01, 'aria-label': w.record }); rec.value = e.value(kind, k, now);
        rec.addEventListener('pointerdown', () => { halt(); if (now >= e.clip.length - 5) now = 0; take = { key: k, from: rec, points: [[now, +rec.value]] }; run(); }); ['pointerup', 'pointercancel'].forEach((t) => rec.addEventListener(t, halt));
        more.push(labelled(w.value, s), labelled(w.ease, select(EASES.map((x) => [x, w.eases[x]]), p[2] || '', (v) => e.set(kind, k, p[0], p[1], v), { id: id + '-ease' })), node('div', { class: 'ui-motion__field' }, node('span', {}, w.record), rec, node('small', {}, w.recordHint)));
      } else if (kind === 'swap' || kind === 'mask') more.push(labelled(w.value, select([['', w.letGo]].concat((kind === 'swap' ? e.offer.drawings(k) : e.offer.tags).map((x) => [x, x])), p[1] === null ? '' : p[1], change, { id: id + '-value' })));
      else if (kind === 'hide') more.push(labelled(w.value, select([['1', w.yes], ['', w.no]], p[1] ? '1' : '', change, { id: id + '-value' })));
      else if (kind === 'marks' && Object.keys(sounds).length) more.push(labelled(w.mark, input('text', p[1], change, { id: id + '-value', maxlength: 60 })), labelled(w.sound, select([['', w.noSound]].concat(Object.keys(sounds).map((x) => [x, x])), own(sounds, p[1]) ? p[1] : '', (v) => { if (v) change(v); }, { id: id + '-sound' })));
      else more.push(labelled(kind === 'order' ? w.value + ' (' + w.letGo + ': empty)' : w.value, input(kind === 'order' ? 'number' : 'text', p[1] === null ? '' : p[1], change, { id: id + '-value' })));
      key.replaceChildren(...more, button(w.removeKey, () => e.remove(kind, k, i)));
    }
    function keys(ev) { if (ev.key === 'Escape' && live) { ev.preventDefault(); ev.stopPropagation(); halt(); return; } if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || /^(text|number)$/.test(ev.target.type || '')) return; const k = ev.key.toLowerCase(); if (k === 'z' || k === 'y') { ev.preventDefault(); settle(); if (k === 'y' || ev.shiftKey) e.redo(); else e.undo(); } }

    function save() { try { const rig = e.save(), file = e.file(), problems = e.check(); if (o.onSave) o.onSave({ rig, file, problems }); tell(w.saved); return rig; } catch (x) { tell(x.message); return null; } }
    function give(blob, name) { const url = global.URL.createObjectURL(blob), a = node('a', { href: url, download: name }); a.click(); global.setTimeout(() => global.URL.revokeObjectURL(url), 9000); }
    function download() { give(new global.Blob([JSON.stringify(e.file(), null, 1)], { type: 'application/json' }), e.name + '.clip.json'); }
    async function open(f) {
      try { if (f.size > 2e6) throw new Error(w.notClip); let file; try { file = JSON.parse(await f.text()); } catch (x) { throw new Error(w.notClip); } const got = apply(e.rig, file, w); halt(); picked = null; now = 0; e.hold(true); e.name = file.name; e.from(got.rig.clips[file.name]); e.hold(false); draw(); tell(got.notes.join(' ')); return true; } catch (x) { tell(x.message); return false; }
    }
    off = e.on(draw); draw();
    return { el, stage: bot, get edit() { return e; }, open, save, play: run, pause: halt, show, destroy() { if (over) return; halt(); over = true; gone.abort(); heard.clear(); if (off) off(); bot.destroy(); el.remove(); } };
  }

  UI.motion = Object.assign(motion, { create: motion, edit, apply, thin, offer, starters: STARTERS, words: WORDS });
  UI.part('motion', /*@version*/'2.4.4', true);
})(typeof window !== 'undefined' ? window : globalThis);
