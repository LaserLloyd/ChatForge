/* GENERATED part ui-frames.js: ThemeForge 2.4.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 0e76f8fd683c7d59 */
/* ui-frames.js: frames on a picture. Mark the panels of a page, the parts of a picture or the
   areas of a scan, and put them right quickly (optional part of ThemeForge; needs
   ui-components.js and ui-menus.js). Directions: docs/parts/frames.md

     var editor = UIComponents.frames(host, { image: '/page-1.png', frames: [{ polygon: [[0,0],[400,0],[400,300],[0,300]] }], onChange: save });
     editor.value();   // the frames, in pixels of the picture

   Nothing has to be selected first: what lies under the pointer is what a press takes hold of,
   and it lights up before it is pressed. Inside moves the frame, a side moves that side, a corner
   moves that point, the gap between two frames moves both sides of it. Ctrl and a drag copies. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.menu) { global.console.error('ui-frames.js needs ui-components.js and ui-menus.js of the same release before it'); return; }
  if (UI.frames) return;
  const doc = global.document;
  const { node, t, keep } = UI;
  const MAC = /Mac|iPhone|iPad/.test(global.navigator.platform || '');
  const SVG = 'http://www.w3.org/2000/svg';

  /* ---- Shapes ------------------------------------------------------------------
     A point is [x, y] in pixels of the picture, a shape a list of points that closes by itself.
     On the screen y goes down, so a positive area runs clockwise and `normal` points outwards. */

  const EPS = 0.01;
  const signed = (q) => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const area = (q) => Math.abs(signed(q));
  const forward = (q) => (signed(q) < 0 ? q.slice().reverse() : q);
  const bounds = (list) => { const p = list.flat(); return [Math.min(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[0])), Math.max(...p.map((v) => v[1]))]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const box = (x0, y0, x1, y1) => [[Math.min(x0, x1), Math.min(y0, y1)], [Math.max(x0, x1), Math.min(y0, y1)], [Math.max(x0, x1), Math.max(y0, y1)], [Math.min(x0, x1), Math.max(y0, y1)]];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  function inside(q, p) {
    let odd = false;
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
    });
    return odd;
  }
  // The nearest place on a side: { d: distance, at: point, k: 0 to 1 along it }.
  function onSide(a, b, p) {
    const x = b[0] - a[0], y = b[1] - a[1], len = x * x + y * y || 1;
    const k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / len, 0, 1);
    const at = [a[0] + k * x, a[1] + k * y];
    return { d: dist(at, p), at, k };
  }
  const isBox = (q) => q.length === 4 && q.every((a, i) => { const b = q[(i + 1) % 4]; return Math.abs(a[0] - b[0]) < 0.5 || Math.abs(a[1] - b[1]) < 0.5; });

  // Do two sides that are not neighbours cross, or does a side turn back over the one before it?
  function tangled(q) {
    const n = q.length;
    for (let i = 0; i < n; i++) {
      const a = q[i], b = q[(i + 1) % n], c = q[(i + 2) % n];
      if (dist(a, b) < 0.5) return true;
      if (Math.abs(cross(a, b, c)) < EPS && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) return true;
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const e = q[j], f = q[(j + 1) % n];
        const s1 = cross(a, b, e), s2 = cross(a, b, f), s3 = cross(e, f, a), s4 = cross(e, f, b);
        if (((s1 > EPS && s2 < -EPS) || (s1 < -EPS && s2 > EPS)) && ((s3 > EPS && s4 < -EPS) || (s3 < -EPS && s4 > EPS))) return true;
        if (Math.min(onSide(a, b, e).d, onSide(a, b, f).d, onSide(e, f, a).d, onSide(e, f, b).d) < EPS) return true;
      }
    }
    return false;
  }
  // Points that say nothing: doubled, or in the middle of a straight side.
  function tidy(q) {
    let out = q.map((p) => [Math.round(p[0]), Math.round(p[1])]);
    for (let i = 0; i < out.length && out.length > 3;) {
      const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
      if (dist(a, b) < 0.5 || (onSide(a, c, b).d < 0.6 && dist(a, c) > 0.5)) { out.splice(i, 1); i = Math.max(0, i - 1); } else i++;
    }
    return out;
  }

  const unitOf = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // Outwards from side k.
  const normal = (q, k) => { const u = unitOf(q[k], q[(k + 1) % q.length]), s = signed(q) < 0 ? -1 : 1; return [u[1] * s, -u[0] * s]; };

  // Side k moved outwards by d. Its ends slide along the sides next to it, so a box stays a box
  // and the slanted sides of a panel keep their slant; where a neighbour runs almost the same way
  // as the side itself, that end moves straight out. Stops at the edge of the picture.
  function moveSide(q, k, d, size) {
    const n = q.length, i = k, j = (k + 1) % n, out = normal(q, k);
    const slide = (from, at) => {
      const u = unitOf(from, at), along = u[0] * out[0] + u[1] * out[1];
      return Math.abs(along) < 0.26 ? [out[0] * d, out[1] * d] : [u[0] * d / along, u[1] * d / along];
    };
    const va = slide(q[(i + n - 1) % n], q[i]), vb = slide(q[(j + 1) % n], q[j]);
    let f = 1;
    [[q[i], va], [q[j], vb]].forEach(([p, v]) => [0, 1].forEach((x) => {
      if (Math.abs(v[x]) < 1e-9) return;
      if (p[x] + v[x] < 0) f = Math.min(f, Math.max(0, -p[x] / v[x]));
      if (p[x] + v[x] > size[x]) f = Math.min(f, Math.max(0, (size[x] - p[x]) / v[x]));
    }));
    return q.map((p, m) => (m === i ? [p[0] + va[0] * f, p[1] + va[1] * f] : m === j ? [p[0] + vb[0] * f, p[1] + vb[1] * f] : p));
  }

  // Which sides look at each other across a gap: [{ a, i, b, j, gap, from, to }], a and b being
  // places in the list, i and j sides, from and to the stretch they share, along side i.
  function facing(shapes, most) {
    const found = [], boxes = shapes.map((q) => bounds([q]));
    const outs = shapes.map((q) => { const s = signed(q) < 0 ? -1 : 1; return q.map((p, i) => { const u = unitOf(p, q[(i + 1) % q.length]); return [u[1] * s, -u[0] * s]; }); });
    for (let a = 0; a < shapes.length; a++) for (let b = a + 1; b < shapes.length; b++) {
      const p = shapes[a], q = shapes[b], x = boxes[a], y = boxes[b];
      if (x[0] - y[2] > most || y[0] - x[2] > most || x[1] - y[3] > most || y[1] - x[3] > most) continue;
      for (let i = 0; i < p.length; i++) {
        const s = p[i], e = p[(i + 1) % p.length], u = unitOf(s, e), out = outs[a][i], len = dist(s, e);
        for (let j = 0; j < q.length; j++) {
          const o = outs[b][j];
          if (out[0] * o[0] + out[1] * o[1] > -0.966) continue;            // within 15 degrees of opposite
          const c = q[j], d = q[(j + 1) % q.length];
          const at = (v) => (v[0] - s[0]) * u[0] + (v[1] - s[1]) * u[1];
          const from = Math.max(0, Math.min(at(c), at(d))), to = Math.min(len, Math.max(at(c), at(d)));
          if (to - from < 0.2 * Math.min(len, dist(c, d))) continue;
          const mid = (from + to) / 2, m = [s[0] + u[0] * mid, s[1] + u[1] * mid];
          const along = clamp((mid - at(c)) / ((at(d) - at(c)) || 1), 0, 1);
          const there = [c[0] + (d[0] - c[0]) * along, c[1] + (d[1] - c[1]) * along];
          const gap = (there[0] - m[0]) * out[0] + (there[1] - m[1]) * out[1];
          if (gap >= -1 && gap <= most) found.push({ a, i, b, j, gap, from, to });
        }
      }
    }
    return found;
  }
  // Every side of the gap that side (a, i) belongs to, with 1 for "moves as it does" and -1 for
  // the ones across.
  function gapSides(pairs, a, i) {
    const seen = new Map([[a + ':' + i, 1]]);
    for (let grew = true; grew;) {
      grew = false;
      pairs.forEach((p) => {
        const x = p.a + ':' + p.i, y = p.b + ':' + p.j;
        if (seen.has(x) && !seen.has(y)) { seen.set(y, -seen.get(x)); grew = true; }
        if (seen.has(y) && !seen.has(x)) { seen.set(x, -seen.get(y)); grew = true; }
      });
    }
    return [...seen].map(([k, way]) => { const [f, s] = k.split(':'); return { f: +f, s: +s, way }; });
  }
  const middle = (list) => { const s = list.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

  // The outline of two shapes that overlap or touch, without filling anything between them;
  // null when they do not meet.
  function union(p, q) {
    const A = forward(p), B = forward(q), known = [];
    const same = (v) => { const hit = known.findIndex((w) => dist(v, w) < 0.05); if (hit >= 0) return hit; known.push(v); return known.length - 1; };
    const cutUp = (S, O) => S.flatMap((a, i) => {
      const b = S[(i + 1) % S.length], on = [0, 1];
      const x = b[0] - a[0], y = b[1] - a[1];
      O.forEach((c, j) => {
        const d = O[(j + 1) % O.length], w = (d[0] - c[0]) * y - (d[1] - c[1]) * x;
        if (Math.abs(w) > 1e-9) {
          const s = ((d[0] - c[0]) * (c[1] - a[1]) - (d[1] - c[1]) * (c[0] - a[0])) / w, r = (x * (c[1] - a[1]) - y * (c[0] - a[0])) / w;
          if (s > 0 && s < 1 && r >= -1e-9 && r <= 1 + 1e-9) on.push(-0 + s);
        }
        const near = onSide(a, b, c);
        if (near.d < 0.05) on.push(near.k);
      });
      on.sort((m, n) => m - n);
      return on.slice(1).map((s, m) => [[a[0] + x * on[m], a[1] + y * on[m]], [a[0] + x * s, a[1] + y * s]]).filter((e) => dist(e[0], e[1]) > 0.05);
    });
    const keepOf = (edges, O, first) => edges.filter(([a, b]) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const k = O.findIndex((c, j) => onSide(c, O[(j + 1) % O.length], m).d < 0.05);
      if (k < 0) return !inside(O, m);
      const u = unitOf(a, b), v = unitOf(O[k], O[(k + 1) % O.length]);
      return first && u[0] * v[0] + u[1] * v[1] > 0;                       // the same way: once; opposite: gone
    });
    const edges = keepOf(cutUp(A, B), B, true).concat(keepOf(cutUp(B, A), A, false)).map(([a, b]) => [same(a), same(b)]);
    const loops = [];
    while (edges.length) {
      const loop = [edges.shift()];
      while (loop[loop.length - 1][1] !== loop[0][0]) {
        const end = loop[loop.length - 1][1], came = unitOf(known[loop[loop.length - 1][0]], known[end]);
        const next = edges.filter((e) => e[0] === end);
        if (!next.length) return null;
        // Where more than one goes on, the sharpest turn outwards keeps to the outline.
        const turn = (e) => { const u = unitOf(known[e[0]], known[e[1]]); return Math.atan2(came[0] * u[1] - came[1] * u[0], came[0] * u[0] + came[1] * u[1]); };
        next.sort((m, n) => turn(m) - turn(n));
        loop.push(next[0]);
        edges.splice(edges.indexOf(next[0]), 1);
      }
      loops.push(loop.map((e) => known[e[0]]));
    }
    const outer = loops.filter((l) => signed(l) > 0.5);
    return outer.length === 1 ? tidy(outer[0]) : null;
  }

  // Several shapes made one. A gap between two that face each other is bridged only where both
  // reach; null when they do not face each other, since joining would swallow what lies between.
  function join(shapes, most) {
    let list = shapes.map(forward);
    for (let again = true; again && list.length > 1;) {
      again = false;
      search: for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        let one = union(list[a], list[b]);
        if (!one) {
          const p = facing([list[a], list[b]], most).sort((x, y) => x.gap - y.gap)[0];
          if (p) {
            const s = list[a][p.i], u = unitOf(s, list[a][(p.i + 1) % list[a].length]);
            const c = list[b][p.j], v = unitOf(c, list[b][(p.j + 1) % list[b].length]);
            const near = [p.from, p.to].map((k) => [s[0] + u[0] * k, s[1] + u[1] * k]);
            const far = near.map((m) => { const k = (m[0] - c[0]) * v[0] + (m[1] - c[1]) * v[1]; return [c[0] + v[0] * k, c[1] + v[1] * k]; });
            const half = union(list[a], [near[0], near[1], far[1], far[0]]);
            one = half && union(half, list[b]);
          }
        }
        if (one && !tangled(one)) { list = list.filter((_x, n) => n !== a && n !== b).concat([one]); again = true; break search; }
      }
    }
    return list.length === 1 ? tidy(list[0]) : null;
  }

  // The pieces a stroke from a to b leaves of a shape; null when it does not go right across.
  // `slack` lets it start or stop a little inside the outline.
  function cut(q, a, b, slack = 0) {
    const len = dist(a, b);
    if (len < 1) return null;
    const side = (v) => { const s = cross(a, b, v); return s === 0 ? 1e-9 : s; };
    const u = unitOf(a, b), marks = [], ring = [];
    q.forEach((v, i) => {
      const w = q[(i + 1) % q.length], s = side(v), r = side(w);
      ring.push({ p: v });
      if (s > 0 !== r > 0) {
        const k = s / (s - r), p = [v[0] + k * (w[0] - v[0]), v[1] + k * (w[1] - v[1])];
        const m = { p, at: (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] };
        ring.push(m); marks.push(m);
      }
    });
    marks.sort((x, y) => x.at - y.at);
    let pieces = [ring], done = false;
    for (let i = 0; i + 1 < marks.length; i += 2) {
      const [m, n] = [marks[i], marks[i + 1]];
      if (m.at < -slack || n.at > len + slack) continue;
      const k = pieces.findIndex((r) => r.includes(m) && r.includes(n));
      if (k < 0) continue;
      const r = pieces[k], x = r.indexOf(m), y = r.indexOf(n), lo = Math.min(x, y), hi = Math.max(x, y);
      pieces.splice(k, 1, r.slice(lo, hi + 1), r.slice(hi).concat(r.slice(0, lo + 1)));
      done = true;
    }
    return done ? pieces.map((r) => tidy(r.map((m) => m.p))) : null;
  }

  // The same outline to the whole pixel, corner by corner.
  const same = (p, q) => p.length === q.length && p.every((v, i) => Math.round(v[0]) === Math.round(q[i][0]) && Math.round(v[1]) === Math.round(q[i][1]));

  // A line drawn by hand with only the points that matter (Douglas and Peucker).
  function simplify(points, by) {
    if (points.length < 3) return points;
    const a = points[0], b = points[points.length - 1];
    let far = 0, at = 0;
    for (let i = 1; i < points.length - 1; i++) { const d = dist(a, b) < 1 ? dist(a, points[i]) : onSide(a, b, points[i]).d; if (d > far) { far = d; at = i; } }
    return far <= by ? [a, b] : simplify(points.slice(0, at + 1), by).slice(0, -1).concat(simplify(points.slice(at), by));
  }

  // The reading order: rows from the top, inside a row from the right ('rtl') or left ('ltr').
  function readingOrder(shapes, way) {
    const b = shapes.map((q, i) => ({ i, b: bounds([q]) })).sort((x, y) => x.b[1] - y.b[1]);
    const rows = [];
    b.forEach((x) => {
      const row = rows.find((r) => { const over = Math.min(r.y1, x.b[3]) - Math.max(r.y0, x.b[1]); return over > 0.5 * Math.min(r.y1 - r.y0, x.b[3] - x.b[1]); });
      if (row && way !== 'vertical') { row.list.push(x); row.y1 = Math.max(row.y1, x.b[3]); } else rows.push({ y0: x.b[1], y1: x.b[3], list: [x] });
    });
    return rows.flatMap((r) => r.list.sort((x, y) => (way === 'rtl' ? y.b[2] - x.b[2] : x.b[0] - y.b[0]) || x.b[1] - y.b[1])).map((x) => x.i);
  }

  // What people can switch off, one by one. Every other thing works without any of them.
  const FEATURES = { snapFrames: true, snapEdges: true, snapGaps: true, gaps: true, sketch: true, glass: true, sizes: true, tips: true };

  /* ---- The editor --------------------------------------------------------------- */

  const editors = new WeakMap();
  const STEPS = 100;                 // how far undo goes back
  const TWICE = 350, HOLD = 450;     // ms: two presses are one double, a finger that rests
  const make = (tag, attrs) => { const n = doc.createElementNS(SVG, tag); put(n, attrs || {}); return n; };
  const put = (n, attrs) => Object.keys(attrs).forEach((k) => { if (attrs[k] === null) n.removeAttribute(k); else if (n.getAttribute(k) !== String(attrs[k])) n.setAttribute(k, attrs[k]); });
  const text = (q) => q.map((p) => p[0] + ',' + p[1]).join(' ');

  function frames(host, options = {}) {
    if (editors.has(host)) return editors.get(host);
    const o = Object.assign({ min: 12, corners: 60, snap: 6, clickCorner: false, tools: ['square', 'draw', 'lasso', 'cut', 'merge', 'copy', 'even', 'remove', 'undo', 'zoom', 'options'], suggestions: [], remember: 'ui-frames', hide: [] }, options);
    // The app's choice first, then what this person chose here before.
    const store = o.remember && keep(o.remember), on = Object.assign({}, FEATURES, options.features);
    Object.entries((store && store.get()) || {}).forEach(([k, v]) => { if (k in FEATURES && !o.hide.includes(k)) on[k] = !!v; });
    let size = o.size ? o.size.slice() : null, list = [], uid = 0, ready = false;
    let picked = new Set(), active = null;                  // ids, and { id, kind: 'side' | 'corner', k }
    let tool = null, open = [], zoom = 1, hot = null, g = null, last = null, guides = [], hintTimer = 0, holdTimer = 0, dead = false;
    let past = [], next = [], nudge = { at: 0, what: '' }, pairsOf = null, space = null, press = null, through = null;

    const img = node('img', { class: 'ui-frames__image', alt: o.alt || '', draggable: 'false' });
    const svg = make('svg', { class: 'ui-frames__shapes', preserveAspectRatio: 'none', role: 'group', tabindex: '-1' });
    const layer = { frames: make('g'), extra: make('g'), over: make('g', { 'aria-hidden': 'true' }) };
    svg.append(layer.frames, layer.extra, layer.over);
    const tip = node('div', { class: 'ui-frames__tip', 'aria-hidden': 'true', hidden: true });
    const glass = node('div', { class: 'ui-frames__glass', 'aria-hidden': 'true', hidden: true });
    const glassLines = make('svg'); glass.append(glassLines);
    const page = node('div', { class: 'ui-frames__page' }, img, svg);
    // Empty ground beside the picture: the pane takes the press and hands the focus to the drawing, where the keys are heard.
    const pane = node('div', { class: 'ui-frames__pane', tabindex: '-1', on: { focus: () => svg.focus({ preventScroll: true }) } }, page);
    const bar = node('div', { class: 'ui-toolbar ui-frames__bar', role: 'toolbar', 'data-ui-roving': true });
    const note = node('p', { class: 'ui-frames__note', role: 'status' });
    host.classList.add('ui-frames');
    host.append(...(o.tools && o.tools.length ? [bar] : []), pane, tip, glass, note);

    const W = () => size[0], H = () => size[1];
    // Pixels of the picture for one pixel on the screen.
    const unit = () => (size ? W() / Math.max(1, svg.getBoundingClientRect().width || W()) : 1);
    const at = (e, free) => {
      const r = svg.getBoundingClientRect(), p = [((e.clientX - r.left) * W()) / Math.max(1, r.width), ((e.clientY - r.top) * H()) / Math.max(1, r.height)];
      return free ? p : [clamp(p[0], 0, W()), clamp(p[1], 0, H())];
    };
    const find = (id) => list.find((f) => f.id === id);
    const place = (id) => list.findIndex((f) => f.id === id);
    const polys = () => list.map((f) => f.polygon);
    const widest = () => o.gap || Math.max(W(), H()) * 0.06;
    const pairs = () => pairsOf || (pairsOf = facing(polys(), widest()));
    // The usual gap, leaving out the gaps of some frames: one that is being dragged has to say nothing about it.
    const gutter = (but) => o.gutter || middle(pairs().filter((p) => !but || !(but.has(list[p.a].id) || but.has(list[p.b].id))).map((p) => p.gap).filter((v) => v > 0.5));
    // A shape people may keep: room on both sides, no crossing, not too many corners.
    const sound = (q) => { if (q.length < 3 || q.length > o.corners) return false; const b = bounds([q]); const w = b[2] - b[0], h = b[3] - b[1]; return w >= o.min && h >= o.min && area(q) >= Math.max(o.min * o.min, (o.min / 2) * Math.hypot(w, h)) && !tangled(q); };
    const say = (words) => { note.textContent = words || ''; if (o.onStatus) o.onStatus(words || ''); };

    /* what comes in and goes out */
    const OWN = ['polygon', 'over', 'bbox', 'reading_idx'];
    const take = (f) => {
      const data = {};
      Object.keys(f).forEach((k) => { if (!OWN.includes(k)) data[k] = f[k]; });
      // Outlines from elsewhere often close themselves with the first point once more, or stand still.
      let q = (f.polygon || []).map((p) => [+p[0], +p[1]]).filter((p, i, all) => !i || dist(p, all[i - 1]) >= 0.5);
      while (q.length > 1 && dist(q[0], q[q.length - 1]) < 0.5) q.pop();
      if (q.length < 3) q = box(...(f.bbox || [0, 0, 1, 1]));
      return { id: ++uid, polygon: q, over: (f.over || []).map((v) => v.map((p) => [+p[0], +p[1]])), had: 'over' in f, data };
    };
    // A finder may say 1605 on a picture of 1600.
    const fit = () => { list = list.map((f) => { const q = f.polygon.map((p) => [clamp(p[0], 0, W()), clamp(p[1], 0, H())]); return same(q, f.polygon) || !sound(q) ? f : Object.assign({}, f, { polygon: q }); }); pairsOf = null; };
    const value = () => list.map((f, i) => {
      const polygon = f.polygon.map((p) => [Math.round(p[0]), Math.round(p[1])]), over = f.over.map((v) => v.map((p) => [Math.round(p[0]), Math.round(p[1])]));
      return Object.assign({ key: null }, f.data, { polygon }, f.had || over.length ? { over } : {}, { bbox: bounds([polygon, ...over]), reading_idx: i + 1 });
    });

    /* undo: whole lists, since frames are small and never changed in place */
    const snapshot = () => ({ list: list.slice(), picked: [...picked] });
    const back = () => { const s = snapshot(); return () => { list = s.list; picked = new Set(s.picked); pairsOf = null; }; };
    function commit(change, kind, merge) {
      const was = snapshot();
      if (change() === false) return false;
      if (kind !== 'move') through = null;
      pairsOf = null;
      const kept = (f, w) => f === w || (f.id === w.id && f.data === w.data && f.over.length === w.over.length && same(f.polygon, w.polygon) && f.over.every((v, k) => same(v, w.over[k])));
      if (hot && hot.id && !(find(hot.id) && !(hot.k >= find(hot.id).polygon.length))) hot = null;
      if (list.length === was.list.length && list.every((f, i) => kept(f, was.list[i]))) { list = was.list; draw(); return false; }
      const now = Date.now();
      // A held arrow key is one step, not one for each repeat.
      if (!(merge && nudge.what === merge && now - nudge.at < 800)) { past.push(was); if (past.length > STEPS) past.shift(); }
      nudge = { at: now, what: merge || '' };
      next = [];
      picked = new Set([...picked].filter((id) => find(id)));
      if (active && (!find(active.id) || active.k >= find(active.id).polygon.length)) active = null;
      draw(); tell(kind);
      return true;
    }
    const tell = (kind) => { if (o.onChange) o.onChange(value(), { kind }); };
    const swap = (id, polygon, over) => { list = list.map((f) => (f.id === id ? Object.assign({}, f, { polygon }, over ? { over } : {}) : f)); };
    function step(from, to) {
      if (!from.length) return false;
      to.push(snapshot());
      const s = from.pop();
      list = s.list; picked = new Set(s.picked); active = null; hot = null; pairsOf = null; nudge.what = '';
      draw(); tell(from === past ? 'undo' : 'redo');
      return true;
    }

    /* ---- What lies under the pointer ---- */

    // { kind: 'corner' | 'side' | 'gap' | 'inside' | 'none', id, k, at }
    function under(p, touch, sides) {
      const u = unit(), zone = (touch ? 22 : 9) * u, one = picked.size === 1 ? [...picked][0] : null;
      let best = null, least = Infinity;
      list.forEach((f) => {
        if (touch && !picked.has(f.id)) return;                            // a finger scrolls the page, unless this frame was tapped
        const b = bounds([f.polygon]);
        if (p[0] < b[0] - zone || p[0] > b[2] + zone || p[1] < b[1] - zone || p[1] > b[3] + zone) return;
        // Inside a small frame there is always room left to take hold of the frame itself.
        const z = inside(f.polygon, p) ? Math.min(zone, Math.min(b[2] - b[0], b[3] - b[1]) / 4) : zone;
        const bonus = f.id === one ? 3 * u : 0;
        f.polygon.forEach((a, k) => {
          const dc = dist(a, p), s = onSide(a, f.polygon[(k + 1) % f.polygon.length], p);
          if (dc <= z * 1.2 && dc - 5 * u - bonus < least) { least = dc - 5 * u - bonus; best = { kind: 'corner', id: f.id, k, at: a }; }
          if (s.d <= z && s.d - bonus < least) { least = s.d - bonus; best = { kind: 'side', id: f.id, k, at: s.at }; }
        });
      });
      if (!touch && on.gaps && !(best && best.kind === 'corner')) {
        // The middle of the gap between two frames belongs to both.
        const hit = pairs().find((q) => {
          if (q.gap < 12 * u) return false;
          const s = list[q.a].polygon[q.i], e = list[q.a].polygon[(q.i + 1) % list[q.a].polygon.length], v = unitOf(s, e), n = normal(list[q.a].polygon, q.i);
          const along = (p[0] - s[0]) * v[0] + (p[1] - s[1]) * v[1], out = (p[0] - s[0]) * n[0] + (p[1] - s[1]) * n[1];
          return along >= q.from && along <= q.to && out > q.gap * 0.33 && out < q.gap * 0.67;
        });
        if (hit && !sides) return { kind: 'gap', id: list[hit.a].id, k: hit.i, at: p };
        if (hit) {                                  // where one side is meant, the nearer one
          const side = (f, k) => Object.assign(onSide(f.polygon[k], f.polygon[(k + 1) % f.polygon.length], p), { kind: 'side', id: f.id, k });
          return [side(list[hit.a], hit.i), side(list[hit.b], hit.j)].sort((x, y) => x.d - y.d)[0];
        }
      }
      if (best) return best;
      const holding = list.filter((f) => inside(f.polygon, p)).sort((x, y) => area(x.polygon) - area(y.polygon));
      // The smallest one, so an inset in a selected frame is taken hold of itself; but several selected
      // frames move together, and one reached by clicking through the others is the one that is meant.
      const f = holding.find((x) => picked.has(x.id) && (picked.size > 1 || x.id === through)) || holding[0];
      return f ? { kind: 'inside', id: f.id, at: p, others: holding.map((x) => x.id) } : { kind: 'none', at: p };
    }
    const arrows = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
    function cursor(h) {
      if (tool) return tool === 'merge' ? 'pointer' : 'crosshair';
      if (space) return 'grab';
      if (h && h.kind === 'none' && suggested(h.at) >= 0) return 'pointer';
      if (!h || h.kind === 'none') return on.sketch ? 'crosshair' : 'default';
      if (h.kind === 'inside') return 'move';
      if (h.kind === 'corner') return 'pointer';
      const n = normal(find(h.id).polygon, h.k), way = Math.round(Math.atan2(n[1], n[0]) / (Math.PI / 4));
      if (h.kind === 'gap') return way % 4 === 0 ? 'col-resize' : 'row-resize';
      return arrows[((way % 4) + 4) % 4];
    }

    /* ---- Snapping: to the other frames, the edge of the picture, and an even gap ---- */

    function lines(axis, but) {
      const out = on.snapEdges ? [{ v: 0 }, { v: size[axis] }] : [], gap = on.snapGaps && (g ? g.gap : gutter());
      if (!gap && !on.snapFrames) return out;
      list.forEach((f) => {
        if (but.has(f.id)) return;
        f.polygon.forEach((a, k) => {
          const b = f.polygon[(k + 1) % f.polygon.length];
          if (Math.abs(a[axis] - b[axis]) > 1.5 || dist(a, b) < o.min) return;
          const n = normal(f.polygon, k)[axis];
          if (on.snapFrames) out.push({ v: a[axis] });
          if (gap) out.push({ v: a[axis] + Math.sign(n) * gap, gap: true });
        });
      });
      return out;
    }
    function nearest(cands, values) {
      const most = o.snap * unit();
      let best = null;
      cands.forEach((c) => values.forEach((v) => { const d = c.v - v; if (Math.abs(d) <= most && (!best || Math.abs(d) < Math.abs(best.d) - (best.gap ? 0 : EPS))) best = { d, v: c.v, gap: c.gap }; }));
      return best;
    }

    function snapped(p, e) {
      if (e.altKey) return p;
      const x = nearest(lines(0, new Set()), [p[0]]), y = nearest(lines(1, new Set()), [p[1]]);
      return [x ? clamp(x.v, 0, W()) : p[0], y ? clamp(y.v, 0, H()) : p[1]];
    }

    /* ---- Gestures ---- */

    function begin(e, h, p) {
      const f = h.id && find(h.id);
      g = { pointer: e.pointerId, pen: e.pointerType === 'pen', touch: e.pointerType === 'touch', from: p, x: e.clientX, y: e.clientY, h, far: false, undo: back(), base: f && f.polygon, list, ids: new Set(h.kind === 'inside' ? (picked.has(h.id) ? picked : [h.id]) : h.id ? [h.id] : []), shift: e.shiftKey, sole: picked.size === 1 && picked.has(h.id), many: e.shiftKey || e.ctrlKey || e.metaKey,
        copy: h.id && h.kind !== 'gap' && !e.shiftKey && (e.ctrlKey || e.metaKey || (MAC && e.altKey && h.kind === 'inside')), option: MAC && e.altKey && h.kind === 'inside' };
      g.gap = gutter(g.ids);
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
      if (o.onBusy) o.onBusy(true);
    }
    function finish() { const was = g; g = null; guides = []; global.clearTimeout(holdTimer); if (!was) return; hide(tip); hide(glass); if (o.onBusy) o.onBusy(false); }
    const hide = (n) => { n.hidden = true; };

    function insert(id, k, p) {
      const q = find(id).polygon;
      if (q.length >= o.corners) { say(t('framesCorners', host, { count: o.corners })); return null; }
      const s = onSide(q[k], q[(k + 1) % q.length], p).at;
      swap(id, [...q.slice(0, k + 1), s, ...q.slice(k + 1)]);
      active = { id, kind: 'corner', k: k + 1 };
      picked = new Set([id]);
      return k + 1;
    }
    function dropCorner(id, k) {
      const q = find(id).polygon;
      if (q.length < 4) { say(t('framesThree', host)); return false; }
      const rest = q.filter((_p, i) => i !== k);
      if (!sound(rest)) { say(t('framesBad', host)); return false; }
      // The next corner is in hand then, so Delete once more takes that one and never the frame.
      return commit(() => { swap(id, rest); picked = new Set([id]); active = { id, kind: 'corner', k: k % rest.length }; }, 'corner');
    }

    function down(e) {
      if (dead || !size) return;
      // A second finger: put it back, it is a pinch. A hand that rests beside the pen is not.
      if (g) { if (e.pointerId !== g.pointer && !(g.pen && e.pointerType === 'touch')) cancel(); return; }
      if (e.button === 1 || (space && e.button === 0)) { panStart(e); return; }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const p = at(e), touch = e.pointerType === 'touch', now = Date.now();
      hide(tip); global.clearTimeout(hintTimer);
      if (tool) { toolDown(e, p); return; }
      let h = under(p, touch);
      const twice = last && now - last.t < TWICE && Math.hypot(e.clientX - last.x, e.clientY - last.y) < (touch ? 24 : 8);
      last = null;
      if (twice && h.kind === 'gap') h = under(p, touch, true);
      if (h.kind === 'none' && !on.sketch) { click(h, e.shiftKey); return; }
      if (touch && !(h.id && picked.has(h.id))) { tapOnly(e, p); return; }
      begin(e, h, p);
      g.twice = twice && (h.kind === 'corner' || h.kind === 'side');        // when it is let go: dragged, it is one more try at moving it
      if (touch && h.kind === 'side') {
        holdTimer = global.setTimeout(() => {
          if (!g || g.far) return;
          try { global.navigator.vibrate && global.navigator.vibrate(15); } catch (err) { /* not allowed */ }
          hold(e, h, p);
        }, HOLD);
      }
    }
    // Go on with the gesture, now holding a new corner.
    function hold(e, h, p) {
      const k = insert(h.id, h.k, p);
      if (k === null) { finish(); return; }
      g.h = { kind: 'corner', id: h.id, k }; g.base = find(h.id).polygon; g.added = true; hot = g.h;
      draw();
    }
    // A finger on something that is not selected: it may be the start of a scroll, so only a tap counts.
    function tapOnly(e, p) {
      const start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      const up = (u) => {
        if (u.pointerId !== start.id) return;
        svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up);
        if (u.type === 'pointerup' && Math.hypot(u.clientX - start.x, u.clientY - start.y) < 10) click({ kind: 'inside', others: list.filter((f) => inside(f.polygon, p)).sort((a, b) => area(a.polygon) - area(b.polygon)).map((f) => f.id) }, false, p);
      };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    }
    const outline = (b) => (b.length === 4 && !Array.isArray(b[0]) ? box(...b) : b);
    const suggested = (p) => o.suggestions.findIndex((b) => inside(outline(b), p));
    function accept(i) { const q = outline(o.suggestions[i]); o.suggestions = o.suggestions.filter((_x, k) => k !== i); add(q); }
    function click(h, many, p = h.at) {
      let id = h.id || (h.others && h.others[0]) || null;
      if (!id && p && suggested(p) >= 0) { accept(suggested(p)); return; }
      // Another click on a place several frames share goes through them.
      through = null;
      if (h.others && h.others.length > 1 && !many && picked.size === 1) { const i = h.others.indexOf([...picked][0]); if (i >= 0) through = id = h.others[(i + 1) % h.others.length]; }
      if (many && id) { if (picked.has(id)) picked.delete(id); else picked.add(id); active = null; }
      else { picked = new Set(id ? [id] : []); active = id && (h.kind === 'side' || h.kind === 'corner') ? { id, kind: h.kind, k: h.k } : null; }
      draw(); chosen();
    }
    const chosen = () => { if (o.onSelect) o.onSelect([...picked].map(place).sort((a, b) => a - b)); };

    // Where the shape under the hand would be now.
    function follow(p, e) {
      const { h, from, base } = g, free = e.altKey && !g.option, dx = p[0] - from[0], dy = p[1] - from[1];
      guides = [];
      list = g.list.slice();
      if (h.kind === 'inside') {
        const all = g.list.filter((f) => g.ids.has(f.id)), b = bounds(all.map((f) => f.polygon));
        let x = clamp(dx, -b[0], W() - b[2]), y = clamp(dy, -b[1], H() - b[3]);
        if (!free) {
          const sx = nearest(lines(0, g.ids), [b[0] + x, b[2] + x]), sy = nearest(lines(1, g.ids), [b[1] + y, b[3] + y]);
          if (sx && b[0] + x + sx.d >= 0 && b[2] + x + sx.d <= W()) { x += sx.d; guides.push([0, sx.v, sx.gap]); }
          if (sy && b[1] + y + sy.d >= 0 && b[3] + y + sy.d <= H()) { y += sy.d; guides.push([1, sy.v, sy.gap]); }
        }
        const by = (q) => q.map((v) => [v[0] + x, v[1] + y]);
        list = g.list.map((f) => (g.ids.has(f.id) ? Object.assign({}, f, { polygon: by(f.polygon), over: f.over.map(by) }) : f));
      } else if (h.kind === 'corner') {
        let v = p.slice(), q;
        if (!free) {
          const sx = nearest(lines(0, g.ids), [v[0]]), sy = nearest(lines(1, g.ids), [v[1]]);
          if (sx) { v[0] = sx.v; guides.push([0, sx.v, sx.gap]); }
          if (sy) { v[1] = sy.v; guides.push([1, sy.v, sy.gap]); }
          v = [clamp(v[0], 0, W()), clamp(v[1], 0, H())];
        }
        if (e.shiftKey && isBox(base)) { const far = base[(h.k + 2) % 4]; q = box(v[0], v[1], far[0], far[1]); }
        else q = base.map((c, i) => (i === h.k ? v : c));
        settle(h.id, q);
      } else if (h.kind === 'side' || h.kind === 'gap') {
        const n = normal(base, h.k);
        let d = dx * n[0] + dy * n[1];
        const axis = Math.abs(n[0]) > 0.9994 ? 0 : Math.abs(n[1]) > 0.9994 ? 1 : -1;     // straight up or across
        const both = h.kind === 'gap' || e.shiftKey;
        const move = both ? gapSides(g.pairs || (g.pairs = facing(g.list.map((f) => f.polygon), widest())), g.list.findIndex((f) => f.id === h.id), h.k) : null;
        if (!free && axis >= 0) {
          const but = both ? new Set(move.map((m) => g.list[m.f].id)) : g.ids, now = base[h.k][axis] + d * n[axis];
          const s = nearest(lines(axis, but), [now]);
          if (s) { d += s.d * n[axis]; guides.push([axis, s.v, s.gap]); }
        }
        if (both) {
          const next2 = g.list.slice();
          move.forEach((m) => { next2[m.f] = Object.assign({}, next2[m.f], { polygon: moveSide(next2[m.f].polygon, m.s, d * m.way, size) }); });
          if (next2.every((f, i) => f === g.list[i] || sound(f.polygon))) { list = next2; g.good = next2; g.bad = false; } else { list = g.good || g.list; g.bad = true; }
        } else settle(h.id, moveSide(base, h.k, d, size));
      }
      pairsOf = null;
    }
    // Keep the last shape that was sound; the hand may wander further.
    function settle(id, q) { if (sound(q)) { g.good = q; g.bad = false; } else g.bad = true; swap(id, g.good || g.base); }

    // A copy is a new frame: no key, no file, last in the order, the same shape.
    const twin = (f) => Object.assign(take({ polygon: f.polygon, over: f.over }), { had: f.had });
    function startCopy() {
      const from = g.list.filter((f) => (picked.has(g.h.id) ? picked : new Set([g.h.id])).has(f.id)), made = from.map(twin);
      const id = made[from.findIndex((f) => f.id === g.h.id)].id;
      g.gap = gutter(); g.twins = made.map((f, i) => [f.id, from[i].polygon]);
      list = g.list = g.list.concat(made);
      g.ids = new Set(made.map((f) => f.id)); g.h = { kind: 'inside', id }; g.base = find(id).polygon; g.kind = 'copy';
      picked = new Set(g.ids); active = null; hot = null; pairsOf = null;
      svg.style.cursor = 'copy';
    }
    // Without a drag, the copy goes beside the frame, where it covers the least.
    function duplicate() {
      const from = list.filter((f) => picked.has(f.id));
      if (!from.length) return false;
      const b = bounds(from.map((f) => f.polygon)), w = b[2] - b[0], h = b[3] - b[1], gap = gutter() || Math.round(10 * unit());
      const spots = [[w + gap, 0], [0, h + gap], [-w - gap, 0], [0, -h - gap], [gap * 2, gap * 2]].map(([x, y]) => [clamp(x, -b[0], W() - b[2]), clamp(y, -b[1], H() - b[3])]);
      const cost = ([x, y]) => list.reduce((s, f) => { const c = bounds([f.polygon]); return s + Math.max(0, Math.min(c[2], b[2] + x) - Math.max(c[0], b[0] + x)) * Math.max(0, Math.min(c[3], b[3] + y) - Math.max(c[1], b[1] + y)); }, x || y ? 0 : Infinity);
      const [x, y] = spots.slice().sort((p, q) => cost(p) - cost(q))[0].map(Math.round);
      if (!x && !y) { say(t('framesNoRoom', host)); return false; }
      const by = (q) => q.map((p) => [p[0] + x, p[1] + y]);
      const made = from.map(twin).map((f) => Object.assign(f, { polygon: by(f.polygon), over: f.over.map(by) }));
      const ok = commit(() => { list = list.concat(made); picked = new Set(made.map((f) => f.id)); active = null; }, 'copy');
      chosen();
      return ok;
    }

    let queued = 0, lastMove = null;
    function move(e) {
      if (dead || !size) return;
      if (pan) { panMove(e); return; }
      if (g && e.pointerId !== g.pointer) return;
      if (!g) { hover(e); return; }
      if (!g.far) {
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < (g.touch ? 8 : 3)) return;
        g.far = true;
        global.clearTimeout(holdTimer);
        if (g.copy) startCopy();
        if (!tool && g.h.kind === 'none') g.from = snapped(g.from, e);
        if (g.h.kind === 'inside' && !picked.has(g.h.id)) { picked = new Set([g.h.id]); active = null; }
        if (g.h.kind === 'side' || g.h.kind === 'corner') { picked = new Set([g.h.id]); active = { id: g.h.id, kind: g.h.kind, k: g.h.k }; }
      }
      lastMove = e;
      if (!queued) queued = global.requestAnimationFrame(flush);
    }
    // Near the edge of the pane the picture comes along.
    function follows(e) {
      const r = pane.getBoundingClientRect(), by = (v, lo, hi) => (v < lo + 24 ? Math.max(-16, (v - lo - 24) / 2) : v > hi - 24 ? Math.min(16, (v - hi + 24) / 2) : 0);
      const l = pane.scrollLeft, up2 = pane.scrollTop;
      pane.scrollLeft += by(e.clientX, r.left, r.right); pane.scrollTop += by(e.clientY, r.top, r.bottom);
      if (pane.scrollLeft !== l || pane.scrollTop !== up2) { lastMove = e; queued = global.requestAnimationFrame(flush); }
    }
    function flush() {
      global.cancelAnimationFrame(queued); queued = 0;
      const e = lastMove; lastMove = null;
      if (!e || !g || !g.far) return;
      if (zoom > 1 && e.type === 'pointermove') follows(e);
      const p = at(e);
      if (tool || g.h.kind === 'none') toolMove(e, p);
      else {
        follow(p, e);
        const q = find(g.h.id).polygon, b = bounds([q]);
        if (on.sizes || g.bad) float(tip, e, g.bad ? t('framesBad', host) : g.h.kind === 'inside' ? Math.round(b[0]) + ', ' + Math.round(b[1]) : Math.round(b[2] - b[0]) + ' × ' + Math.round(b[3] - b[1]));
        else hide(tip);
        if (g.h.kind === 'corner' && on.glass) magnify(e, find(g.h.id).polygon[g.h.k] || p);
      }
      draw();
    }
    function up(e) {
      if (pan) { panEnd(e); return; }
      if (press) { pressUp(e); return; }
      if (!g || e.pointerId !== g.pointer) return;
      if (e.type === 'pointercancel') { cancel(); return; }
      lastMove = lastMove || (g.far ? e : null);
      if (g.far) flush();
      if (g.twice && !g.far && g.h.kind === 'side') { hold(e, g.h, g.from); if (!g) return; }
      const was = g;
      if (tool || was.h.kind === 'none') { toolUp(e); return; }
      if (!was.far && !was.added) {
        finish();
        if (was.twice) { dropCorner(was.h.id, was.h.k); return; }
        // On a Mac, Ctrl and a click is the right button.
        if (MAC && e.ctrlKey && was.mac) { context(was.mac); return; }
        // With clickCorner, a click on a side of the frame already selected is the whole gesture. It is not
        // kept as a first press: a double-click would take the new corner away again.
        if (o.clickCorner && was.sole && !was.many && was.h.kind === 'side') { commit(() => insert(was.h.id, was.h.k, was.from) !== null, 'corner'); hover(e); return; }
        last = was.many ? null : { t: Date.now(), x: e.clientX, y: e.clientY };
        click(was.h.kind === 'gap' ? { kind: 'none' } : was.h, was.many);
        return;
      }
      const made = list, chose = [...picked], part = active;
      was.undo();                                                          // so that commit sees the way from before to now
      finish();
      // A copy left where the frame is would lie on it unseen.
      if (was.twins && was.twins.every(([id, q]) => same(made.find((f) => f.id === id).polygon, q))) { draw(); hover(e); return; }
      commit(() => { list = made.map((f) => { const old = was.list.find((x) => x.id === f.id); return old === f ? f : Object.assign({}, f, { polygon: f.polygon.map((p) => [Math.round(p[0]), Math.round(p[1])]), over: f.over.map((v) => v.map((p) => [Math.round(p[0]), Math.round(p[1])])) }); }); picked = new Set(chose); active = part; }, was.kind || (was.h.kind === 'inside' ? 'move' : was.added ? 'corner' : 'shape'));
      chosen();
      hover(e);
    }
    function cancel() {
      if (!g) return;
      global.cancelAnimationFrame(queued); queued = 0; lastMove = null;
      g.undo();
      open = [];
      finish(); draw();
    }
    // Right click: a point on a side, away with a corner, and the menu inside a frame.
    function context(e) {
      if (dead || !size) return;
      e.preventDefault();
      if (g && MAC && e.ctrlKey) g.mac = e;
      if (g || tool || e.pointerType === 'touch') return;
      const p = at(e);
      let h = under(p, false);
      if (h.kind === 'gap') h = under(p, false, true);
      hide(tip);
      if (h.kind === 'side') commit(() => insert(h.id, h.k, p) !== null, 'corner');
      else if (h.kind === 'corner') dropCorner(h.id, h.k);
      else if (h.kind === 'inside') {
        if (!picked.has(h.id)) click({ kind: 'inside', id: h.id });
        UI.menu(menuFor(), { at: { x: e.clientX, y: e.clientY }, label: t('framesFrame', host, { n: place(h.id) + 1 }) });
      }
      hover(e);
    }
    const menuFor = () => [
      { label: t('framesHalfAcross', host), icon: 'scissors', disabled: picked.size !== 1, run: () => halve(0) },
      { label: t('framesHalfDown', host), icon: 'scissors', disabled: picked.size !== 1, run: () => halve(1) },
      { label: t('framesMerge', host), icon: 'combine', keys: 'm', disabled: list.length < 2, run: merge },
      { label: t('framesStraight', host), icon: 'crop', run: straighten },
      { label: t('framesCopy', host), icon: 'copy', keys: 'mod+d', run: duplicate },
      '-', { label: t('framesRemove', host), icon: 'trash', danger: true, run: remove }];

    /* hover: what a press would do, before it is pressed */
    function hover(e) {
      if (e.pointerType === 'touch') return;
      const h = tool || space ? null : under(at(e), false), same = h && hot && h.kind === hot.kind && h.id === hot.id && h.k === hot.k;
      svg.style.cursor = cursor(h);
      if (tool === 'draw' && open.length) { lastPoint = at(e); draw(); }
      if (same) return;
      hot = h;
      hide(tip); global.clearTimeout(hintTimer);
      drawOver();
      const words = on.tips && h && { side: o.clickCorner && picked.size === 1 && picked.has(h.id) ? 'framesTipSideClick' : 'framesTipSide', corner: 'framesTipCorner', gap: 'framesTipGap', inside: picked.size ? '' : 'framesTipInside' }[h.kind];
      if (words) hintTimer = global.setTimeout(() => float(tip, e, t(words, host)), 400);
    }
    function leave() { if (g) return; hot = null; hide(tip); global.clearTimeout(hintTimer); drawOver(); }
    function float(n, e, words) {
      if (words !== undefined) n.textContent = words;
      n.hidden = false;
      const r = host.getBoundingClientRect(), w = n.offsetWidth, h = n.offsetHeight;
      n.style.left = clamp(e.clientX - r.left + 14, 0, Math.max(0, r.width - w)) + 'px';
      n.style.top = (e.clientY - r.top + 20 + h > r.height ? e.clientY - r.top - h - 12 : e.clientY - r.top + 20) + 'px';
    }
    // A closer look at the corner in hand, off to the side so the hand does not cover it.
    function magnify(e, p) {
      if (!img.naturalWidth) return;
      const side = 132, k = Math.max(2, 3 / unit());
      glass.hidden = false;
      glass.style.backgroundImage = 'url("' + (img.currentSrc || img.src).replace(/["\\\n]/g, encodeURIComponent) + '")';
      glass.style.backgroundSize = W() * k + 'px ' + H() * k + 'px';
      glass.style.backgroundPosition = side / 2 - p[0] * k + 'px ' + (side / 2 - p[1] * k) + 'px';
      put(glassLines, { viewBox: [p[0] - side / 2 / k, p[1] - side / 2 / k, side / k, side / k].join(' ') });
      glassLines.replaceChildren(...list.map((f) => make('polygon', { points: text(f.polygon), class: 'ui-frames__shape' })));
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      glass.style.left = clamp(x - side - 28 < 0 ? x + 28 : x - side - 28, 0, Math.max(0, r.width - side)) + 'px';
      glass.style.top = clamp(y - side - 28 < 0 ? y + 28 : y - side - 28, 0, Math.max(0, r.height - side)) + 'px';
    }

    /* ---- Tools, and a drag on an empty place, which draws a frame ---- */

    let lastPoint = null;
    function toolDown(e, p) {
      if (tool === 'merge') { e.preventDefault(); svg.focus({ preventScroll: true }); partner(list.filter((f) => !picked.has(f.id) && inside(f.polygon, p)).sort((a, b) => area(a.polygon) - area(b.polygon))[0]); return; }
      if (tool === 'draw') {
        // The corner is set when the pointer lets go, so that two fingers can still zoom.
        e.preventDefault(); svg.focus({ preventScroll: true });   // the press moves no focus of its own now
        if (press) { if (e.pointerId !== press.id && e.pointerType === 'touch') { press = null; draw(); } return; }
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, p: snapped(p, e) };
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* made up */ }
        return;
      }
      begin(e, { kind: 'none' }, p);
      open = [p];
      if (tool === 'find') { finish(); open = []; findAt(p); }
    }
    function pressUp(e) {
      if (e.pointerId !== press.id) return;
      const was = press, far = Math.hypot(e.clientX - was.x, e.clientY - was.y) > 12, p = far ? snapped(at(e), e) : was.p;
      press = null;
      if (e.type === 'pointercancel') { draw(); return; }
      if (!open.length && far) { if (add(box(was.p[0], was.p[1], p[0], p[1])) !== null) setTool(null); return; }      // from corner to corner
      if (open.length > 2 && (dist(open[0], p) < 12 * unit() || dist(open[open.length - 1], p) < 4 * unit())) { closeDraw(); return; }
      if (open.length < o.corners) open.push(p); else say(t('framesCorners', host, { count: o.corners }));
      draw();
    }
    function partner(f) {
      if (!f) return;
      picked = new Set([...picked, f.id]);
      setTool(null); merge();
    }
    function toolMove(e, p) {
      if (tool === 'lasso') { if (dist(open[open.length - 1], p) > 2 * unit()) open.push(p); }
      else if (tool === 'cut') open = [g.from, p];
      else {
        let v = p;
        if (!e.altKey) {
          guides = [];
          const sx = nearest(lines(0, new Set()), [p[0]]), sy = nearest(lines(1, new Set()), [p[1]]);
          v = [sx ? sx.v : p[0], sy ? sy.v : p[1]];
          if (sx) guides.push([0, sx.v, sx.gap]); if (sy) guides.push([1, sy.v, sy.gap]);
        }
        if (e.shiftKey) { const s = Math.max(Math.abs(v[0] - g.from[0]), Math.abs(v[1] - g.from[1])); v = [g.from[0] + Math.sign(v[0] - g.from[0] || 1) * s, g.from[1] + Math.sign(v[1] - g.from[1] || 1) * s]; }
        open = box(g.from[0], g.from[1], clamp(v[0], 0, W()), clamp(v[1], 0, H()));
        const b = bounds([open]);
        if (on.sizes) float(tip, e, Math.round(b[2] - b[0]) + ' × ' + Math.round(b[3] - b[1]));
      }
    }
    function toolUp() {
      const was = g, points = open, used = tool;
      finish(); open = [];
      if (!was.far) { if (!used) click({ kind: 'none', at: was.from }); draw(); return; }
      if (used === 'cut') { slice(points[0], points[1]); return; }
      let q = points;
      if (used === 'lasso') { let by = 2 * unit(); do { q = tidy(simplify(points.concat([points[0]]), by).slice(0, -1)); by *= 1.5; } while (q.length > o.corners); }
      if (used) setTool(null);
      add(q);
    }
    // An outline that cannot be used stays, to be put right with Ctrl+Z.
    function closeDraw() { if (open.length < 3) { say(t('framesThree', host)); return; } if (add(open) !== null) setTool(null); }
    async function findAt(p) {
      say(t('framesFinding', host));
      try { const q = await o.find([Math.round(p[0]), Math.round(p[1])]); if (dead) return; say(''); if (q && q.length > 2) { setTool(null); add(q); } else say(t('framesNotFound', host)); }
      catch (e) { global.console.error('UIComponents.frames: find failed', e); say(t('framesNotFound', host)); }
    }
    function setTool(name) {
      tool = tool === name ? null : name || null;
      open = []; press = null; hot = null; lastPoint = null;
      svg.style.cursor = cursor(null);
      say(tool ? t({ draw: 'framesDrawHelp', lasso: 'framesLassoHelp', cut: 'framesCutHelp', find: 'framesFindHelp', merge: 'framesMergeHelp' }[tool], host) : '');
      draw();
    }

    /* ---- What a frame can be told ---- */

    function add(polygon, data) {
      const q = tidy(forward(polygon.map((p) => [clamp(+p[0], 0, W()), clamp(+p[1], 0, H())])));
      if (!sound(q)) { say(t('framesBad', host)); draw(); return null; }
      const f = take(Object.assign({}, data, { polygon: q }));
      commit(() => { list = list.concat([f]); picked = new Set([f.id]); active = null; }, 'add');
      chosen();
      return place(f.id);
    }
    // A square where it covers the least of what is there already.
    function square() {
      const heights = polys().map((q) => { const b = bounds([q]); return Math.min(b[2] - b[0], b[3] - b[1]); });
      // Only where people are looking.
      const v = pane.getBoundingClientRect(), r = svg.getBoundingClientRect(), u = unit();
      let see = [clamp((v.left - r.left) * u, 0, W()), clamp((v.top - r.top) * u, 0, H()), clamp((v.right - r.left) * u, 0, W()), clamp((v.bottom - r.top) * u, 0, H())];
      if (see[2] - see[0] < o.min * 2 || see[3] - see[1] < o.min * 2) see = [0, 0, W(), H()];
      const w = see[2] - see[0], h = see[3] - see[1], s = Math.round(clamp(heights.length ? middle(heights) : Math.min(w, h) * 0.3, o.min * 2, Math.min(w, h) * 0.5));
      let best = null, least = Infinity;
      const seen = [(see[0] + see[2]) / 2, (see[1] + see[3]) / 2];
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
        const x = Math.floor(see[0] + (w - s) * i / 12), y = Math.floor(see[1] + (h - s) * j / 12);
        const covered = list.reduce((sum, f) => { const b = bounds([f.polygon]); return sum + Math.max(0, Math.min(b[2], x + s) - Math.max(b[0], x)) * Math.max(0, Math.min(b[3], y + s) - Math.max(b[1], y)); }, 0);
        const cost = covered + dist([x + s / 2, y + s / 2], seen) * 0.01;
        if (cost < least) { least = cost; best = [x, y]; }
      }
      return add(box(best[0], best[1], best[0] + s, best[1] + s));
    }
    function remove() {
      if (!picked.size) return false;
      const n = list.findIndex((f) => picked.has(f.id)), gone = picked;
      const ok = commit(() => { list = list.filter((f) => !gone.has(f.id)); picked = new Set(); }, 'remove');
      const f = list[Math.min(n, list.length - 1)];
      if (ok && f && nodes.has(f.id) && doc.activeElement === svg) nodes.get(f.id).g.focus({ preventScroll: true });
      say(t('framesGone', host)); chosen();
      return ok;
    }
    function merge() {
      const all = list.filter((f) => picked.has(f.id));
      if (tool === 'merge') { setTool(null); return false; }
      if (!all.length || list.length < 2) { say(t('framesNothing', host)); return false; }
      if (all.length < 2) { setTool('merge'); return false; }               // the next frame pressed is the other one
      const q = join(all.map((f) => f.polygon), widest());
      if (!q) { say(t('framesApart', host)); return false; }
      if (!sound(q)) { say(t('framesBad', host)); return false; }
      const one = Object.assign({}, all[0], { polygon: q, over: all.flatMap((f) => f.over) });
      const ok = commit(() => { list = list.filter((f) => f === all[0] || !picked.has(f.id)).map((f) => (f === all[0] ? one : f)); picked = new Set([one.id]); active = null; }, 'merge');
      chosen();
      return ok;
    }
    // Every frame the stroke crosses; where it crosses selected ones, only those.
    function slice(a, b) {
      let done = 0;
      const parted = (f) => { const parts = cut(f.polygon, a, b, 10 * unit()); return parts && parts.every(sound) ? readingOrder(parts, o.reading).map((i) => parts[i]) : null; };
      const only = list.some((f) => picked.has(f.id) && parted(f));
      commit(() => {
        list = list.flatMap((f) => {
          if (only && !picked.has(f.id)) return [f];
          const parts = parted(f);
          if (!parts) return [f];
          done++;
          // What stuck out of the frame goes with the piece it touches.
          const mine = parts.map(() => []);
          f.over.forEach((v) => { const m = bounds([v]), c = [(m[0] + m[2]) / 2, (m[1] + m[3]) / 2]; let k = parts.findIndex((q) => inside(q, c)); if (k < 0) { const d = parts.map((q) => Math.min(...q.map((p, i) => onSide(p, q[(i + 1) % q.length], c).d))); k = d.indexOf(Math.min(...d)); } mine[k].push(v); });
          return parts.map((q, i) => (i ? Object.assign(take({ polygon: q }), { over: mine[i] }) : Object.assign({}, f, { polygon: q, over: mine[0] })));
        });
      }, 'split');
      if (done) { setTool(null); chosen(); } else say(t('framesCutMiss', host));
      return done > 0;
    }
    function halve(axis) {
      const f = list.find((x) => picked.has(x.id));
      if (!f || picked.size !== 1) return false;
      const b = bounds([f.polygon]), m = (b[axis] + b[axis + 2]) / 2;
      if (!cut(f.polygon, ...(axis ? [[b[0] - 1, m], [b[2] + 1, m]] : [[m, b[1] - 1], [m, b[3] + 1]]), 10 * unit())) return false;
      return axis ? slice([b[0] - 1, m], [b[2] + 1, m]) : slice([m, b[1] - 1], [m, b[3] + 1]);
    }
    // Back to a plain box.
    const straighten = () => commit(() => { list = list.map((f) => (picked.has(f.id) ? Object.assign({}, f, { polygon: box(...bounds([f.polygon])) }) : f)); active = null; }, 'shape');
    // Every gap as wide as the usual one, each side going half the way.
    function even(width) {
      const want = width || gutter();
      if (!want) { say(t('framesNoGap', host)); return false; }
      const by = new Map();
      pairs().filter((p) => p.gap > 0.5).forEach((p) => [[p.a, p.i], [p.b, p.j]].forEach(([f, s]) => { const k = f + ':' + s; if (!by.has(k)) by.set(k, []); by.get(k).push((p.gap - want) / 2); }));
      const ok = commit(() => {
        const out = list.slice();
        by.forEach((d, k) => { const [f, s] = k.split(':').map(Number); const q = moveSide(out[f].polygon, s, d.reduce((x, y) => x + y, 0) / d.length, size).map((p) => [Math.round(p[0]), Math.round(p[1])]); if (sound(q) && q.some((p, i) => dist(p, out[f].polygon[i]) >= 0.5)) out[f] = Object.assign({}, out[f], { polygon: q }); });
        list = out;
      }, 'even');
      say(t(ok ? 'framesEvenDone' : 'framesEvenAlready', host, { count: Math.round(want) }));
      return ok;
    }

    /* ---- Keys ---- */

    function key(e) {
      if (dead || !size || e.isComposing) return false;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return false;
      const k = e.key, mod = e.ctrlKey || e.metaKey, low = k.length === 1 ? k.toLowerCase() : k;
      if (g) { if (k === 'Escape') { cancel(); return true; } return false; }
      if (tool === 'draw' && open.length && ((mod && low === 'z' && !e.shiftKey) || k === 'Backspace' || k === 'Delete')) { open.pop(); press = null; draw(); return true; }
      if (mod && low === 'z') return step(e.shiftKey ? next : past, e.shiftKey ? past : next) || true;
      if (mod && low === 'y') return step(next, past) || true;
      if (mod && low === 'a') { picked = new Set(list.map((f) => f.id)); active = null; draw(); chosen(); return true; }
      if (mod && low === 'd') return duplicate() || true;
      if (mod && !k.startsWith('Arrow')) return false;
      if (tool) {
        if (k === 'Escape') { setTool(null); return true; }
        if (tool === 'draw' && k === 'Enter') { closeDraw(); return true; }
        if (tool === 'merge' && (k === 'Enter' || k === ' ')) { partner(list.find((x) => nodes.has(x.id) && nodes.get(x.id).g === doc.activeElement && !picked.has(x.id))); return true; }
        if (k === 'Delete' || k === 'Backspace') return true;
      }
      const simple = { n: square, d: () => setTool('draw'), l: () => setTool('lasso'), x: () => setTool('cut'), m: merge, g: () => even(), '0': () => zoomTo(1), '+': () => zoomTo(zoom * 1.25), '=': () => zoomTo(zoom * 1.25), '-': () => zoomTo(zoom / 1.25) }[low];
      if (simple && !e.altKey) { simple(); return true; }
      const f = list.find((x) => picked.has(x.id));
      if (!f) return false;
      const n = f.polygon.length;
      // S goes round the sides, C round the corners (with Shift the other way).
      if (low === 's' || low === 'c') {
        const kind = low === 's' ? 'side' : 'corner', from = active && active.id === f.id && active.kind === kind ? active.k : e.shiftKey ? 0 : -1;
        picked = new Set([f.id]); active = { id: f.id, kind, k: (from + (e.shiftKey ? -1 : 1) + n) % n };
        draw(); UI.announce(t(kind === 'side' ? 'framesSide' : 'framesCorner', host, { n: active.k + 1, total: n }), svg);
        return true;
      }
      if (k === 'Escape') { if (active) active = null; else picked = new Set(); draw(); chosen(); return true; }
      if (k === 'Insert' || low === 'p') { if (!active || active.kind !== 'side') return false; const a = f.polygon[active.k], b = f.polygon[(active.k + 1) % n], side = active.k; return commit(() => insert(f.id, side, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) !== null, 'corner') || true; }
      if ((k === 'Delete' || k === 'Backspace') && e.repeat) return true;     // a key held too long takes one thing away
      if (k === 'Delete' || k === 'Backspace') { if (active && active.kind === 'corner') dropCorner(f.id, active.k); else remove(); return true; }
      if (k === ' ') { if (nodes.has(f.id)) UI.menu(menuFor(), { at: nodes.get(f.id).g }); return true; }
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (!way) return false;
      const by = Math.max(1, Math.round(unit())) * (e.shiftKey ? 10 : 1), dx = way[0] * by, dy = way[1] * by;
      commit(() => {
        if (active && active.kind === 'corner') {
          const q = f.polygon.map((p, i) => (i === active.k ? [clamp(p[0] + dx, 0, W()), clamp(p[1] + dy, 0, H())] : p));
          if (sound(q)) swap(f.id, q);
        } else if (active || mod) {
          // With Ctrl the right and lower sides follow; with a side chosen, that one.
          const sideTo = active ? active.k : f.polygon.map((_p, i) => i).sort((x, y) => { const a = normal(f.polygon, x), b = normal(f.polygon, y); const v = way[0] ? 0 : 1; return b[v] - a[v]; })[0];
          const nn = normal(f.polygon, sideTo), q = moveSide(f.polygon, sideTo, dx * nn[0] + dy * nn[1], size).map((p) => [Math.round(p[0]), Math.round(p[1])]);
          if (sound(q)) swap(f.id, q);
        } else {
          const b = bounds(list.filter((x) => picked.has(x.id)).map((x) => x.polygon)), x = clamp(dx, -b[0], W() - b[2]), y = clamp(dy, -b[1], H() - b[3]), move2 = (q) => q.map((p) => [p[0] + x, p[1] + y]);
          if (!x && !y) return;
          list = list.map((v) => (picked.has(v.id) ? Object.assign({}, v, { polygon: move2(v.polygon), over: v.over.map(move2) }) : v));
        }
      }, 'nudge', [...picked].join() + (active ? active.kind + active.k : ''));
      return true;
    }
    const onKey = (e) => {
      if (bar.contains(e.target) && !['Escape', 'Delete'].includes(e.key) && !(e.ctrlKey || e.metaKey)) return;
      // Held over the picture, Space moves it; pressed for a moment, it opens the menu of the frame.
      if (e.key === ' ' && !g && !tool && (hot || space) && svg.contains(e.target)) { if (!space) { space = { at: Date.now() }; svg.style.cursor = 'grab'; } e.preventDefault(); return; }
      if (key(e)) { e.preventDefault(); e.stopPropagation(); }
    };
    const onKeyUp = (e) => {
      if (e.key !== ' ' || !space) return;
      const was = space;
      space = null; svg.style.cursor = cursor(hot);
      if (!was.used && Date.now() - was.at < 400 && host.contains(e.target)) key(e);
    };
    const onBlur = () => { space = null; press = null; pan = null; cancel(); svg.style.cursor = cursor(hot); };

    /* ---- Zoom and pan: the pane scrolls, so a finger, a wheel and the bars all work ---- */

    function zoomTo(z, around) {
      const was = page.getBoundingClientRect(), v = pane.getBoundingClientRect();
      const c = around || { clientX: v.left + v.width / 2, clientY: v.top + v.height / 2 };
      const fx = (c.clientX - was.left) / Math.max(1, was.width), fy = (c.clientY - was.top) / Math.max(1, was.height);
      zoom = clamp(z, 1, 8);
      page.style.setProperty('--ui-frames-zoom', String(zoom));
      const now = page.getBoundingClientRect();
      pane.scrollLeft += now.left + fx * now.width - c.clientX;
      pane.scrollTop += now.top + fy * now.height - c.clientY;
      draw();
    }
    const wheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (!g) zoomTo(zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.004)), e); };
    let pan = null, pinch = null;
    const panStart = (e) => { e.preventDefault(); if (space) space.used = true; pan = { id: e.pointerId, x: e.clientX, y: e.clientY, l: pane.scrollLeft, t: pane.scrollTop }; try { svg.setPointerCapture(e.pointerId); } catch (err) { /* made up */ } svg.style.cursor = 'grabbing'; };
    const panMove = (e) => { if (e.pointerId !== pan.id) return; pane.scrollLeft = pan.l - (e.clientX - pan.x); pane.scrollTop = pan.t - (e.clientY - pan.y); };
    const panEnd = (e) => { if (e.pointerId !== pan.id) return; pan = null; svg.style.cursor = cursor(hot); };
    const spread = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    // A touch on the frame in hand is ours; every other finger scrolls as usual.
    const touchStart = (e) => {
      if (!size) return;
      if (g && g.pen) { e.preventDefault(); return; }
      if (e.touches.length === 2) { press = null; cancel(); pinch = { d: spread(e), z: zoom }; e.preventDefault(); return; }
      if (e.touches.length === 1 && (tool || under(at(e.touches[0]), true).id && picked.has(under(at(e.touches[0]), true).id))) e.preventDefault();
    };
    const touchMove = (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      zoomTo(pinch.z * spread(e) / Math.max(1, pinch.d), { clientX: (e.touches[0].clientX + e.touches[1].clientX) / 2, clientY: (e.touches[0].clientY + e.touches[1].clientY) / 2 });
    };
    const touchEnd = (e) => { if (e.touches.length < 2) pinch = null; };

    /* ---- Drawing: only what changed is touched ---- */

    const nodes = new Map();
    function draw() {
      if (!size || dead) return;
      const u = unit();
      put(svg, { viewBox: '0 0 ' + W() + ' ' + H(), 'aria-label': t('framesLabel', host, { count: list.length }) });
      nodes.forEach((n, id) => { if (!find(id)) { if (n.g.contains(doc.activeElement)) svg.focus({ preventScroll: true }); n.g.remove(); nodes.delete(id); } });
      list.forEach((f, i) => {
        let n = nodes.get(f.id);
        if (!n) {
          n = { g: make('g', { class: 'ui-frames__frame', role: 'button', tabindex: '0' }), body: make('polygon', { class: 'ui-frames__shape' }), over: make('g'), tag: make('g', { class: 'ui-frames__tag', 'aria-hidden': 'true' }), dot: make('circle'), num: make('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }) };
          n.tag.append(n.dot, n.num); n.g.append(n.body, n.over, n.tag);
          n.g.addEventListener('focus', () => { if (!g && !tool && n.g.matches(':focus-visible') && !picked.has(f.id)) { picked = new Set([f.id]); active = null; draw(); chosen(); } });
          nodes.set(f.id, n);
        }
        if (layer.frames.children[i] !== n.g) layer.frames.insertBefore(n.g, layer.frames.children[i] || null);
        const b = bounds([f.polygon]), r = 11 * u, c = [Math.min(b[0] + r * 1.4, (b[0] + b[2]) / 2), Math.min(b[1] + r * 1.4, (b[1] + b[3]) / 2)];
        put(n.body, { points: text(f.polygon) });
        put(n.g, { 'aria-pressed': String(picked.has(f.id)), 'data-check': f.data.check ? '' : null, 'aria-label': t('framesFrame', host, { n: i + 1 }) + ', ' + Math.round(b[2] - b[0]) + ' × ' + Math.round(b[3] - b[1]) + (f.data.check ? ', ' + f.data.check : '') });
        if (n.over.childNodes.length !== f.over.length) n.over.replaceChildren(...f.over.map(() => make('polygon', { class: 'ui-frames__out' })));
        f.over.forEach((v, k) => put(n.over.childNodes[k], { points: text(v) }));
        put(n.dot, { cx: c[0], cy: c[1], r }); put(n.num, { x: c[0], y: c[1], 'font-size': 12 * u });
        n.num.textContent = (i + 1) + (f.data.check ? '?' : '');
      });
      layer.extra.replaceChildren(...o.suggestions.map((b, i) => {
        const s = make('polygon', { class: 'ui-frames__suggest', points: text(outline(b)), role: 'button', tabindex: '0', 'aria-label': t('framesSuggest', host) });
        // A pointer goes the same way as everywhere, so a frame that lies here is still taken hold of; see click().
        s.addEventListener('click', (e) => { if (!e.detail) accept(i); });
        s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); accept(i); } });
        return s;
      }));
      drawOver(); drawBar();
    }
    // Corners, what is under the pointer, snapping lines and what is being drawn.
    function drawOver() {
      if (!size || dead) return;
      const u = unit(), out = [], coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
      const show = new Set(picked);
      if (hot && hot.id) show.add(hot.id);
      const now = g && g.far && g.h.id ? g.h : hot;
      if (now && now.id && find(now.id) && (now.kind === 'side' || now.kind === 'gap')) {
        const ends = (q, k) => { const a = q[k], b = q[(k + 1) % q.length]; return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'ui-frames__hot' }; };
        if (now.kind === 'gap') gapSides(pairs(), place(now.id), now.k).forEach((m) => list[m.f] && out.push(make('line', ends(list[m.f].polygon, m.s))));
        else out.push(make('line', ends(find(now.id).polygon, now.k)));
      }
      if (active && active.kind === 'side' && find(active.id)) { const q = find(active.id).polygon, a = q[active.k], b = q[(active.k + 1) % q.length]; out.push(make('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'ui-frames__hot' })); }
      if (!tool) show.forEach((id) => { const f = find(id); if (f && picked.size < 2 || (f && hot && hot.id === id)) f.polygon.forEach((p, k) => out.push(make('circle', { cx: p[0], cy: p[1], r: (now && now.kind === 'corner' && now.id === id && now.k === k ? 8 : coarse ? 8 : 5) * u, class: 'ui-frames__corner' + ((active && active.kind === 'corner' && active.id === id && active.k === k) || (now && now.kind === 'corner' && now.id === id && now.k === k) ? ' ui-frames__corner--hot' : '') }))); });
      guides.forEach(([axis, v, gap]) => out.push(make('line', Object.assign({ class: 'ui-frames__guide' + (gap ? ' ui-frames__guide--gap' : '') }, axis ? { x1: 0, x2: W(), y1: v, y2: v } : { x1: v, x2: v, y1: 0, y2: H() }))));
      if (open.length) out.push(make(tool || !g ? 'polyline' : 'polygon', { points: text(tool === 'draw' && lastPoint && open.length ? open.concat([lastPoint]) : open), class: tool === 'cut' ? 'ui-frames__cut' : 'ui-frames__open' }));
      if (tool === 'draw') open.forEach((p) => out.push(make('circle', { cx: p[0], cy: p[1], r: 5 * u, class: 'ui-frames__corner' })));
      layer.over.replaceChildren(...out);
      const lit = now && now.kind === 'inside' ? now.id : null;
      nodes.forEach((n, id) => n.g.toggleAttribute('data-ui-hot', id === lit));
    }

    const buttons = {};
    function button(name, icon, word, run, keys) {
      const b = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', on: { click: run } }, UI.icon(icon));
      b.word = () => { const w = t(word, host) + (keys ? ' (' + keys + ')' : ''); b.setAttribute('aria-label', t(word, host)); b.setAttribute('data-ui-tooltip', w); };
      b.word(); buttons[name] = b;
      return b;
    }
    const sets = {
      square: () => button('square', 'plus', 'framesNew', square, 'N'), draw: () => button('draw', 'polygon', 'framesDraw', () => setTool('draw'), 'D'),
      lasso: () => button('lasso', 'lasso', 'framesLasso', () => setTool('lasso'), 'L'), cut: () => button('cut', 'scissors', 'framesCut', () => setTool('cut'), 'X'),
      merge: () => button('merge', 'combine', 'framesMerge', merge, 'M'), even: () => button('even', 'columns', 'framesEven', () => even(), 'G'),
      copy: () => button('copy', 'copy', 'framesCopy', duplicate, MAC ? '⌘D' : 'Ctrl+D'),
      options: () => { const b = button('options', 'sliders-horizontal', 'framesOptions', () => UI.menu(optionMenu(), { at: b, label: t('framesOptions', host) })); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); return b; },
      remove: () => button('remove', 'trash', 'framesRemove', remove, 'Del'),
      undo: () => [button('undo', 'undo-2', 'undo', () => step(past, next), 'Ctrl+Z'), button('redo', 'redo-2', 'redo', () => step(next, past), 'Ctrl+Y')],
      zoom: () => [button('out', 'minus', 'viewerZoomOut', () => zoomTo(zoom / 1.25), '-'), button('in', 'plus', 'viewerZoomIn', () => zoomTo(zoom * 1.25), '+'), button('fit', 'maximize-2', 'viewerZoomFit', () => zoomTo(1), '0')]
    };
    if (o.find) sets.find = () => button('find', 'target', 'framesFind', () => setTool('find'));
    const WORDS = { snapFrames: 'framesSnapFrames', snapEdges: 'framesSnapEdges', snapGaps: 'framesSnapGaps', gaps: 'framesGaps', sketch: 'framesSketch', glass: 'framesGlass', sizes: 'framesSizes', tips: 'framesTips' };
    function feature(name, value) {
      if (!(name in FEATURES)) return;
      on[name] = !!value;
      if (store) store.set(Object.assign({}, store.get(), { [name]: !!value }));
      hot = null; svg.style.cursor = cursor(null); draw();
      if (o.onFeatures) o.onFeatures(Object.assign({}, on));
    }
    const optionMenu = () => [{ heading: t('framesOptions', host) }].concat(Object.keys(FEATURES).filter((k) => !o.hide.includes(k)).map((k) => ({ label: t(WORDS[k], host), checked: on[k], stay: true, run: (v) => feature(k, v) })));
    const drawBar = () => {
      const can = (n, v) => { if (buttons[n]) buttons[n].disabled = !v; };
      ['draw', 'lasso', 'cut', 'find', 'merge'].forEach((n) => { if (buttons[n]) buttons[n].setAttribute('aria-pressed', String(tool === n)); });
      can('merge', picked.size && list.length > 1); can('copy', picked.size); can('remove', picked.size); can('undo', past.length); can('redo', next.length); if (!g) can('even', pairs().length); can('out', zoom > 1); can('fit', zoom > 1); can('in', zoom < 8);
    };
    if (o.tools) bar.append(...o.tools.concat(o.find && !o.tools.includes('find') ? ['find'] : []).filter((n) => sets[n]).flatMap((n) => sets[n]()));
    const speak = () => { bar.setAttribute('aria-label', t('framesTools', host)); Object.values(buttons).forEach((b) => b.word()); draw(); };
    doc.addEventListener('ui-strings', speak);

    /* ---- Start ---- */

    const heard = [[svg, 'pointerdown', down], [svg, 'pointermove', move], [svg, 'pointerup', up], [svg, 'pointercancel', up], [svg, 'pointerleave', leave], [svg, 'contextmenu', context], [svg, 'touchstart', touchStart, { passive: false }], [svg, 'touchmove', touchMove, { passive: false }],
      [svg, 'touchend', touchEnd], [svg, 'touchcancel', touchEnd], [pane, 'wheel', wheel, { passive: false }], [host, 'keydown', onKey], [global, 'keyup', onKeyUp], [global, 'blur', onBlur]];
    heard.forEach(([n, type, fn, opt]) => n.addEventListener(type, fn, opt));
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => { if (!g) draw(); });
    if (sizes) sizes.observe(pane);
    function start() {
      if (dead) return;
      if (!size) size = img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : (() => { const b = list.length ? bounds(polys()) : [0, 0, 1000, 1000]; return [Math.ceil(b[2]), Math.ceil(b[3])]; })();
      page.style.setProperty('--ui-frames-ratio', String(W() / H()));
      fit(); ready = true; draw(); speak();
      if (o.onReady) o.onReady(me);
    }
    const load = (items) => { cancel(); list = (items || []).map(take); picked = new Set(); active = null; hot = null; past = []; next = []; pairsOf = null; if (ready) { fit(); draw(); } };

    const me = {
      node: host, value, load,
      get size() { return size && size.slice(); }, get busy() { return !!g; }, get tool() { return tool; }, get zoom() { return zoom; },
      get selected() { return [...picked].map(place).sort((a, b) => a - b); },
      select(which) { picked = new Set([].concat(which === null || which === undefined ? [] : which).map((i) => list[i] && list[i].id).filter(Boolean)); active = null; draw(); chosen(); },
      setTool: (name) => { if (tool !== (name || null)) setTool(name || null); }, add, square, remove, merge, even, straighten, duplicate,
      // Only what is cut from now on follows it: the order, the undo and the selection stay.
      get reading() { return o.reading || 'ltr'; }, set reading(way) { o.reading = way; },
      get features() { return Object.assign({}, on); }, setFeature: feature,
      split: (a, b) => slice(a, b), halve: (way) => halve(way === 'down' || way === 1 ? 1 : 0),
      move(from, to) { return commit(() => { const f = list[from]; if (!f) return false; list = list.filter((x) => x !== f); list.splice(clamp(to, 0, list.length), 0, f); return true; }, 'order'); },
      /* The app's own fields of one frame; undefined takes one away. A step like any other, so Undo knows it. */
      data(i, more) { return commit(() => { const f = list[i]; if (!f) return false; const d = Object.assign({}, f.data); Object.keys(more || {}).forEach((k) => { if (OWN.includes(k) || k === '__proto__') return; if (more[k] === undefined) delete d[k]; else d[k] = more[k]; }); if (JSON.stringify(d) === JSON.stringify(f.data)) return false; list = list.map((x) => (x === f ? Object.assign({}, f, { data: d }) : x)); }, 'data'); },
      order: (way) => commit(() => { const o2 = readingOrder(polys(), way || 'ltr'); list = o2.map((i) => list[i]); }, 'order'),
      suggest(boxes) { o.suggestions = boxes || []; draw(); },
      undo: () => step(past, next), redo: () => step(next, past), zoomTo, key,
      // The picture inside one frame, clear outside its outline. The picture has to come from this site.
      async crop(i, type = 'image/png', quality) {
        const f = list[i], b = bounds([f.polygon, ...f.over]), c = doc.createElement('canvas'), x = c.getContext('2d');
        c.width = b[2] - b[0]; c.height = b[3] - b[1];
        x.translate(-b[0], -b[1]); x.beginPath();
        [forward(f.polygon), ...f.over.map(forward)].forEach((q) => { q.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); });
        x.clip(); x.drawImage(img, 0, 0, W(), H());
        return new Promise((ok, no) => c.toBlob((blob) => (blob ? ok(blob) : no(new Error('no picture'))), type, quality));
      },
      destroy() {
        cancel(); dead = true; global.clearTimeout(hintTimer); heard.forEach(([n, type, fn, opt]) => n.removeEventListener(type, fn, opt)); if (sizes) sizes.disconnect();
        doc.removeEventListener('ui-strings', speak); [bar, pane, tip, glass, note].forEach((n) => n.remove()); host.classList.remove('ui-frames'); editors.delete(host);
      }
    };
    editors.set(host, me);
    load(o.frames);
    if (o.image && UI.safeUrl(o.image)) {
      img.addEventListener('load', () => { if (!ready) start(); }); img.addEventListener('error', () => { say(t('framesNoImage', host)); if (!ready) start(); });
      img.src = o.image;
      if (size) start();
    } else start();
    return me;
  }

  frames.sums = { inside, area, bounds, tangled, tidy, moveSide, normal, facing, gapSides, union, join, cut, simplify, readingOrder };
  UI.frames = frames;
  UI.part('frames', /*@version*/'2.4.3', true);
})(window);
