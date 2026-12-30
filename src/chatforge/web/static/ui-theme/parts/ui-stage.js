/* GENERATED part ui-stage.js: ThemeForge 2.4.4, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 4454e0d119f431fe */
/* ui-stage.js: a character in a circle that waits, listens, thinks and talks: from a picture and a
   sound alone, or from a rig drawn in layers (optional part of ThemeForge; needs ui-components.js).
   Directions: docs/parts/stage.md. The rig format: docs/RIGS.md

     const bot = UIComponents.stage(host, { avatar: rigOrPicture, audio: player });   // this much is enough
     bot.state('thinking');  bot.mood('happy');  bot.play('nod');                       // more when you have it
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-stage.js needs ui-components.js of the same release before it'); return; }
  if (UI.stage) return;
  const doc = global.document;
  const { node, t } = UI;
  const { PI, abs, min, max, sin, cos, round, floor, exp } = Math;
  const clamp = (v, lo = 0, hi = 1) => (v > lo ? (v < hi ? v : hi) : lo);
  const num = (v, or = 0) => (typeof v === 'number' && v - v === 0 ? v : or);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  /* Every number that decides how it moves. Seconds, unless it says otherwise. */
  const FEEL = {
    snap: [.2, .3], dip: .05, over: 1.35, hold: [2, 8], head: [3.1, 7.7], body: [5, 7.9], extra: [7, 17], scene: [18, 42],
    blink: { shut: .07, stay: .04, open: .11, every: [2, 6], twice: .15 }, breath: [3.2, 4.8],
    mouthHold: .083, voiceLost: .24, leaveTalking: 2, afterStop: .12, failed: 4, minMouth: 12, minView: 1 / .45
  };

  /* ---- The package: checked whole before anything of it is used ---- */

  const FORMAT = 'forge-rig', VERSION = 1;
  const MAX = { text: 12e6, parts: 160, shapes: 1500, path: 20000, images: 60, clips: 200, keys: 4000, rows: 512, dots: 64e6 };
  /* What turns an older package into the next version: MIGRATE[1] = (rig) => rig as version 2. */
  const MIGRATE = {};
  const SHAPES = ['closed', 'smile', 'frown', 'small', 'open', 'wide', 'round', 'teeth'];
  const MOVES = ['x', 'y', 'rotate', 'scaleX', 'scaleY', 'skewX', 'opacity'];
  const LIMIT = { x: .3, y: .3, rotate: 60, scaleX: .6, scaleY: .95, skewX: 20, opacity: 1 };

  /* check(rig): a clean copy and what was wrong with it. Throws when nothing can be shown.
     What it does not know stays in the copy, so an older kit does not eat a newer tool's work. */
  /* What went wrong, with a short word for the app beside the text for its log. */
  const flaw = (word, text) => Object.assign(new Error(text), { word });
  const wordOf = (e, where) => (e && e.word) || (where === 'drawing' ? 'drawing' : e instanceof TypeError ? 'load' : 'format');

  /* check(rig, { dataOnly }): dataOnly takes only pictures that are in the package itself, for one that came from a person. */
  function check(raw, more = {}) {
    const base = typeof more === 'string' ? more : '', dataOnly = plain(more) && !!more.dataOnly;
    if (!plain(raw) || raw.format !== FORMAT) throw new Error('not a character package');
    const text = JSON.stringify(raw);
    if (text.length > MAX.text) throw flaw('large', 'the package is too large');
    let rig = JSON.parse(text), notes = [];
    const from = num(rig.version, 1);
    if (!(from >= 1) || from % 1) throw flaw('version', 'the package has no version');
    if (from > VERSION) throw flaw('version', 'the package needs a newer ThemeForge (version ' + from + ')');
    for (let v = from; v < VERSION; v++) if (MIGRATE[v]) rig = MIGRATE[v](rig);
    rig.version = VERSION;
    const size = Array.isArray(rig.size) ? rig.size.map((n) => num(n)) : [];
    if (!(size[0] > 0 && size[1] > 0 && size[0] <= 8192 && size[1] <= 8192)) throw new Error('the package has no size');
    rig.size = size; const big = max(size[0], size[1]);
    if (!Array.isArray(rig.parts) || !rig.parts.length) throw new Error('the package has no parts');
    if (rig.parts.length > MAX.parts) throw flaw('large', 'the package has too many parts');
    rig.name = String(rig.name || '').slice(0, 80);
    for (const k of ['images', 'palette', 'mouth', 'clips', 'features', 'personality']) if (!plain(rig[k])) rig[k] = {};
    const pictures = Object.keys(rig.images);
    if (pictures.length > MAX.images) throw flaw('large', 'the package has too many pictures');
    if (dataOnly && pictures.map((k) => rig.images[k]).concat(rig.still || []).some((x) => typeof x !== 'string' || !/^data:/i.test(x))) throw flaw('address', 'a picture in the package is not inside it');
    pictures.forEach((k) => { rig.images[k] = pictureUrl(rig.images[k], base); });

    let shapes = 0;
    const art = (a, where) => {
      if (!a) return null;
      if (Array.isArray(a.draw)) {
        a.draw = a.draw.filter((s) => plain(s) && typeof s.path === 'string' && s.path.length <= MAX.path && /^[\sMmLlHhVvCcSsQqTtAaZz0-9eE.,+-]*$/.test(s.path));
        shapes += a.draw.length; if (shapes > MAX.shapes) throw flaw('large', 'the package has too many shapes');
        return a;
      }
      if (Array.isArray(a.rows)) { a.rows = a.rows.slice(0, MAX.rows).map((r) => String(r).slice(0, MAX.rows)); a.at = pair(a.at, [0, 0]); return a; }
      if (typeof a.image === 'string' && own(rig.images, a.image)) { a.at = Array.isArray(a.at) && a.at.length === 4 ? a.at.map((n) => num(n)) : [0, 0, size[0], size[1]]; if (a.crop) a.crop = Array.isArray(a.crop) && a.crop.length === 4 ? a.crop.map((n) => num(n)) : null; return a; }
      notes.push(where + ': a drawing it cannot show'); return null;
    };
    const ids = new Set();
    rig.parts = rig.parts.filter((p, i) => {
      if (!plain(p) || typeof p.id !== 'string' || ids.has(p.id)) { notes.push('part ' + i + ' left out'); return false; }
      ids.add(p.id);
      p.tags = Array.isArray(p.tags) ? p.tags.filter((x) => typeof x === 'string') : [];
      p.pivot = pair(p.pivot, [size[0] / 2, size[1] / 2]); p.z = num(p.z, i); p.opacity = clamp(num(p.opacity, 1));
      const arts = plain(p.arts) ? p.arts : {};
      if (p.art) arts.rest = p.art;
      delete p.art; p.arts = {};
      Object.keys(arts).forEach((k) => { const a = art(arts[k], p.id + '.' + k); if (a) p.arts[k] = a; });
      if (plain(p.moves)) {
        Object.keys(p.moves).forEach((c) => {
          const m = p.moves[c], out = {};
          if (plain(m)) MOVES.forEach((k) => { if (own(m, k)) { const lim = k === 'x' || k === 'y' ? LIMIT[k] * big : LIMIT[k]; out[k] = clamp(num(m[k]), -lim, lim); } });
          p.moves[c] = out;
        });
      } else p.moves = {};
      if (plain(p.lag)) p.lag = Object.assign({}, p.lag, { hz: clamp(num(p.lag.hz, 2.4), .3, 8), damp: clamp(num(p.lag.damp, .35), .05, 1), turn: num(p.lag.turn, 1), shift: num(p.lag.shift, .6), most: clamp(num(p.lag.most, 8), 0, 40) });
      else delete p.lag;
      return true;
    });
    // A parent that is not there, or a ring of parents, hangs on nothing instead.
    const by = new Map(rig.parts.map((p) => [p.id, p]));
    rig.parts.forEach((p) => {
      if (p.parent !== undefined && !by.has(p.parent)) { notes.push(p.id + ': its parent is missing'); delete p.parent; }
      if (p.mask !== undefined && !by.has(p.mask)) delete p.mask;
      for (let q = p, n = 0; q && q.parent !== undefined; q = by.get(q.parent)) if (++n > rig.parts.length) { notes.push(p.id + ': its parents go round'); delete p.parent; break; }
    });
    if (!rig.parts.some((p) => Object.keys(p.arts).length)) throw new Error('nothing in the package can be drawn');
    const f = plain(rig.focus) ? rig.focus : {};
    rig.focus = { x: num(f.x, size[0] / 2), y: num(f.y, size[1] / 2), w: clamp(num(f.w, min(size[0], size[1])), big / 64, big * 2), face: num(f.face, 0) };
    if (rig.focus.face > 0 && rig.focus.w > rig.focus.face * FEEL.minView) { rig.focus.w = rig.focus.face * FEEL.minView; notes.push('moved closer: the face was too small to see it talk'); }
    rig.style = rig.style === 'stepped' ? 'stepped' : 'smooth'; rig.rate = clamp(num(rig.rate, 12), 6, 24); rig.pixel = rig.pixel === true;
    const clips = {};
    Object.keys(rig.clips).slice(0, MAX.clips).forEach((k) => { const c = cleanClip(rig.clips[k]); if (c) clips[k] = c; else notes.push('clip ' + k + ' left out'); });
    rig.clips = clips;
    rig.extras = (Array.isArray(rig.extras) ? rig.extras : []).filter((x) => plain(x) && typeof x.channel === 'string').slice(0, 40);
    if (rig.moods !== undefined) rig.moods = Array.isArray(rig.moods) ? rig.moods.filter((m) => typeof m === 'string') : undefined;
    return { rig, notes };
  }
  const pair = (v, or) => (Array.isArray(v) && v.length >= 2 ? [num(v[0], or[0]), num(v[1], or[1])] : or);

  /* Pictures are raster data in the package, or files beside it. Nothing is asked of another site. */
  function pictureUrl(src, base) {
    if (typeof src !== 'string') throw flaw('address', 'a picture in the package has no address');
    if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(src)) return src;
    let url, home; try { home = new URL(base || doc.baseURI, doc.baseURI); url = new URL(src, home); } catch (e) { throw flaw('address', 'a picture in the package has a bad address'); }
    if (/^(data|javascript|blob):/i.test(src) || url.origin !== home.origin || !/^(https?|file):$/.test(url.protocol)) throw flaw('address', 'a picture in the package is on another site');
    return url.href;
  }

  /* A clip is data: { length, tracks: { channel: [[ms, value, ease]] }, swap, hide, order, mask: { tag: [[ms, value]] }, marks: [[ms, name]] }. */
  function cleanClip(c) {
    if (!plain(c) || !(num(c.length) > 0)) return null;
    const keys = (list, value) => (Array.isArray(list) ? list.filter((k) => Array.isArray(k) && num(k[0], NaN) >= 0 && value(k[1])).slice(0, MAX.keys).sort((a, b) => a[0] - b[0]) : []);
    const map = (o, value) => { const out = {}; if (plain(o)) Object.keys(o).forEach((k) => { const l = keys(o[k], value); if (l.length) out[k] = l; }); return out; };
    const name = (v) => v === null || typeof v === 'string';
    return Object.assign({}, c, {
      length: min(num(c.length), 60000), layer: String(c.layer || 'gesture'), priority: num(c.priority), tracks: map(c.tracks, (v) => num(v, NaN) === v),
      swap: map(c.swap, name), hide: map(c.hide, (v) => typeof v === 'boolean'), order: map(c.order, (v) => v === null || num(v, NaN) === v), mask: map(c.mask, name), marks: keys(c.marks, (v) => typeof v === 'string')
    });
  }

  /* A clip at a moment, added to what is there already: its values, and which drawings, order and masks it asks for. */
  function at(c, ms, m, weight = 1, side = 1, words = true) {
    Object.keys(c.tracks).forEach((x) => { const v = num(keyed(c.tracks[x], ms)) * weight * (/\.(turn|tilt|lean|x)$/.test(x) ? side : 1); m.ch[x] = (m.ch[x] || 0) + v; });
    if (words) [[c.swap, m.art], [c.hide, m.hide], [c.order, m.order], [c.mask, m.mask]].forEach(([from, to]) => Object.keys(from).forEach((x) => { const v = latest(from[x], ms); if (v !== undefined && v !== null) to[x] = v; }));
  }

  /* ---- What it knows how to do, as data. A rig can bring more of each. ---- */

  /* Head and body take their poses apart from each other: 8 by 8 makes 64 ways to stand there. */
  const H = (turn, tilt, nod) => ({ 'head.turn': turn, 'head.tilt': tilt, 'head.nod': nod });
  const B = (lean, rise, turn) => ({ 'body.lean': lean, 'body.rise': rise, 'body.turn': turn });
  const HEADS = { center: H(0, 0, 0), left: H(-.6, .12, 0), right: H(.6, -.12, 0), tiltLeft: H(-.15, -.7, .05), tiltRight: H(.15, .7, .05), down: H(.1, .15, .6), up: H(-.2, .2, -.5), near: H(.2, -.25, .25) };
  const BODIES = { rest: B(0, 0, 0), leanLeft: B(-.55, 0, -.2), leanRight: B(.55, 0, .2), tall: B(0, .6, 0), forward: B(.15, -.15, .1), slump: B(-.15, -.8, 0), turnLeft: B(.1, .1, -.7), turnRight: B(-.1, .1, .7) };

  /* For each state: the poses it takes, how large, how long it holds them, where it looks, the lids and brows. */
  const S = (heads, bodies, more) => Object.assign({ heads: heads.split(' '), bodies: bodies.split(' '), size: 1, hold: 1, gaze: 'around', lids: 0, lift: 0, tilt: 0 }, more);
  const ACTS = {
    neutral: S('center center left right tiltLeft tiltRight near', 'rest leanLeft leanRight turnLeft turnRight', {}),
    attentive: S('center tiltRight tiltLeft near', 'tall forward rest', { size: .6, gaze: 'you', lift: .15 }),
    curious: S('tiltLeft tiltRight up left right', 'tall forward leanLeft leanRight', { gaze: 'around', lift: .45, hold: .75 }),
    eager: S('center tiltLeft tiltRight up near', 'tall forward tall leanLeft leanRight', { gaze: 'you', lift: .5, hold: .55, mouth: 'smile' }),
    bored: S('down left right tiltRight tiltLeft', 'slump leanLeft slump leanRight', { gaze: 'away', lids: .28, lift: -.15, hold: 1.05 }),
    drowsy: S('down tiltLeft down tiltRight', 'slump rest', { gaze: 'down', lids: .55, lift: -.1, size: .8, hold: 1.1 }),
    asleep: S('down', 'slump', { gaze: 'down', lids: 1, hold: 3, breath: 1.5 }),
    waking: S('up center', 'tall', { gaze: 'you', lids: .12, lift: .6 }),
    listening: S('tiltLeft tiltRight near center', 'forward tall leanLeft leanRight', { gaze: 'you', lift: .3, size: .75, hold: .9 }),
    thinking: S('up tiltRight left tiltLeft right', 'rest leanRight turnLeft turnRight', { gaze: 'up', lids: .1, lift: .25, tilt: -.15, hold: .7 }),
    talking: S('center left right tiltLeft tiltRight near', 'rest tall leanLeft leanRight forward', { gaze: 'you', size: .7, lift: .1, hold: .6 }),
    working: S('down near down tiltRight', 'forward leanLeft leanRight', { gaze: 'work', lids: .12, lift: -.1, size: .8, hold: .8 }),
    error: S('tiltLeft tiltRight', 'slump rest', { gaze: 'you', lift: .35, tilt: -.7, lids: .1, mouth: 'frown', size: .7 })
  };
  const IDLE = ['neutral', 'attentive', 'curious', 'eager', 'bored', 'drowsy', 'asleep', 'waking'];
  /* Words other apps use for the same thing. A word it does not know is waiting. */
  const ALIAS = { speaking: 'talking', hearing: 'listening', transcribing: 'thinking', connecting: 'working', loading: 'working', tool: 'working', drafting: 'thinking', failed: 'error', offline: 'error', paused: 'idle', waiting: 'idle', stopped: 'idle', locked: 'idle' };
  const STATES = ['idle', 'listening', 'thinking', 'talking', 'working', 'error'];
  /* What a character does while a waiting line (the part waits) says each of its states; a state not here is working. */
  const FOLLOWS = { queued: 'idle', thinking: 'thinking', model: 'thinking', connecting: 'thinking', working: 'working', tool: 'working', searching: 'working', reading: 'working', loading: 'working', picture: 'working', saving: 'working', drafting: 'talking', speaking: 'talking', listening: 'listening', failed: 'error' };
  const WORDS = { listening: 'waitListening', thinking: 'waitThinking', talking: 'waitSpeaking', working: 'waitWorking' };
  const MOODS = {
    neutral: {}, happy: { lift: .35, mouth: 'smile', size: 1.15 }, relaxed: { lift: .05, lids: .18, mouth: 'smile', size: .8 }, sad: { lift: .25, tilt: -.9, lids: .2, nod: .3, mouth: 'frown', size: .7 },
    angry: { lift: -.5, tilt: 1, lids: .16, nod: .15, mouth: 'frown' }, surprised: { lift: 1, nod: -.2, mouth: 'small' }
  };
  const MOOD_ALIAS = { joy: 'happy', fun: 'happy', excited: 'happy', sorrow: 'sad', sleepy: 'relaxed', surprise: 'surprised', mad: 'angry' };

  /* The clips every rig has. They only name channels, so a rig without that part leaves it out. */
  const CLIPS = {
    nod: { length: 620, tracks: { 'head.nod': [[0, 0], [90, -.12], [230, .65], [400, -.08], [620, 0]] } },
    shake: { length: 900, tracks: { 'head.turn': [[0, 0], [180, -.55], [420, .55], [650, -.3], [900, 0]] } },
    hop: { length: 520, tracks: { 'body.rise': [[0, 0], [90, -.5], [230, 1], [380, -.25], [520, 0]], 'brows.lift': [[0, 0], [160, .7], [520, 0]] } },
    yawn: { length: 2600, tracks: { 'head.nod': [[0, 0], [700, -.7], [1700, -.75], [2300, .15], [2600, 0]], lids: [[0, 0], [600, .8], [1800, 1], [2400, .2], [2600, 0]], 'body.rise': [[0, 0], [800, .6], [2600, 0]] }, swap: { mouth: [[500, 'small'], [800, 'open'], [1900, 'small'], [2150, null]] } },
    sigh: { length: 1700, tracks: { 'body.rise': [[0, 0], [600, .5], [1100, -.45], [1700, 0]], 'head.nod': [[0, 0], [600, -.15], [1100, .4], [1700, 0]], lids: [[600, 0], [1000, .45], [1700, 0]] }, swap: { mouth: [[950, 'small'], [1300, null]] } },
    lookAround: { length: 4200, tracks: { 'head.turn': [[0, 0], [260, -.8], [1500, -.8], [1780, .8], [3500, .8], [3780, 0]], 'eyes.x': [[0, 0], [120, -.7], [1500, -.7], [1600, .7], [3500, .7], [3600, 0]] } },
    wakeUp: { length: 900, tracks: { 'head.nod': [[0, 0], [110, .2], [300, -.45], [620, .1], [900, 0]], 'body.rise': [[0, 0], [110, -.2], [320, .6], [900, 0]] } },
    dozeOff: { length: 2400, tracks: { 'head.nod': [[0, 0], [1500, .5], [1620, -.2], [1900, 0]], lids: [[0, 0], [1400, .5], [1560, -.6], [2400, 0]] } },
    stretch: { length: 1900, tracks: { 'body.rise': [[0, 0], [250, -.2], [700, 1], [1300, 1], [1900, 0]], 'head.tilt': [[250, 0], [700, .4], [1300, .4], [1900, 0]], lids: [[300, 0], [650, .7], [1300, .7], [1600, 0]] } },
    notice: { length: 420, tracks: { 'head.nod': [[0, 0], [70, .12], [200, -.3], [420, 0]], 'brows.lift': [[0, 0], [140, .6], [420, 0]] } }
  };
  Object.keys(CLIPS).forEach((k) => { CLIPS[k] = cleanClip(CLIPS[k]); });
  const SCENES = { neutral: ['lookAround', 'stretch'], curious: ['lookAround'], eager: ['hop', 'nod'], bored: ['sigh', 'yawn', 'lookAround'], drowsy: ['dozeOff', 'yawn'], attentive: ['nod'] };

  /* ---- The mouth ---- */

  /* The fifteen mouth shapes speech engines name, VRM's five vowels and Azure's numbers. */
  const VISEMES = {
    sil: 'closed', PP: 'closed', FF: 'teeth', TH: 'small', DD: 'small', kk: 'small', CH: 'round', SS: 'teeth', nn: 'small', RR: 'round', aa: 'open', E: 'wide', I: 'wide', O: 'round', U: 'round',
    ih: 'wide', ou: 'round', ee: 'wide', oh: 'round'
  };
  const AZURE = ['sil', 'aa', 'aa', 'O', 'E', 'RR', 'I', 'U', 'O', 'aa', 'O', 'aa', 'kk', 'RR', 'nn', 'SS', 'CH', 'TH', 'FF', 'DD', 'kk', 'PP'];
  const LETTERS = { a: 'aa', e: 'E', i: 'I', o: 'O', u: 'U', y: 'I', w: 'U', q: 'U', m: 'PP', b: 'PP', p: 'PP', f: 'FF', v: 'FF', s: 'SS', z: 'SS', c: 'SS', x: 'SS', r: 'RR' };
  const shapeOf = (v) => { const k = typeof v === 'number' ? AZURE[v] : v; return own(VISEMES, k) ? VISEMES[k] : SHAPES.indexOf(k) >= 0 ? k : 'closed'; };
  /* What a rig without that mouth shows instead. */
  const INSTEAD = { closed: ['smile', 'frown'], smile: ['closed'], frown: ['closed'], small: ['open', 'wide'], open: ['wide', 'small'], wide: ['open', 'small'], round: ['small', 'open'], teeth: ['small', 'closed'] };

  /* plan({ visemes: [[ms, name]], words: [{ text, start, end }] }): the mouths of one utterance, in ms. */
  function plan(given) {
    const out = [];
    if (Array.isArray(given.visemes) && given.visemes.length) given.visemes.forEach((v) => { const at = Array.isArray(v) ? v : [v.at !== undefined ? v.at : v.start, v.viseme !== undefined ? v.viseme : v.id]; if (num(at[0], -1) >= 0) out.push([at[0], shapeOf(at[1])]); });
    else (Array.isArray(given.words) ? given.words : []).forEach((w) => {
      const a = num(w.start), b = max(num(w.end, a), a), letters = String(w.text || '').toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
      const seq = []; [...letters].forEach((c, i) => { const s = own(LETTERS, c) ? shapeOf(LETTERS[c]) : c < '\u0250' && !(c >= '0' && c <= '9') ? 'small' : i % 2 ? 'small' : 'open'; if (seq[seq.length - 1] !== s) seq.push(s); });
      seq.forEach((s, i) => out.push([a + ((b - a) * i) / seq.length, s])); out.push([b, 'closed']);
    });
    return out.sort((x, y) => x[0] - y[0]);
  }

  /* Text as it arrives, cut anywhere, to words with times for plan(). A word counts once something ends it; the scripts written
     without spaces give a beat for each character. Stops make pauses. */
  const UNSPACED = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Laoo}\p{scx=Khmr}\p{scx=Mymr}]/u;
  const CUTS = /[、。，．！？；：｡､។။၊]/, LONG = /[.!?…。．！？｡؟۔।॥។။]/, SHORT = /[,;:，、；：､،؛၊]/;
  /* pacer({ pace, behind }): add(chunk, now, fresh) and end(now, fresh) give the new words. Times are ms on the caller's clock;
     fresh says that what was planned before is no longer being spoken. */
  function pacer(o = {}) {
    const unit = 1000 / (num(o.pace) > 0 ? o.pace : 2.5), behind = o.behind >= 0 ? o.behind : 3000;
    let word = '', half = '', said = 0, free = 0, out = [];
    const pause = (beats) => { free = max(free, said + beats * unit); };
    // What would start too late is left out, so a fast stream is skimmed and the mouth does not trail far behind.
    const put = (text, now, beats, open) => { const start = max(now, free); if (start - now > behind) return; const long = min(1200, beats * unit); out.push({ text, start, end: start + long * open }); said = free = start + long; };
    const close = (now) => {
      if (!word) return; const w = word, n = (w.match(/[\p{L}\p{N}]/gu) || []).length, after = w.match(/[^\p{L}\p{N}\p{M}]*$/u)[0]; word = '';
      if (n) put(w, now, clamp(n / 5, .6, 3), .85);
      if (LONG.test(after)) pause(1.25); else if (SHORT.test(after)) pause(.6);
    };
    const taken = () => { const got = out; out = []; return got; };
    return {
      add(chunk, now = 0, fresh = false) {
        if (fresh) said = free = min(free, now);
        let text = half + chunk; half = /[\ud800-\udbff]$/.test(text) ? text.slice(-1) : ''; if (half) text = text.slice(0, -1);
        for (const c of text) {
          if (/\s/.test(c)) { close(now); if (c === '\n') pause(1.25); }
          else if (CUTS.test(c)) { close(now); word = c; close(now); }
          else if (UNSPACED.test(c) && /[\p{L}\p{N}]/u.test(c)) { close(now); put(c, now, .5, .55); }
          else { word += c; if (word.length > 200) word = word.slice(0, 40) + word.slice(-8); }      // no word lasts longer for being longer
        }
        return taken();
      },
      end(now = 0, fresh = false) { if (fresh) said = free = min(free, now); half = ''; close(now); return taken(); }
    };
  }

  /* ---- The mind: what it does, as numbers. No page and no drawing in here, so tests run it alone. ---- */

  /* 0 to 1 with a small dip first, a small overshoot, and one settle. */
  function snap(k) {
    if (k <= 0) return 0; if (k >= 1) return 1;
    if (k < .18) return -FEEL.dip * sin((PI * k) / .18);
    const u = (k - .18) / .82 - 1, c = FEEL.over;
    return 1 + (c + 1) * u * u * u + c * u * u;
  }
  const soft = (k) => k * k * (3 - 2 * k);
  function keyed(keys, ms) {
    if (ms <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (ms < keys[i][0]) { const a = keys[i - 1], b = keys[i], k = (ms - a[0]) / (b[0] - a[0]); return b[2] === 'hold' ? a[1] : a[1] + (b[1] - a[1]) * (b[2] === 'linear' ? k : b[2] === 'snap' ? snap(k) : soft(k)); }
    return keys[keys.length - 1][1];
  }
  const latest = (keys, ms) => { let v; for (const k of keys) { if (k[0] > ms) break; v = k[1]; } return v; };

  function mind(o = {}) {
    let r = (num(o.seed, 1) * 2654435761) >>> 0 || 1;
    const rnd = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
    const between = (a) => a[0] + (a[1] - a[0]) * rnd();
    const pick = (list, not) => { const l = list.length > 1 ? list.filter((x) => x !== not) : list; return l[floor(rnd() * l.length)] || list[0]; };
    const has = o.has || (() => true), tell = o.tell || (() => {}), clips = Object.assign({}, CLIPS, o.clips), extras = o.extras || [];
    const who = Object.assign({ energy: .5, curiosity: .5, sleepiness: .5, sleep: true }, o.personality);
    const still = () => !!o.still;
    const lips = () => (o.lips ? o.lips() : true);

    const ch = {}, art = {}, hide = {}, order = {}, mask = {};
    let now = 0, state = 'idle', idle = 'attentive', mood = 'neutral', much = 1, active = 0, idleAt = 0, idleNext = 14;
    let mouth = 'closed', mouthAt = -9;
    const lane = (every, table) => ({ every, table, name: '', from: {}, to: {}, val: {}, at: -9, dur: .25, due: 0, busy: false });
    const head = lane(FEEL.head, HEADS), body = lane(FEEL.body, BODIES);
    const eyes = { x: 0, y: 0, tx: 0, ty: 0, due: 0 }; let look = null;
    let blinkAt = 1.4, blinkT = -1, again = false, breathT = 0, breathDur = 4;
    let lids = 0, lift = 0, tilt = 0, dip = 0, dipV = 0;
    let level = 0, levelAt = -9, peak = .2, env = 0, slow = 0, quiet = 9, open = false, vowel = 'open', beatAt = -9, voice = 0;
    let mic = 0, micSoft = 0, heard = 0, nodAt = -9;
    let live = null, liveAt = -9, script = null, scriptClock = null;
    const playing = new Map(); let sceneAt = between(FEEL.scene);
    const flicks = extras.map((x) => ({ x, due: between(Array.isArray(x.every) ? x.every.map((n) => num(n, 9)) : FEEL.extra), t: -1, way: 1 }));

    const act = () => ACTS[state === 'idle' ? idle : state];
    const feel = () => MOODS[mood] || MOODS.neutral;

    /* A lane holds a named pose, then snaps to the next one. */
    function send(l, name, wait = 0) {
      const a = act(), size = a.size * (feel().size || 1) * (still() ? 1 : .8 + rnd() * .4), to = l.table[name] || {};
      l.name = name; l.from = Object.assign({}, l.val); l.to = {};
      Object.keys(to).forEach((k) => { l.to[k] = to[k] * size; });
      l.at = now + wait; l.dur = between(FEEL.snap); l.busy = true;
      l.due = l.at + l.dur + clamp(between(l.every) * a.hold, FEEL.hold[0], FEEL.hold[1]);
      if (l === head) { const g = l.to['head.turn'] || 0; if (a.gaze !== 'you' && !look) { eyes.tx = clamp(g * 1.3, -1, 1); eyes.due = now + .5 + rnd(); } if (abs(g) > .4 && rnd() < .5) blinkAt = min(blinkAt, now + wait); }
    }
    function run(l) {
      const k = clamp((now - l.at) / l.dur);
      Object.keys(l.to).concat(Object.keys(l.from)).forEach((c) => { const a = l.from[c] || 0, b = l.to[c] || 0; l.val[c] = a + (b - a) * snap(k); });
      if (k >= 1) l.busy = false;
    }
    function repose(fast) { const a = act(); send(head, pick(a.heads, head.name), fast ? 0 : .07); send(body, pick(a.bodies, body.name), fast ? .05 : .18); eyes.due = 0; }

    function setIdle(next) {
      if (next === idle) return; idle = next; idleAt = now; idleNext = between([20, 45]);
      if (state !== 'idle') return;
      tell('state', { state, idle }); if (!still()) repose();
      if (next === 'waking') play('wakeUp');
    }
    function poke() { active = now; if (state === 'idle') { if (idle === 'asleep' || idle === 'drowsy') setIdle('waking'); else if (idle !== 'waking' && idle !== 'eager') setIdle('attentive'); } }
    function minded() {
      if (state !== 'idle' || still()) return;
      const gone = now - active, f = 1.6 - clamp(who.sleepiness), here = now - idleAt;
      if (idle === 'waking') { if (here > .9) { active = now; setIdle('attentive'); } return; }
      if (who.sleep !== false && gone > 300 * f) { setIdle('asleep'); return; }
      if (who.sleep !== false && gone > 190 * f) { setIdle('drowsy'); return; }
      if (here < idleNext || idle === 'asleep') return;
      if (gone > 80 * f) { setIdle(idle === 'bored' ? (rnd() < who.curiosity ? 'curious' : 'neutral') : 'bored'); idleAt = now; return; }
      setIdle(idle !== 'neutral' ? 'neutral' : rnd() < who.curiosity ? 'curious' : rnd() < who.energy ? 'eager' : 'attentive'); idleAt = now;
    }

    function setState(next) {
      const s = STATES.indexOf(next) >= 0 ? next : own(ALIAS, next) ? ALIAS[next] : 'idle';
      if (s === state) return s;
      const was = state, slept = was === 'idle' && (idle === 'asleep' || idle === 'drowsy'); state = s; active = now; idle = 'attentive'; idleAt = now;
      if (was === 'talking') hush();
      playing.forEach((p, k) => { if (p.clip.interrupt !== false) p.end = p.end || now; });
      quiet = 9; heard = 0;
      tell('state', { state, idle: s === 'idle' ? idle : null });
      if (still()) { rest(); return s; }
      repose(true); if (slept && s !== 'talking') play('wakeUp'); else if (s === 'listening') play('notice');
      sceneAt = now + between(FEEL.scene);
      return s;
    }
    /* The still picture of a state, for people who asked for less motion. */
    function rest() { const a = act(); [[head, a.heads[0]], [body, a.bodies[0]]].forEach(([l, n]) => { send(l, n); l.at = now - 1; run(l); }); }

    function hush() { level = 0; env = 0; live = null; script = null; open = false; }

    function play(what, more = {}) {
      const clip = typeof what === 'string' ? (own(clips, what) ? clips[what] : null) : cleanClip(what);
      if (!clip || still()) return false;
      const cur = playing.get(clip.layer);
      if (cur && !cur.end && cur.clip.priority > clip.priority) return false;
      playing.set(clip.layer, { name: typeof what === 'string' ? what : '', clip, t: 0, end: 0, w: 1, side: more.mirror ? -1 : 1, mark: 0 });
      return true;
    }

    /* A quick dip of the head on a stressed word. Without lips it is all there is, so it is larger. */
    function beat(size) { if (still() || now - beatAt < .34) return; beatAt = now; dipV += size * (lips() ? 9 : 17); if (rnd() < .35) lift += .4; }

    function step(dt) { let left = clamp(num(dt), 0, .5); while (left > 1e-6) { const d = min(left, 1 / 60); left -= d; tick(d); } return out; }

    function tick(dt) {
      now += dt;
      const a = act(), m = feel(), w = still() ? 0 : 1;
      minded();

      // The voice: loudness against the loudest of late, so a quiet voice still moves the mouth.
      const said = state === 'talking', fresh = said && now - levelAt < FEEL.voiceLost ? level : 0;
      peak = max(.08, fresh, peak - peak * .1 * dt);
      const loud = clamp((fresh / peak - .12) / .75);
      env += (loud - env) * (1 - exp(-dt / (loud > env ? .02 : .05))); slow += (loud - slow) * (1 - exp(-dt / .3)); voice = env;
      let shape = null;
      if (script) {
        let at = (now - script.at) * 1000 + script.from; if (scriptClock) { try { at = num(scriptClock(), -1); } catch (e) { at = -1; } }
        if (at !== script.seen) { script.seen = at; script.stuck = 0; } else script.stuck += dt;                       // the player waits, so the mouth does
        shape = at < 0 || script.stuck > .3 ? 'closed' : latest(script.keys, at + 15) || 'closed';
        const end = script.keys[script.keys.length - 1][0]; if (at > end + 200) script = null;
        else if (script.read) { const k = script.keys; let n = 0; while (n + 1 < k.length && k[n + 1][0] <= at) n++; if (n > 16) k.splice(0, n); }      // a long reply keeps only what is to come
        if (shape !== 'closed') { if (quiet > .1 || (shape === 'open' && rnd() < .06)) beat(.35 + rnd() * .3); quiet = 0; voice = max(voice, .6); }
      } else if (live && now - liveAt < FEEL.voiceLost) { shape = live; if (loud - slow > .25) beat(.4 + rnd() * .3); }
      else if (loud > (open ? .1 : .18)) {
        if (!open || loud - slow > .22) { if (loud - slow > .22) beat(.3 + loud * .4); if (now - mouthAt > FEEL.mouthHold) vowel = pick(['open', 'open', 'wide', 'round', 'small'], vowel); }
        open = true; shape = loud < .4 ? 'small' : vowel;
      } else open = false;
      const speaks = !!shape && shape !== 'closed';
      if (said) { if (speaks) { if (quiet > .3) quiet = 0; quiet = 0; } else { const q = quiet; quiet += dt; if (w && q <= .32 && quiet > .32 && !head.busy) send(head, pick(a.heads, head.name)); } }
      // Closed lips carry the mood. A mouth stays at least two drawings long, so it never flickers.
      const shut = m.mouth || a.mouth || 'closed', want = !w ? shut : speaks ? shape : said && quiet < .5 ? 'closed' : shut;
      if (want !== mouth && now - mouthAt >= FEEL.mouthHold) { mouth = want; mouthAt = now; }

      // Listening: it nods in the pauses, as people do.
      mic *= exp(-dt / .25); micSoft += (mic - micSoft) * (1 - exp(-dt / .1));
      if (state === 'listening' && w) { if (micSoft > .08) heard += dt; else if (heard > 1.1 && micSoft < .04) { heard = 0; if (now - nodAt > 2.5 && rnd() < .75) { nodAt = now; play('nod'); } } }

      if (w) {
        if (now >= head.due && !body.busy) send(head, pick(a.heads, head.name), .09);
        else if (now >= body.due && !head.busy) send(body, pick(a.bodies, body.name));
        if (now >= sceneAt) { sceneAt = now + between(FEEL.scene); const mine = Object.keys(clips).filter((k) => { const g = clips[k].trigger; return g && [].concat(g.state || []).indexOf(state === 'idle' ? idle : state) >= 0; }); const l = (state === 'idle' ? SCENES[idle] || [] : []).concat(mine); if (l.length) play(pick(l), { mirror: rnd() < .5 }); }
      }
      run(head); run(body);

      // The eyes jump, and lead the head.
      if (look) { eyes.tx = look[0]; eyes.ty = look[1]; }
      else if (!w) [eyes.tx, eyes.ty] = a.gaze === 'up' ? [.5, -.6] : a.gaze === 'work' || a.gaze === 'down' ? [0, .5] : [0, 0];
      else if (now >= eyes.due) {
        eyes.due = now + between([1.1, 4.2]); const g = a.gaze, j = (n) => (rnd() * 2 - 1) * n;
        [eyes.tx, eyes.ty] = g === 'you' ? (rnd() < .8 ? [0, 0] : [j(.35), j(.2)]) : g === 'up' ? [(rnd() < .5 ? -1 : 1) * (.45 + rnd() * .4), -.6 - rnd() * .3] : g === 'down' ? [j(.2), .5] : g === 'work' ? [j(.6), .55] : g === 'away' ? [(rnd() < .5 ? -1 : 1) * (.5 + rnd() * .4), .15 + j(.2)] : rnd() < .45 ? [0, 0] : [j(.8), j(.35)];
      }
      const jump = w ? 1 - exp(-dt / .022) : 1; eyes.x += (eyes.tx - eyes.x) * jump; eyes.y += (eyes.ty - eyes.y) * jump;

      // Blinks.
      let blink = 0; const bl = FEEL.blink;
      if (w && a.lids < .9) {
        if (blinkT < 0 && now >= blinkAt) blinkT = 0;
        if (blinkT >= 0) {
          blinkT += dt; const b = blinkT;
          blink = b < bl.shut ? b / bl.shut : b < bl.shut + bl.stay ? 1 : 1 - (b - bl.shut - bl.stay) / bl.open;
          if (b >= bl.shut + bl.stay + bl.open) { blink = 0; blinkT = -1; again = !again && rnd() < bl.twice; blinkAt = now + (again ? .09 : between(bl.every)); }
        }
      }
      const ease = w ? 1 - exp(-dt / (state === 'idle' ? .12 : .05)) : 1;
      lids += (clamp(a.lids + num(m.lids) * much) - lids) * ease; lift += (clamp(a.lift + num(m.lift) * much, -1, 1) - lift) * ease; tilt += (clamp(a.tilt + num(m.tilt) * much, -1, 1) - tilt) * ease;
      dipV += (-dip * 190 - dipV * 17) * dt; dip += dipV * dt;

      if (w) { breathT += dt / breathDur; if (breathT >= 1) { breathT -= 1; breathDur = between(FEEL.breath) * (a.breath || 1); } }

      Object.keys(ch).forEach((k) => { ch[k] = 0; }); [art, hide, order, mask].forEach((x) => Object.keys(x).forEach((k) => delete x[k]));
      [head, body].forEach((l) => Object.keys(l.val).forEach((k) => { ch[k] = (ch[k] || 0) + l.val[k]; }));
      ch['head.nod'] = (ch['head.nod'] || 0) + (dip + num(m.nod) * much) * (w || .5);
      ch['eyes.x'] = eyes.x; ch['eyes.y'] = eyes.y; ch.lids = max(lids, blink); ch['brows.lift'] = lift; ch['brows.tilt'] = tilt; ch.voice = voice * w; ch.breath = w ? .5 - .5 * cos(2 * PI * breathT) : 0;
      // Eyes nobody can see, behind dark glasses: the head shows where it looks.
      if (!has('eyes.x')) { ch['head.turn'] = (ch['head.turn'] || 0) + eyes.x * .3; ch['head.nod'] += eyes.y * .25; }

      flicks.forEach((f) => {
        if (!w) return; const kind = f.x.kind || 'flick', long = kind === 'sway' ? 2.6 : kind === 'puff' ? 1 : .34;
        if (kind !== 'flick' && kind !== 'sway' && kind !== 'puff') return;                    // a kind from a newer kit or an add-on
        if (f.t < 0) { if (now < f.due || (state === 'idle' && idle === 'asleep' && rnd() < .7)) return; f.t = 0; f.way = rnd() < .5 ? -1 : 1; }
        f.t += dt; const k = f.t / long;
        if (k >= 1) { f.t = -1; f.due = now + between(Array.isArray(f.x.every) ? f.x.every.map((n) => num(n, 9)) : FEEL.extra); return; }
        const v = kind === 'puff' ? sin(PI * k) : kind === 'flick' ? sin(PI * 2 * k) * (1 - k * .4) : sin(PI * 3 * k) * (1 - k);
        ch[f.x.channel] = (ch[f.x.channel] || 0) + v * num(f.x.size, 1) * (kind === 'puff' ? 1 : f.way);
      });

      playing.forEach((p, k) => {
        p.t += dt * 1000; const c = p.clip;
        if (p.end) { p.w = 1 - (now - p.end) / .12; if (p.w <= 0) { playing.delete(k); return; } }
        if (p.t >= c.length) { playing.delete(k); tell('clip', { name: p.name, on: false }); }
        while (p.mark < c.marks.length && c.marks[p.mark][0] <= p.t) tell('mark', { clip: p.name, name: c.marks[p.mark++][1] });
        if (p.t >= c.length) return;
        at(c, p.t, out, p.w, p.side, !p.end);
      });
      if (speaks) delete art.mouth;                                                             // a yawn never hides a word
      Object.keys(ch).forEach((k) => { ch[k] = clamp(num(ch[k]), k === 'lids' || k === 'breath' || k === 'voice' ? 0 : -1.25, k === 'lids' || k === 'breath' || k === 'voice' ? 1 : 1.25); });
      out.mouth = art.mouth || mouth;
      out.calm = !head.busy && !body.busy && blinkT < 0 && !speaks && !playing.size && abs(dip) < .01 && abs(eyes.tx - eyes.x) < .02 && !flicks.some((f) => f.t >= 0);
    }
    const out = { ch, art, hide, order, mask, mouth, calm: false };
    if (still()) rest(); else { repose(true); [head, body].forEach((l) => { l.at = -1; run(l); l.busy = false; }); }

    return {
      out, step, play, poke, state: setState, stop: hush,
      mood(name, amount = 1) { let k = own(MOOD_ALIAS, name) ? MOOD_ALIAS[name] : name; if (!own(MOODS, k) || (o.moods && k !== 'neutral' && o.moods.indexOf(k) < 0)) k = 'neutral'; const turn = k !== mood; mood = k; much = clamp(num(amount, 1)); if (turn && still()) rest(); else if (turn && state !== 'talking' && !head.busy) send(head, pick(act().heads, head.name)); return k; },
      level(v) { level = clamp(num(+v)); levelAt = now; if (level > .02) active = now; }, hear(v) { mic = max(mic, clamp(num(+v))); active = now; },
      viseme(v) { if (plain(v)) { let best = 'sil', most = .1; Object.keys(v).forEach((k) => { if (num(v[k]) > most) { most = v[k]; best = k; } }); v = best; } live = shapeOf(v); liveAt = now; if (live !== 'closed') active = now; },
      say(given, clock) { const keys = plan(given || {}); if (!keys.length) return false; script = { keys, at: now, from: num(given.from), seen: -1, stuck: 0 }; scriptClock = typeof clock === 'function' ? clock : null; return true; },
      /* More words of a text that is still coming in, their times counted from now: the plan goes on, the word being spoken too. */
      feed(words) {
        const keys = plan({ words }); if (!keys.length) return;
        if (!script || !script.read) { script = { keys: [], at: now, from: 0, seen: -1, stuck: 0, read: true }; scriptClock = null; }
        const from = (now - script.at) * 1000 + script.from; keys.forEach((k) => script.keys.push([k[0] + from, k[1]]));
      },
      get reading() { return !!script && !!script.read; }, get saying() { return !!script; },
      look(x, y) { look = x === null || x === undefined ? null : [clamp(num(x), -1, 1), clamp(num(y), -1, 1)]; if (look) active = now; },
      idle(name) { if (IDLE.indexOf(name) >= 0) { active = now - (name === 'asleep' ? 1e6 : name === 'drowsy' ? 220 * (1.6 - clamp(who.sleepiness)) : name === 'bored' ? 90 * (1.6 - clamp(who.sleepiness)) : 0); setIdle(name); } },
      /* There is more to say: also in a pause, and while a player is still loading. */
      get speaks() { return !!script && state === 'talking' && script.stuck < 30; },
      /* What was going on, for the mind of the next character. */
      get talk() { return { much, live: live && now - liveAt < FEEL.voiceLost ? live : null, script: script && { keys: script.keys, from: (now - script.at) * 1000 + script.from, clock: scriptClock, read: script.read } }; },
      take(t) { much = t.much; if (t.live) { live = t.live; liveAt = now; } if (t.script) { script = { keys: t.script.keys, at: now, from: t.script.from, seen: -1, stuck: 0, read: t.script.read }; scriptClock = t.script.clock; } },
      get now() { return { state, idle: state === 'idle' ? idle : null, mood, mouth: out.mouth, time: now }; }
    };
  }

  /* ---- The puppet: a rig and a moment, drawn ---- */

  const ONE = [1, 0, 0, 1, 0, 0];
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const canvasOf = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };

  function puppet(rig, pictures) {
    const parts = rig.parts, by = new Map(parts.map((p) => [p.id, p])), used = new Set();
    parts.forEach((p) => { Object.keys(p.moves).forEach((c) => used.add(c)); if (plain(p.swap) && p.swap.by) used.add(p.swap.by); });
    const depth = (p) => { let n = 0; for (let q = p; q.parent !== undefined; q = by.get(q.parent)) n++; return n; };
    const order = parts.slice().sort((a, b) => depth(a) - depth(b)), world = new Map(), springs = new Map(), paths = new Map(), sprites = new Map();
    const lips = parts.find((p) => plain(p.swap) && p.swap.by === 'mouth' && Object.keys(p.arts).length > 1);
    const colour = (c) => (typeof c === 'string' ? (own(rig.palette, c) ? rig.palette[c] : c) : 'transparent');
    const path = (s) => { let p = paths.get(s.path); if (!p) { p = new global.Path2D(s.path); paths.set(s.path, p); } return p; };
    const size = rig.size, face = rig.focus; let cells = null;

    /* Which drawing of a part is due: a clip's word, the mouth, or a channel past its marks. */
    function drawing(p, m) {
      const forced = [p.id].concat(p.tags).map((k) => m.art[k]).find((v) => v !== undefined);
      if (forced !== undefined && own(p.arts, forced)) return forced;
      const s = p.swap; let name = 'rest';
      if (plain(s) && s.by === 'mouth') name = own(p.arts, m.mouth) ? m.mouth : (INSTEAD[m.mouth] || []).concat('rest').find((k) => own(p.arts, k));
      else if (plain(s) && Array.isArray(s.at)) { const v = m.ch[s.by] || 0; s.at.forEach((x) => { if (Array.isArray(x) && v >= num(x[0]) && own(p.arts, x[1])) name = x[1]; }); }
      return own(p.arts, name) ? name : Object.keys(p.arts)[0];
    }

    function place(m, dt) {
      order.forEach((p) => {
        let x = 0, y = 0, rot = 0, sx = 1, sy = 1, skew = 0, op = p.opacity;
        Object.keys(p.moves).forEach((c) => { const v = m.ch[c] || 0; if (!v) return; const w = p.moves[c]; x += (w.x || 0) * v; y += (w.y || 0) * v; rot += (w.rotate || 0) * v; sx += (w.scaleX || 0) * v; sy += (w.scaleY || 0) * v; skew += (w.skewX || 0) * v; op += (w.opacity || 0) * v; });
        const up = p.parent !== undefined ? world.get(p.parent).m : ONE;
        if (p.lag) {                                                                           // hair, ears, a tail: they arrive later and settle last
          const px = up[0] * p.pivot[0] + up[2] * p.pivot[1] + up[4], py = up[1] * p.pivot[0] + up[3] * p.pivot[1] + up[5], pr = Math.atan2(up[1], up[0]) * 180 / PI;
          let s = springs.get(p.id); if (!s) { s = { x: px, y: py, r: pr, vx: 0, vy: 0, vr: 0 }; springs.set(p.id, s); }
          const k = p.lag.hz * 2 * PI, d = 2 * p.lag.damp * k;
          for (let left = min(dt, .1); left > 1e-5; left -= 1 / 120) { const h = min(left, 1 / 120); s.vx += (k * k * (px - s.x) - d * s.vx) * h; s.x += s.vx * h; s.vy += (k * k * (py - s.y) - d * s.vy) * h; s.y += s.vy * h; s.vr += (k * k * (pr - s.r) - d * s.vr) * h; s.r += s.vr * h; }
          if (!(s.x - s.x === 0 && s.r - s.r === 0 && s.y - s.y === 0)) springs.delete(p.id);
          else if (rig.pixel) { x += clamp(s.x - px, -1.4, 1.4) * p.lag.shift; y += clamp(s.y - py, -1.4, 1.4) * p.lag.shift; }
          else rot += clamp((s.r - pr) * p.lag.turn + ((s.x - px) * -100 / size[0]) * p.lag.shift, -p.lag.most, p.lag.most);
        }
        let l;
        if (rig.pixel) l = [1, 0, 0, 1, round(x), round(y)];                                    // whole cells, never turned or stretched
        else {
          const a = rot * PI / 180, co = cos(a), si = sin(a), k = Math.tan(skew * PI / 180), [cx, cy] = p.pivot;
          const q = [co * sx, si * sx, (co * k - si) * sy, (si * k + co) * sy];
          l = [q[0], q[1], q[2], q[3], cx + x - q[0] * cx - q[2] * cy, cy + y - q[1] * cx - q[3] * cy];
        }
        world.set(p.id, { m: mul(up, l), op: clamp(op) });
      });
    }

    function paint(ctx, p, name) {
      const a = p.arts[name]; if (!a) return;
      if (a.draw) a.draw.forEach((s) => {
        const q = path(s); if (s.opacity !== undefined) { ctx.save(); ctx.globalAlpha *= clamp(num(s.opacity, 1)); }
        if (s.fill) { ctx.fillStyle = colour(s.fill); ctx.fill(q, s.rule === 'evenodd' ? 'evenodd' : 'nonzero'); }
        if (s.stroke) { ctx.strokeStyle = colour(s.stroke); ctx.lineWidth = num(s.width, 1); ctx.lineCap = s.cap === 'butt' ? 'butt' : 'round'; ctx.lineJoin = 'round'; ctx.stroke(q); }
        if (s.opacity !== undefined) ctx.restore();
      });
      else if (a.rows) ctx.drawImage(sprite(a), a.at[0], a.at[1]);
      else if (a.image) { const i = pictures[a.image]; if (a.crop) ctx.drawImage(i, a.crop[0], a.crop[1], a.crop[2], a.crop[3], a.at[0], a.at[1], a.at[2], a.at[3]); else ctx.drawImage(i, a.at[0], a.at[1], a.at[2], a.at[3]); }
    }
    /* Pixel rows become one small picture, once. */
    function sprite(a) {
      let c = sprites.get(a); if (c) return c;
      c = canvasOf(max(1, ...a.rows.map((q) => q.length)), max(1, a.rows.length)); const g = c.getContext('2d');
      a.rows.forEach((q, y) => { for (let x = 0; x < q.length; x++) if (q[x] !== '.' && q[x] !== ' ' && own(rig.palette, q[x])) { g.fillStyle = rig.palette[q[x]]; g.fillRect(x, y, 1, 1); } });
      sprites.set(a, c); return c;
    }

    let last = '';
    /* draw(ctx, W, moment, dt): true when the picture changed. */
    function draw(ctx, W, m, dt, force) {
      place(m, dt);
      const list = parts.map((p) => { const tag = [p.id].concat(p.tags), hid = tag.some((k) => m.hide[k] || (m.bare && (k === 'background' || k === 'ground'))); return { p, hid, name: drawing(p, m), z: tag.map((k) => m.order[k]).find((v) => v !== undefined), mask: tag.map((k) => m.mask[k]).find((v) => v !== undefined) }; }).filter((x) => !x.hid && world.get(x.p.id).op > .004 && x.name !== undefined);
      list.sort((a, b) => (a.z !== undefined ? a.z : a.p.z) - (b.z !== undefined ? b.z : b.p.z));
      const sign = W + '|' + list.map((x) => { const w = world.get(x.p.id); return x.name + w.op.toFixed(2) + w.m.map((n) => n.toFixed(rig.pixel ? 0 : 3)).join(); }).join('|');
      if (sign === last && !force) return false; last = sign;
      let g = ctx, base;
      if (rig.pixel) {
        const scale = max(1, floor(W / face.w)), n = Math.ceil(W / scale);
        if (!cells || cells.width !== n) cells = canvasOf(n, n);
        g = cells.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); base = [1, 0, 0, 1, -round(face.x - n / 2), -round(face.y - n / 2)];
      } else { const s = W / face.w; base = [s, 0, 0, s, W / 2 - face.x * s, W / 2 - face.y * s]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, W); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; }
      if (rig.backdrop && !m.bare && (g.fillStyle = colour(rig.backdrop))) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, W, W); }
      list.forEach((x) => {
        const w = world.get(x.p.id), over = by.get(x.mask !== undefined ? (by.has(x.mask) ? x.mask : (parts.find((q) => q.tags.indexOf(x.mask) >= 0) || {}).id) : x.p.mask);
        g.save(); g.globalAlpha = w.op;
        try {
          if (over && over !== x.p) { const a = over.arts[drawing(over, m)]; if (a && a.draw && a.draw[0]) { g.setTransform(...mul(base, world.get(over.id).m)); g.clip(path(a.draw[0])); } }
          g.setTransform(...mul(base, w.m)); paint(g, x.p, x.name);
        } finally { g.restore(); }
      });
      if (rig.pixel) { const scale = max(1, floor(W / face.w)); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, W); ctx.imageSmoothingEnabled = false; ctx.drawImage(cells, 0, 0, cells.width * scale, cells.width * scale); }
      return true;
    }
    return { draw, lips: !!lips, mouthWidth: lips ? num(lips.width, 0) : 0, has: (c) => used.has(c), channels: () => [...used], reset(all) { last = ''; springs.clear(); if (all) { sprites.clear(); cells = null; } } };
  }

  /* ---- The sound: whatever the app has, turned into a loudness ---- */

  /* One audio context for all, asleep while nobody listens. A phone stops it for a call or a locked screen: it is asked to go on
     about once a second, and at every press, because some browsers only allow it then. */
  let shared = null, users = 0, asked = -9;
  const rouse = () => { if (!shared || !users || shared.state === 'running' || shared.state === 'closed') return; const at = global.performance.now(); if (at - asked < 900) return; asked = at; try { Promise.resolve(shared.resume()).catch(() => {}); } catch (e) { /* later */ } };
  const press = () => { asked = -9e9; rouse(); };
  function audioContext() {
    if (!shared || shared.state === 'closed') {
      const A = global.AudioContext || global.webkitAudioContext; if (!A) throw new Error('no Web Audio here'); if (!shared) ['pointerdown', 'keydown', 'visibilitychange'].forEach((k) => doc.addEventListener(k, press, { capture: true, passive: true })); shared = new A();
    }
    return shared;
  }
  const rest = () => { if (shared && !users && shared.state === 'running') Promise.resolve(shared.suspend()).catch(() => {}); };
  const held = (ctx) => ctx.state !== 'running' && ctx.state !== 'closed';
  const resume = (ctx) => { if (held(ctx)) Promise.resolve(ctx.resume()).catch(() => {}); };
  function meter(ctx) {
    const a = ctx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = 0; const data = new Float32Array(a.fftSize);
    return { in: a, read() { a.getFloatTimeDomainData(data); let s = 0; for (let i = 0; i < data.length; i++) s += data[i] * data[i]; return min(1, Math.sqrt(s / data.length) * 3.2); } };
  }
  /* listen(source): { read() → 0 to 1, or null when it cannot hear it; node() → the sound itself, where there is one; time() in ms; end() }.
     It only listens in: the app's own sound is never re-routed, so it cannot go quiet because of us. */
  /* stir: called when a source that was surely silent may sound again. Without silent() nobody can know, and it has to be asked. */
  function listen(src, stir = () => {}) {
    if (!src) return null;
    if (typeof src === 'function') return { read: () => clamp(num(+src())), end() {} };
    if (typeof src.connect === 'function' && src.context) { const m = meter(src.context), ctx = src.context; src.connect(m.in); if (ctx.addEventListener) ctx.addEventListener('statechange', stir); return { silent: () => ctx.state !== 'running', read: () => (src.context.state === 'running' ? m.read() : 0), node: () => m.in, blocked: () => held(src.context), wake: () => resume(src.context), end() { if (ctx.removeEventListener) ctx.removeEventListener('statechange', stir); try { src.disconnect(m.in); } catch (e) { /* gone already */ } } }; }
    const stream = typeof src.getAudioTracks === 'function';
    if (!stream && typeof src.play !== 'function') return null;
    let m = null, from = null, own = null, track = null, dead = false, tries = 0, begun = 0, known = false;
    const drop = () => { if (m) { users--; rest(); } try { if (from) from.disconnect(); } catch (e) { /* gone already */ } if (own) own.getTracks().forEach((q) => q.stop()); m = from = own = track = null; tries = 0; known = false; begun = 0; };
    /* A call that plays in an element is its stream. mozCaptureStream is left alone: it can take the sound off the speaker. */
    const live = () => (stream ? src : src.srcObject && typeof src.srcObject.getAudioTracks === 'function' ? src.srcObject : null);
    const hook = () => {
      if (m || dead || tries > 4) return; let s = live(), mine = null;
      if (!s && !src.captureStream) { tries = 9; return; }
      try {
        if (!s) { tries++; s = mine = src.captureStream(); }
        const one = s.getAudioTracks().find((q) => q.readyState !== 'ended'); if (!one) return;
        const ctx = audioContext(); from = ctx.createMediaStreamSource(s); const n = meter(ctx); from.connect(n.in); m = n; own = mine; track = one; users++; asked = -9e9; rouse();
      } catch (e) { tries++; m = null; }
    };
    const again = () => { if (!dead) drop(); }, idle = () => setTimeout(() => { if (!sounds()) again(); }, 1000);
    if (!stream && src.addEventListener) { src.addEventListener('emptied', again); src.addEventListener('pause', idle); ['playing', 'volumechange'].forEach((type) => src.addEventListener(type, stir)); }        // another sound in the same element; and silence lets go of the audio hardware, also in a hidden tab
    const sounds = () => !src.paused && !src.ended && !src.muted && src.readyState > 2;
    /* No way in (Safari, Firefox, or a sound from another site): while it plays, a made-up murmur moves the mouth. */
    const murmur = () => { const s = num(src.currentTime); return clamp(.5 + .42 * sin(s * 17.3) + .3 * sin(s * 7.1 + 1) - (sin(s * 1.9) > .82 ? 1 : 0)); };
    return {
      silent: () => !stream && !sounds(),
      read() {
        if (!stream && !sounds()) return 0;
        if (track && track.readyState === 'ended') drop();                                         // played to its end and started again
        hook(); if (m) rouse(); const on = m && shared.state === 'running';
        if (live()) return on ? m.read() : 0;
        if (!on) return murmur();
        const v = m.read(); if (v > .002) known = true; if (known) return v;
        if (!begun) begun = num(src.currentTime) + .001; return num(src.currentTime) - begun > 1.5 ? murmur() : v;                       // never a sound in it: the browser keeps it to itself
      },
      node: () => (m ? m.in : null),
      /* In a tap: a context made now may run at once. An element is heard by itself, so it never counts as blocked. */
      wake: () => { if (!dead && (live() || src.captureStream)) resume(audioContext()); },
      /* The element's own time is the clock of a plan. A stream, or an element still at the end of the last sound, counts from now. */
      time: stream ? null : () => { let from0 = src.ended || src.srcObject || src.duration === Infinity ? num(src.currentTime) : 0; return () => { const at = num(src.currentTime); if (at < from0) from0 = 0; return (at - from0) * 1000; }; },
      end() { if (dead) return; dead = true; if (!stream && src.removeEventListener) { src.removeEventListener('emptied', again); src.removeEventListener('pause', idle); ['playing', 'volumechange'].forEach((type) => src.removeEventListener(type, stir)); } drop(); }
    };
  }

  /* ---- One clock for every character on the page ---- */

  const cast = new Set(); let frame = 0, before = 0, later = 0, beating = false;
  /* Each says in how many ms it wants to be asked again; Infinity is a character at rest, which wakes the page itself. When none is
     in a hurry a timer comes straight here: asking for a frame only to find out that it is not yet time costs as much as a drawing. */
  const wish = (n) => (n === Infinity ? n : num(n));
  function beatAll(at) {
    frame = 0; beating = true; const dt = before ? max(0, at - before) / 1000 : 0; before = max(before, at); let soon = Infinity;
    cast.forEach((s) => { try { soon = min(soon, wish(s(dt, at))); } catch (e) { soon = 0; if (!s.said) { s.said = true; global.console.error(e); } } });       // one of them must not stop the others
    beating = false;
    if (!cast.size || doc.hidden || soon === Infinity) before = 0;
    else if (soon > 34) later = global.setTimeout(() => { later = 0; beatAll(global.performance.now()); }, soon - 2);
    else frame = global.requestAnimationFrame(beatAll);
  }
  const wake = () => { if (beating) return; if (later) { global.clearTimeout(later); later = 0; if (cast.size) { frame = global.requestAnimationFrame(beatAll); return; } } if (!frame && cast.size && !doc.hidden) { before = 0; frame = global.requestAnimationFrame(beatAll); } };
  /* A hidden tab does nothing at all, and its time is not made up for. How long it was hidden is kept for those who step by hand. */
  let hiddenAt = doc.hidden ? global.performance.now() : 0, hiddenFor = 0; const hiddenMs = () => hiddenFor + (hiddenAt ? global.performance.now() - hiddenAt : 0);
  doc.addEventListener('visibilitychange', () => {
    if (!doc.hidden) { hiddenFor = hiddenMs(); hiddenAt = 0; wake(); return; }
    hiddenAt = hiddenAt || global.performance.now(); before = 0; if (later) { global.clearTimeout(later); later = 0; } if (frame) { global.cancelAnimationFrame(frame); frame = 0; }
  });
  /* stage.clock(): one time for several characters, which the app can stop and step. While it plays it is one member of the
     page's clock, so they are drawn in the same frame, and a hidden page rests it like any other. */
  const clocks = new WeakMap();
  function sharedClock() {
    const members = new Set(); let now = 0, playing = true, restAt = 0, restHid = 0;
    /* With every character at rest nothing beats, but the time of the clock goes on, as it does while they are drawn. */
    const rested = () => (restAt && playing ? max(0, global.performance.now() - restAt - (hiddenMs() - restHid)) : 0), settle = () => { now += rested(); restAt = 0; }, lie = () => { restAt = global.performance.now(); restHid = hiddenMs(); };
    const each = (fn) => { let soon = Infinity; members.forEach((m) => { try { soon = min(soon, wish(fn(m))); } catch (e) { if (!m.said) { m.said = true; global.console.error(e); } } }); return soon; };
    const beat = (dt, at) => { if (restAt) settle(); else now += clamp(num(dt), 0, .5) * 1000; const soon = each((m) => m.frame(dt, at)); if (soon === Infinity) lie(); return soon; };
    const sync = () => { if (playing && members.size) { cast.add(beat); wake(); } else cast.delete(beat); };
    const clock = {
      get now() { return now + rested(); }, get playing() { return playing; },
      play() { playing = true; sync(); return clock; }, pause() { settle(); playing = false; sync(); return clock; },
      step(ms) { const by = num(ms); if (by > 0) { const rests = restAt && playing; settle(); if (rests) lie(); now += by; each((m) => m.step(by)); } return clock; }
    };
    clocks.set(clock, (frame, step) => { const m = { frame, step }; members.add(m); sync(); return () => { members.delete(m); sync(); }; });
    return clock;
  }
  const lessMotion = () => doc.documentElement.dataset.motion === 'reduce' || (!!global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---- A canvas as a video file, recorded as it plays ---- */

  // H.264 by level: 4.0 holds pictures up to about 1440 by 1440, 5.1 the larger ones.
  const FILMS = [['video/mp4;codecs=avc1.42E028', 'mp4', 1440], ['video/mp4;codecs=avc1.42E033', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm']];
  const filmType = (side = 0) => { const R = global.MediaRecorder; return R && global.HTMLCanvasElement.prototype.captureStream ? FILMS.find((f) => side <= (f[2] || side) && R.isTypeSupported(f[0])) || null : null; };
  const stopped = () => Object.assign(new Error('stopped'), { name: 'AbortError' });
  /* paint(ms) draws the moment on the canvas. A page that is put away draws nothing, so the recording waits for it. */
  function tape(canvas, type, fps, length, paint, signal) {
    return new Promise((ok, no) => {
      if (signal && signal.aborted) throw stopped();
      paint(0);
      const stream = canvas.captureStream(fps), rec = new global.MediaRecorder(stream, { mimeType: type }), got = []; let frame = 0, last = 0, at = 0, why = null;
      const finish = (e) => { why = why || e || null; global.cancelAnimationFrame(frame); if (rec.state !== 'inactive') rec.stop(); };
      const abort = () => finish(stopped()), away = () => { last = 0; if (doc.hidden) { if (rec.state === 'recording') rec.pause(); } else if (rec.state === 'paused') rec.resume(); };
      const next = (now) => {
        at += last ? min(now - last, 100) : 0; last = now; if (at >= length + 1000 / fps) { finish(); return; }
        try { paint(min(at, length)); } catch (e) { finish(e); return; } frame = global.requestAnimationFrame(next);
      };
      rec.ondataavailable = (e) => { if (e.data && e.data.size) got.push(e.data); };
      rec.onerror = (e) => finish(e.error || new Error('the video could not be recorded'));
      rec.onstop = () => {
        global.cancelAnimationFrame(frame); stream.getTracks().forEach((q) => q.stop()); doc.removeEventListener('visibilitychange', away); if (signal) signal.removeEventListener('abort', abort);
        if (why || !got.length) no(why || new Error('the video could not be recorded')); else ok(new global.Blob(got, { type: type.split(';')[0] }));
      };
      doc.addEventListener('visibilitychange', away); if (signal) signal.addEventListener('abort', abort);
      try { rec.start(); } catch (e) { why = e; rec.onstop(); return; }
      away(); frame = global.requestAnimationFrame(next);
    });
  }

  /* ---- The stage ---- */

  async function getRig(avatar, signal) {
    if (plain(avatar)) return check(avatar);
    const url = new URL(String(avatar), doc.baseURI), res = await global.fetch(url.href, { signal });
    if (!res.ok) throw flaw('load', 'the package could not be loaded (' + res.status + ')');
    const text = await res.text(); if (text.length > MAX.text) throw flaw('large', 'the package is too large');
    return check(JSON.parse(text), url.href);
  }
  const loadPicture = (src) => new Promise((ok, no) => { const i = new global.Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(flaw('load', 'a picture could not be loaded')); i.src = src; });
  async function loadPictures(images) { const names = Object.keys(images), got = await Promise.all(names.map((k) => loadPicture(images[k]))); if (got.reduce((n, i) => n + num(i.naturalWidth) * num(i.naturalHeight), 0) > MAX.dots) throw flaw('large', 'the pictures of the package are too large'); return names.reduce((o, k, i) => Object.assign(o, { [k]: got[i] }), {}); }

  /* A scene is drawn by the same code as a character: parts that move with channels, and a loop for each channel. */
  const LOOPS = { drift: (v) => v, sway: (v) => sin(PI * 2 * v), pulse: (v) => .5 - cos(PI * 2 * v) / 2 };
  function checkScene(raw, base = '') {
    if (!plain(raw) || raw.format !== 'forge-scene') throw new Error('not a scene package');
    const scene = check(Object.assign({}, raw, { format: FORMAT }), base).rig, loops = {};
    if (plain(raw.loops)) Object.keys(raw.loops).slice(0, 40).forEach((k) => { const l = raw.loops[k]; if (plain(l) && own(LOOPS, l.kind || 'drift')) loops[k] = { wave: LOOPS[l.kind || 'drift'], seconds: clamp(num(l.seconds, 10), .2, 3600), from: num(l.from) }; });
    return Object.assign(scene, { loops, states: Array.isArray(raw.states) ? raw.states.map(String) : null });
  }

  /* A flat picture is a rig of one part that moves very little, because there is nothing behind it. */
  const flat = (w, h) => ({ format: FORMAT, version: 1, name: '', size: [w, h], focus: { x: w / 2, y: h / 2, w: min(w, h) }, images: {}, parts: [{ id: 'picture', tags: ['head', 'body'], pivot: [w / 2, h * .9], z: 0, moves: {
    'head.turn': { x: w * .012 }, 'head.tilt': { rotate: 1.6 }, 'head.nod': { y: h * .014 }, 'body.lean': { x: w * .006 }, 'body.rise': { scaleY: .006 }, breath: { scaleY: .006 } }, arts: { rest: { draw: [] } } }] });

  /* Without options it gives back the character that is there already, like the other parts. */
  const homes = new WeakMap();
  function stage(host, options) {
    if (!options && homes.has(host)) return homes.get(host);
    const o = Object.assign({ avatar: null, audio: null, name: '', ring: true, seed: floor(Math.random() * 1e9) + 1, clock: 'page' }, options); o.name = o.name === null || o.name === undefined ? '' : String(o.name);
    const listeners = new Map(), emit = (type, detail = {}) => (listeners.get(type) || []).slice().forEach((fn) => { try { fn(detail); } catch (e) { global.console.error(e); } });
    const canvas = node('canvas', { class: 'ui-stage__canvas', 'aria-hidden': 'true' }), pic = node('img', { class: 'ui-stage__still', alt: '', decoding: 'async' }), letter = node('span', { class: 'ui-stage__letter', 'aria-hidden': 'true' });
    const seat = (k) => ({ el: node('span', { class: 'ui-stage__scene', hidden: true, 'aria-hidden': 'true', 'data-ui-layer': k }), scene: null, load: null, due: 0 }), seats = { back: seat('back'), front: seat('front') };
    const el = node('div', { class: 'ui-stage', role: 'img', 'data-ui-state': 'idle' }, node('span', { class: 'ui-stage__ring', 'aria-hidden': 'true' }), node('span', { class: 'ui-stage__disc' }, seats.back.el, letter, pic, canvas, seats.front.el));
    if (!o.ring) el.dataset.uiRing = 'off';
    host.append(el);

    let doll = null, art = null, brain = null, rig = null, over = false, failed = false, faults = 0, led = false, lastSound = -9, clock = 0, seen = true, W = 0, due = 0, load = null, ear = null, micEar = null, talk = false, quiet = 9, cut = false, shownLevel = -1, name = o.name, keep = {}, mouths = null, tapped = null, told = -9, reading = null;
    let problem = null;                  // why there is no character: { where, word, error }
    let owed = 0, turnAt = 0, lookAt = 0, covered = false, lived = global.performance.now();       // for the page's clock: time not yet given, when to draw next, when to look for a cover, when it last ran
    const join = o.clock && clocks.get(o.clock);
    let following = null, held = false, soft = false, flash = 0;                 // a wait followed: it set the state; words may override it; when an error pose ends
    let prompt = null, onTap = null, asked = false, turn = 0, heldFor = 0, sounding = false;     // sound held back: the button; what a tap runs; whether the app said so; the app expects to be heard
    let tier = 0, spent = 0, frames = 0, tierAt = 0, risen = false, still = lessMotion();
    let ctx = null; try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }

    const label = () => { const s = el.dataset.uiState, w = WORDS[s]; el.setAttribute('aria-label', (name || '') + (w ? (name ? ', ' : '') + t(w, el) : '') || t('viewerPicture', el)); };
    const unmuteWords = () => (typeof o.unmute === 'string' && o.unmute) || t('stageUnmute', el);
    const make = (r, d) => mind({ seed: o.seed, has: d ? d.has : () => false, lips: () => !!d && d.lips && el.dataset.uiFar === undefined, clips: r && r.clips, extras: r ? r.extras : [], moods: r && r.moods, still, personality: Object.assign({}, r && r.personality, o.personality), tell });
    function tell(type, detail) { if (type === 'state') { if (turnAt === Infinity) lived = global.performance.now(); turnAt = 0; wake(); el.dataset.uiState = detail.state; el.dataset.uiIdle = detail.idle || ''; label(); showScenes(); } emit(type, detail); }
    function rebuild() { const now = brain ? brain.now : null, was = brain ? brain.talk : null; brain = make(rig, doll); if (now) { brain.state(now.state); brain.mood(keep.mood || now.mood); brain.take(was); } if (keep.look) brain.look(...keep.look); if (doll) doll.reset(); }

    /* Every failure ends here: the still picture with the ring, and one word to the app. */
    function fail(error, where) {
      if (over) return; doll = null; art = null; rig = null; el.dataset.uiStill = ''; delete el.dataset.uiLive; rebuild();
      if (!failed) { failed = true; const word = wordOf(error, where); problem = { where, word, error }; emit('error', { error, where, word }); global.console.warn('stage: ' + where + ': ' + ((error && error.message) || error)); }
    }

    async function avatar(what) {
      if (load) load.abort(); const mine = load = new AbortController(); failed = false; problem = null; faults = 0;
      const isRig = plain(what) || (typeof what === 'string' && /\.json([?#]|$)/i.test(what));
      const showStill = (src) => { const url = src && UI.safeUrl(src) ? src : ''; pic.hidden = !url; if (url && pic.getAttribute('src') !== url) pic.src = url; };
      name = o.name || (plain(what) && typeof what.name === 'string' && what.name.slice(0, 80)) || ''; letter.textContent = [...name][0] || '';
      if (o.still || !isRig) showStill(o.still || what); else { pic.hidden = true; pic.removeAttribute('src'); }
      if (!what) { doll = null; art = null; rig = null; el.dataset.uiStill = ''; delete el.dataset.uiLive; rebuild(); label(); return false; }
      try {
        let got, pictures;
        if (isRig) { got = (await getRig(what, mine.signal)).rig; pictures = await loadPictures(got.images); }
        else {
          if (!UI.safeUrl(what)) throw flaw('address', 'not a picture address'); const i = await loadPicture(what), r = flat(i.naturalWidth || 256, i.naturalHeight || 256);
          got = check(r).rig; got.parts[0].arts.rest = { image: 'picture', at: [-r.size[0] * .03, -r.size[1] * .03, r.size[0] * 1.06, r.size[1] * 1.06] }; pictures = { picture: i };
        }
        if (mine.signal.aborted || over) return false;
        if (!ctx) throw flaw('canvas', 'nothing to draw on');
        const next = puppet(got, pictures); size();
        next.draw(ctx, W, make(got, next).out, 0, true);                                       // it has to draw once before it takes the old one's place
        doll = next; art = [got, pictures]; rig = got; name = o.name || got.name; if (!o.still && typeof got.still === 'string') { try { showStill(pictureUrl(got.still, '')); } catch (e) { /* it has a letter */ } }
        rebuild(); delete el.dataset.uiStill; el.dataset.uiLive = ''; el.dataset.uiPixel = got.pixel ? 'on' : ''; far(); label(); paint(0, true); emit('ready', { name: got.name });
        return true;
      } catch (e) { if (mine.signal.aborted) return false; fail(e, 'avatar'); label(); return false; }
    }

    function size() {
      const w = el.clientWidth || num(o.size, 160), n = clamp(round(w * min(global.devicePixelRatio || 1, tier > 1 ? 1 : 2)), 16, 1024);
      el.toggleAttribute('data-ui-small', w < 140);
      if (n !== W || canvas.width !== n) { W = n; canvas.width = canvas.height = n; if (doll) { doll.reset(); far(); } }
    }
    /* A mouth of a few dots flickers more than it talks: then the head and the ring do it. */
    function far() { const px = doll && rig ? (doll.mouthWidth / rig.focus.w) * (el.clientWidth || num(o.size, 160)) : 0; if (doll && doll.lips && doll.mouthWidth && px < FEEL.minMouth) el.dataset.uiFar = ''; else delete el.dataset.uiFar; }

    /* Behind the character and in front of it: a scene, a picture, or an element of the app such as a video. A scene that will not
       load or draw is left out; the character does not notice. */
    const showScenes = () => Object.keys(seats).forEach((k) => { const s = seats[k].scene, n = brain && brain.now; if (s && s.states) seats[k].el.toggleAttribute('data-ui-off', !n || !(s.states.includes(n.state) || s.states.includes(n.idle))); });
    async function scene(where, what) {
      if (!own(seats, where)) throw new Error('a scene goes to back or front');
      const s = seats[where]; if (s.load) s.load.abort(); const mine = s.load = new AbortController();
      const put = (child, got) => { s.scene = got || null; s.due = 0; s.el.removeAttribute('data-ui-off'); s.el.replaceChildren(...(child ? [child] : [])); s.el.hidden = !child; showScenes(); if (doll) doll.reset(); paint(0, true); return true; };
      if (!what) { put(null); return false; }
      try {
        if (what.nodeType === 1) return put(what);
        if (typeof what === 'string' && own(UI.stage.scenes, what)) what = UI.stage.scenes[what];
        let raw = what, base = '';
        if (typeof what === 'string') {
          if (!/\.json([?#]|$)/i.test(what)) { if (!UI.safeUrl(what)) throw flaw('address', 'not a picture address'); const i = await loadPicture(what); if (mine.signal.aborted || over) return false; i.alt = ''; return put(i); }
          base = new URL(what, doc.baseURI).href; const res = await global.fetch(base, { signal: mine.signal }); if (!res.ok) throw flaw('load', 'the scene could not be loaded (' + res.status + ')'); const text = await res.text(); if (text.length > MAX.text) throw flaw('large', 'the package is too large'); raw = JSON.parse(text);
        }
        const got = checkScene(raw, base), pictures = await loadPictures(got.images), drawn = puppet(got, pictures); if (mine.signal.aborted || over) return false;
        const c = node('canvas', { class: 'ui-stage__layer' }), g = c.getContext('2d'); if (!g) throw flaw('canvas', 'nothing to draw on');
        return put(c, { art: [got, pictures], puppet: drawn, canvas: c, ctx: g, loops: got.loops, states: got.states, time: 0, moment: { ch: {}, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' } });
      } catch (e) { if (mine.signal.aborted || over) return false; put(null); emit('error', { error: e, where: 'scene', word: wordOf(e, 'scene') }); global.console.warn('stage: scene: ' + ((e && e.message) || e)); return false; }
    }
    /* Thirty times a second is plenty for a cloud. With less motion it stands still. */
    function paintScenes(dt, force) {
      Object.keys(seats).forEach((k) => {
        const seat = seats[k], s = seat.scene; if (!s) return; if (!still) s.time += dt; seat.due -= dt;
        if (!force && (seat.due > 0 || seat.el.hasAttribute('data-ui-off'))) return; seat.due = .03;
        try {
          const fresh = s.canvas.width !== W; if (fresh) { s.canvas.width = s.canvas.height = W; s.puppet.reset(); }
          Object.keys(s.loops).forEach((c) => { const l = s.loops[c], v = s.time / l.seconds + l.from; s.moment.ch[c] = l.wave(v - floor(v)); }); s.moment.ch.voice = brain.out.ch.voice || 0;
          s.puppet.draw(s.ctx, W, s.moment, dt, force || fresh);
        } catch (e) { scene(k, null); emit('error', { error: e, where: 'scene', word: wordOf(e, 'scene') }); global.console.warn('stage: scene: ' + e.message); }
      });
    }

    /* A scene is behind the character and to be seen: then its own backdrop stays out of the picture. */
    const bare = () => !!seats.back.el.firstChild && !seats.back.el.hasAttribute('data-ui-off');
    let posed = null;
    function again() { if (!posed) { paint(0, true); return; } if (W) paintScenes(0, true); me.pose(posed[0], posed[1]); }
    function paint(dt, force) {
      if (W) paintScenes(dt, force);
      if (!doll || !ctx) return;
      try { const m = brain.out; m.bare = bare(); if (el.dataset.uiFar === '') m.mouth = 'closed'; doll.draw(ctx, W, m, dt, force); faults = 0; }
      catch (e) { if (++faults >= 3) fail(e, 'drawing'); }
    }

    /* With less motion a state is one picture: everything that would still swing has arrived. */
    function settle() { for (let i = 0; i < 8; i++) brain.step(.05); if (doll) doll.reset(); paint(0, true); }

    let hold = 0;
    function step(dt) {
      if (over) return; dt = clamp(num(dt), 0, .5); clock += dt;
      let v = null;
      try { if (ear) v = ear.read(); } catch (e) { ear = null; global.console.warn('stage: the sound cannot be heard: ' + e.message); }
      try { if (micEar) brain.hear(micEar.read()); } catch (e) { micEar = null; global.console.warn('stage: the microphone cannot be heard: ' + e.message); }
      // Cut off while it sounded: what the player still lets out is not a new reply, until it has been quiet for a moment.
      if (v !== null) { quiet = v > .03 ? 0 : quiet + dt; if (quiet >= FEEL.afterStop) cut = false; if (cut) v = 0; heard(v); }
      if (mouths) readLips(dt, v);
      listenFor(dt, v);
      if (flash && clock >= flash) handBack();
      if (talk && !led && clock - lastSound > FEEL.leaveTalking) { talk = false; brain.state('idle'); }
      brain.step(dt);
      if (talk && brain.speaks) lastSound = clock;
      const l = round(clamp(brain.out.ch.voice || 0) * 20) / 20; if (l !== shownLevel) { shownLevel = l; el.style.setProperty('--ui-stage-level', String(l)); }
      hold += dt;
    }
    /* The button goes when the sound is heard after all. With the option it comes by itself for one case only, which cannot be
       an idle context: the app's own Web Audio is not running while the app has been saying something for a moment. */
    function listenFor(dt, v) {
      if (brain.now.state !== 'talking') sounding = false;
      const shut = !!(ear && ear.blocked && ear.blocked());
      if (prompt) { if (asked ? v !== null && v > .03 : !shut) unprompt(); return; }
      if (!o.unmute || !sounding || !shut) { heldFor = 0; return; }
      heldFor += dt; if (heldFor >= .6) showPrompt();
    }
    /* A real button on the character. Its presses stay with it: neither the tap of the stage nor a button around it hears them. */
    function showPrompt() {
      if (prompt || over) return;
      const keep = (e) => e.stopPropagation(), words = unmuteWords();
      prompt = node('button', { class: 'ui-btn ui-stage__unmute', type: 'button', 'aria-label': words, title: words, on: { click: unmuteTap, pointerdown: keep, pointerup: keep, keydown: keep, keyup: keep } }, UI.icon('play'), node('span', { text: words }));
      el.append(prompt); el.setAttribute('role', 'group');                  // what is inside a picture is not read out
      UI.announce(words, el); emit('blocked', { blocked: true });
    }
    function unprompt() {
      turn++; heldFor = 0; asked = false; onTap = null; if (!prompt) return;
      const focused = prompt.contains(doc.activeElement); prompt.remove(); prompt = null; el.setAttribute('role', 'img');
      if (focused) { let to = el.parentElement && el.parentElement.closest('button, a[href], [tabindex]'); if (!to) { to = el; el.tabIndex = -1; el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true }); } to.focus({ preventScroll: true }); }
      emit('blocked', { blocked: false });
    }
    /* Everything here runs inside the tap, which is the only time a browser lets sound start. */
    function unmuteTap(e) {
      e.preventDefault(); e.stopPropagation();
      const retry = onTap; unprompt(); const mine = turn;
      try { if (ear && ear.wake) ear.wake(); if (shared && users) resume(shared); } catch (err) { global.console.warn('stage: the sound cannot be started: ' + err.message); }
      if (!retry) { rest(); return; }
      // A play() that a newer sound of the app cut short did not fail.
      const failed = (e) => { rest(); if (mine === turn && !(e && e.name === 'AbortError')) blocked(retry); };
      try { const got = retry(); if (got && got.then) got.then(rest, failed); else rest(); } catch (err) { global.console.warn('stage: ' + ((err && err.message) || err)); failed(err); }
    }
    function blocked(retry) {
      if (over) return me; if (retry === false) { unprompt(); return me; }
      turn++; asked = true; onTap = typeof retry === 'function' ? retry : null; showPrompt(); return me;
    }
    function heard(v) {
      if (v > .03) { lastSound = clock; if (!led && !talk) { talk = true; brain.state('talking'); } }
      brain.level(v);
    }
    /* Mouth shapes read from the sound itself, by a reader such as the part lips: { open(node), read(seconds) → a viseme or
       nothing, close() }. It is opened at the first word and only asked while a mouth can show it; a shape the app gives wins. Without an answer, or after a fault, loudness goes on. */
    function readLips(dt, v) {
      try {
        const n = ear && ear.node && doll && doll.lips && !still && el.dataset.uiFar === undefined ? ear.node() : null;
        if (tapped && n !== tapped) { tapped = null; mouths.close(); }
        if (!n || brain.now.state !== 'talking') return;
        if (!tapped) { tapped = n; mouths.open(n); }
        const got = mouths.read(dt); if (got === null || got === undefined || clock - told < FEEL.voiceLost) return;
        brain.viseme(v <= .03 ? 'sil' : got);
      } catch (e) { tapped = tapped || ear; lips(null); global.console.warn('stage: mouth shapes from the sound stopped, loudness goes on: ' + ((e && e.message) || e)); }
    }
    function lips(reader) { const old = tapped && mouths; tapped = null; mouths = reader && typeof reader.read === 'function' ? reader : null; if (old) { try { old.close(); } catch (e) { /* it is gone either way */ } } }
    /* Behind a dialog that takes the page, or under something in full screen. A character inside a dialog is asked by what lies on it. */
    const holds = (box) => { for (let n = el; n;) { if (box.contains(n)) return true; const root = n.getRootNode(); n = root && root.host; } return false; };        // also from inside a shadow root
    let covers = [];
    function isCovered() {
      covers = [];
      const full = doc.fullscreenElement; if (full && !holds(full)) return true; if (brain.now.state === 'talking') return false;           // a mouth that stops beside running sound looks broken
      const modal = (x) => { try { return x.matches(':modal'); } catch (e) { return false; } }, all = [...doc.querySelectorAll('dialog[open]')].filter(modal);
      covers = all.filter((x) => !holds(x)); if (!covers.length) return false;
      if (!all.some(holds)) return true;
      const b = el.getBoundingClientRect(), hit = doc.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), on = hit && hit.closest('dialog'); return !!on && !holds(on);
    }
    /* At rest nothing runs, not even a timer. What ends the rest calls nudge(): it comes into view, what lay on it is closed or taken
       away, its sound starts, words come in, its state changes. */
    function nudge() { if (turnAt !== Infinity) return; moves.disconnect(); turnAt = lookAt = 0; lived = global.performance.now(); wake(); }        // the rest itself is not made up for
    const lids = global.ResizeObserver ? new global.ResizeObserver(() => { if (covers.some((x) => !x.isConnected || !x.open)) nudge(); }) : null;
    const moves = new global.MutationObserver(() => { if (covers.some(holds) || covers.some((x) => !x.isConnected)) nudge(); });       // put into the dialog itself
    function lieDown() {
      turnAt = Infinity; if (lids) lids.disconnect(); moves.disconnect();
      if (covers.length) { if (lids) covers.forEach((x) => lids.observe(x)); moves.observe(doc.documentElement, { childList: true, subtree: true }); } return Infinity;
    }
    doc.addEventListener('close', nudge, true); doc.addEventListener('fullscreenchange', nudge);
    const quietEar = () => !ear || (!!ear.silent && ear.silent());
    /* Nothing is drawn, but what is being said goes by. */
    function pass(seconds) { for (let left = seconds; left > 1e-3; left -= .5) step(min(left, .5)); hold = 0; }
    const goesOn = () => talk || !!flash || brain.reading;
    let passed = false;                  // words came in while no drawing did, and took their time with them
    /* A hidden tab gets no drawings at all: on the way back, and when words come in meanwhile, the time that is gone is gone, so that no old words are said. */
    function catchUp(rest) {
      const t = global.performance.now(), gone = t - lived;
      if (join || o.clock === 'manual' || !goesOn()) { lived = t; return false; }
      if (gone < 1500 && !rest) { if (rest !== undefined) lived = t; return false; }        // only a drawing gives this little time by itself; between two words it adds up
      lived = t; pass(min(gone / 1000, 60)); return true;
    }
    /* A clock that is stepped by hand cannot know that its tab was hidden, or its timer held back: what it was not given of that time goes by here. */
    let hidMark = hiddenMs(), hidSteps = 0;
    function catchHidden(ms) {
      if (join || o.clock !== 'manual') return;
      const all = hiddenMs(), owe = all - hidMark - hidSteps - ms; if (doc.hidden) hidSteps += ms;
      if (!goesOn() || !doc.hidden || owe > 1500) { hidMark = all; hidSteps = 0; }           // settled once, by the first step after it
      if (goesOn() && owe > 1500) pass(min(owe / 1000, 60));
    }
    /* fps: a number, or one for each state ({ idle: 8 }). */
    const rate = () => clamp(num(plain(o.fps) ? o.fps[brain.now.state] : o.fps), 0, 240);
    /* The page's clock. It draws less often while nothing much moves, and rests when nobody can see it. */
    function onFrame(dt, at) {
      if (turnAt === Infinity) return Infinity;
      const cap = rate() ? 1000 / rate() : 0; owed = min(owed + dt, max(.5, cap / 700));             // never more than a moment is made up for
      if (at < turnAt - 9) return turnAt - at;
      if (catchUp(passed)) owed = 0; passed = false;
      dt = owed; owed = 0; turnAt = (at - turnAt < cap ? turnAt : at) + cap;             // counted from when it was due: a drawing a little early does not make one more
      if (at >= lookAt) { lookAt = at + 250; covered = isCovered(); }
      if (!seen || covered) {
        if (goesOn()) { pass(dt); turnAt = at + 150; return 150; }
        if (quietEar()) { cut = false; quiet = 9; return lieDown(); }                  // silent for sure: what was cut off is over
        let v = 0; try { v = ear.read(); } catch (e) { ear = null; } if (v > .03 || cut) pass(dt); turnAt = at + 200; return 200;               // only listened to
      }
      draws(dt, at, cap); if (cap) return max(0, turnAt - at);
      // With nothing to listen to, it need not be asked again before it would draw.
      return quietEar() && !micEar ? (still ? 100 : max(0, due - at)) : 0;
    }
    function draws(dt, at, cap) {
      const began = global.performance.now();
      for (; dt > .5; dt -= .5) step(.5);
      step(dt); if (still && !hold) return;
      const gap = rig && rig.style === 'stepped' ? 1000 / rig.rate : tier > 1 ? 66 : brain.out.calm ? 45 : tier ? 33 : 0;
      if (at < due) return; due = at + gap - 4;
      const d = hold; hold = 0; paint(d); if (!cap) watch(dt, global.performance.now() - began, at);
    }
    /* Too slow for two seconds: draw less. It tries the better way once more, later. */
    function watch(dt, cost, at) {
      if (dt <= 0 || dt > .25) return; spent += dt * 1000; frames++;
      if (spent < 2000) return; const mean = spent / frames; spent = frames = 0;
      if (mean > 24 && tier < 2 && !(rig && rig.style === 'stepped') && cost > 3) { tier++; tierAt = at; size(); }
      else if (tier && !risen && at - tierAt > 20000) { risen = true; tier--; size(); }
    }

    const see = global.IntersectionObserver ? new global.IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) { nudge(); turnAt = lookAt = 0; wake(); } }) : null; if (see) see.observe(el);
    const fit = global.ResizeObserver ? new global.ResizeObserver(() => { size(); again(); }) : null; if (fit) fit.observe(el);
    const calm = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const change = () => { const s = lessMotion(); if (s !== still) { still = s; rebuild(); if (still) settle(); else paint(0, true); } };
    if (calm && calm.addEventListener) calm.addEventListener('change', change);
    const attr = new global.MutationObserver(change); attr.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    /* A lost canvas comes back by itself, unless somebody prevents it; what was painted before is gone with it. */
    const back = () => { if (doll) doll.reset(true); again(); };
    canvas.addEventListener('contextrestored', back);
    /* A press is told to the app and changes nothing about where it goes: the button around it still works. */
    const tap = (e) => { emit('tap', { event: e }); brain.poke(); brain.play('notice'); };
    el.addEventListener('click', tap);
    const words = () => { label(); if (prompt) { const s = unmuteWords(); prompt.title = s; prompt.setAttribute('aria-label', s); prompt.lastChild.textContent = s; } }; doc.addEventListener('ui-strings', words);

    /* The text being read aloud, silently, is over: cut off by a say, a stop or the next one. */
    function unread() { reading = null; if (brain.reading) { brain.stop(); if (quiet >= FEEL.afterStop) lastSound = -9; } }
    function read(options) {
      unread();
      sounding = false; const text = pacer(options), mine = { open: true }; if (!over) reading = mine;
      const speak = (words, ms) => {
        if (!words.length) return;
        cut = false; lastSound = clock; if (soft || flash) { led = held = soft = false; flash = 0; }          // words are a surer sign than a wait that still says thinking, or an error that is over
        if (!led && !talk) { talk = true; brain.state('talking'); }
        brain.feed(words.map((w) => ({ text: w.text, start: w.start - ms, end: w.end - ms }))); nudge();
      };
      const voice = {
        add(chunk) { if (reading === mine && mine.open && chunk !== null && chunk !== undefined) { passed = catchUp() || passed; catchHidden(0); const ms = clock * 1000; speak(text.add(String(chunk), ms, !brain.reading), ms); } return voice; },
        end() { if (reading === mine && mine.open) { passed = catchUp() || passed; catchHidden(0); mine.open = false; const ms = clock * 1000; speak(text.end(ms, !brain.reading), ms); } return voice; },
        stop() { if (reading !== mine) return; unread(); if (talk && quiet >= FEEL.afterStop) { talk = false; brain.state('idle'); } }        // a sound that goes on keeps it talking
      };
      return voice;
    }

    /* The state a followed wait asks for holds like one the app sets. */
    function lead(s) { sounding = false; posed = null; cut = false; led = true; talk = false; const got = brain.state(s); if (still) settle(); return got; }
    /* Back to its own guess, without cutting off what is still being said or heard. soon: the first words are on their way. */
    function handBack(soon) {
      led = held = soft = false; flash = 0; posed = null;
      talk = !!soon || brain.saying || clock - lastSound < FEEL.voiceLost; if (talk) lastSound = clock;
      brain.state(talk ? 'talking' : 'idle'); if (still) settle();
    }
    let unfollow = () => {};
    function follow(wait, map) {
      if (over) return () => {};
      const had = following; unfollow(); if (!wait) { if (had && held) handBack(); return () => {}; }
      const mine = following = {}; let last = null;
      const off = () => { if (following !== mine) return; unfollow(); if (held) handBack(); };
      const change = (e) => {
        const failed = e.phase === 'failed', key = failed ? 'failed' : e.state; if (following !== mine || key === last) return; last = key;       // that it takes long changes nothing
        let to = map && own(map, key) ? map[key] : own(FOLLOWS, key) ? FOLLOWS[key] : 'working'; if (typeof to === 'function') to = to(e);
        if (to === null || to === undefined) { if (flash) handBack(); return; }                    // the failure is over all the same
        flash = 0; soft = false;
        if (to === 'auto') { handBack(); return; }
        lead(to); held = true; soft = to === 'thinking' || to === 'working' || key === 'queued';
        if (failed) flash = clock + FEEL.failed;
      };
      const offs = []; unfollow = () => { offs.forEach((f) => f()); following = null; unfollow = () => {}; };
      offs.push(wait.on('state', change));
      // A failure keeps its short time. A wait that is over already says so at once, and then there is nothing to follow.
      offs.push(wait.on('end', () => { if (following !== mine) return; unfollow(); if (!flash && (last !== null || held)) handBack(reading && reading.open); }));
      if (following === mine) change({ state: wait.state, phase: wait.phase });
      return off;
    }

    const clipOf = (clip) => cleanClip(typeof clip === 'string' && rig ? rig.clips[clip] || CLIPS[clip] : clip);
    const momentOf = (c, ms, plain = bare()) => { const m = { ch: {}, art: {}, hide: {}, order: {}, mask: {}, bare: plain }; at(c, clamp(num(ms), 0, c.length), m); m.mouth = m.art.mouth || 'closed'; return m; };
    const films = new Set();
    /* A clip as a video file, from a canvas and puppets of its own: the one on the page is left alone, and what changes there
       while it records does not change the film. destroy() ends it. */
    async function film(clip, options = {}) {
      await me.ready;
      const side = clamp(round(num(options.size, 512)), 64, 1920) & ~1, type = filmType(side), c = clipOf(clip), plain = bare();
      if (!type) throw new Error('this browser cannot record video');
      if (!c) throw new Error('no such movement');
      if (!art) throw new Error('there is no character to film');
      const fps = clamp(num(options.fps, 30), 1, 60);
      const sheet = () => { const s = doc.createElement('canvas'); s.width = s.height = side; return [s, s.getContext('2d')]; };
      const [out, g] = sheet(), disc = global.getComputedStyle(el.querySelector('.ui-stage__disc')).backgroundColor;
      const back = options.back === undefined ? disc || 'black' : options.back;
      /* One layer of the picture: a puppet of its own on a sheet of its own. */
      const layer = ([what, pictures], moment) => { const [s, to] = sheet(), p = puppet(what, pictures); let was = 0; return (ms) => { p.draw(to, side, moment(ms), (ms - was) / 1000, true); was = ms; g.drawImage(s, 0, 0); }; };
      const scenery = (k) => {
        const s = seats[k].scene; if (!s || !s.art || seats[k].el.hasAttribute('data-ui-off')) return null;
        return layer(s.art, (ms) => { const m = { ch: { voice: 0 }, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' }; Object.keys(s.loops).forEach((n) => { const l = s.loops[n], v = ms / 1000 / l.seconds + l.from; m.ch[n] = l.wave(v - floor(v)); }); return m; });
      };
      const layers = [scenery('back'), layer(art, (ms) => momentOf(c, ms, plain)), scenery('front')].filter(Boolean);
      const paint = (ms) => { g.clearRect(0, 0, side, side); if (back && back !== 'none') { g.fillStyle = 'black'; g.fillRect(0, 0, side, side); g.fillStyle = back; g.fillRect(0, 0, side, side); } layers.forEach((draw) => draw(ms)); };
      const end = new global.AbortController(), from = options.signal, cut = () => end.abort();
      if (over || (from && from.aborted)) cut(); if (from) from.addEventListener('abort', cut); films.add(end);
      let blob; try { blob = await tape(out, type[0], fps, c.length, paint, end.signal); } finally { films.delete(end); if (from) from.removeEventListener('abort', cut); }
      return { blob, type: blob.type, ext: type[1], seconds: c.length / 1000 };
    }

    brain = make(null, null); tell('state', { state: 'idle', idle: 'attentive' });
    const me = {
      el,
      state(s) { sounding = false; posed = null; cut = false; held = soft = false; flash = 0; if (s === 'auto') { led = false; talk = false; return brain.state('idle'); } led = true; talk = false; const got = brain.state(s); sounding = got === 'talking'; if (still) settle(); return got; },
      mood(m, amount) { keep.mood = m; const got = brain.mood(m, amount); el.dataset.uiMood = got; if (still) settle(); return got; },
      level(v) { cut = false; if (num(+v) > .03) sounding = true; heard(clamp(num(+v))); return me; }, hear(v) { brain.hear(v); return me; }, viseme(v) { if (shapeOf(v) !== 'closed') { cut = false; sounding = true; } lastSound = told = clock; if (!led && !talk && shapeOf(v) !== 'closed') { talk = true; brain.state('talking'); } brain.viseme(v); return me; },
      say(given, time) { unread(); sounding = true; cut = false; lastSound = clock; if (!led && !talk) { talk = true; brain.state('talking'); } return brain.say(given, time || (ear && ear.time && ear.time()) || undefined); },
      stop() { sounding = false; unprompt(); if (ear && (talk || quiet < FEEL.afterStop)) { cut = true; quiet = 0; } reading = null; lastSound = -9; brain.stop(); if (talk) { talk = false; brain.state('idle'); } return me; },
      look(x, y) { keep.look = x === null || x === undefined ? null : [x, y]; brain.look(x, y); return me; }, play: (c, more) => brain.play(c, more), poke() { brain.poke(); return me; }, idle(n) { brain.idle(n); return me; },
      avatar(what) { me.ready = avatar(what); return me.ready; },
      audio(src) { if (ear) ear.end(); cut = false; quiet = 9; try { ear = listen(src, nudge); nudge(); } catch (e) { ear = null; emit('error', { error: e, where: 'audio', word: 'audio' }); } return !!ear; },
      mic(src) { if (micEar) micEar.end(); try { micEar = listen(src); } catch (e) { micEar = null; } return !!micEar; },
      lips(reader) { lips(reader); return me; },
      read, follow, blocked,
      scene,
      /* One moment of a clip and nothing else, for an editor or an export: the character at rest, with the clip added. */
      pose(clip, ms, seconds = 0) {
        const c = clipOf(clip); if (!c || !doll || !ctx) return false;
        const m = momentOf(c, ms); if (!seconds) doll.reset();
        try { doll.draw(ctx, W, m, num(seconds), true); } catch (e) { return false; } posed = [c, ms]; return true;
      },
      film,
      on(type, fn) { listeners.set(type, (listeners.get(type) || []).concat(fn)); return () => listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn)); },
      supports() { return { rig: !!doll, lips: !!doll && doll.lips && el.dataset.uiFar !== '', channels: doll ? doll.channels() : [], clips: Object.keys(CLIPS).concat(rig ? Object.keys(rig.clips) : []), moods: rig && rig.moods ? ['neutral'].concat(rig.moods.filter((m) => m !== 'neutral')) : Object.keys(MOODS), states: STATES.slice(), canvas: !!ctx, film: !!ctx && !!filmType(), motion: !still }; },
      step(ms) { posed = null; catchHidden(num(ms)); let left = num(ms) / 1000; while (left > 1e-6) { const d = min(left, 1 / 60); step(d); left -= d; } const d = hold; hold = 0; paint(d); return brain.out; },
      get problem() { return problem; },
      get now() { return Object.assign({ still: !doll }, brain.now); }, get canvas() { return canvas; }, ready: null,
      destroy() { if (over) return; unprompt(); over = true; films.forEach((f) => f.abort()); reading = null; unfollow(); if (homes.get(host) === me) homes.delete(host); if (load) load.abort(); Object.keys(seats).forEach((k) => { if (seats[k].load) seats[k].load.abort(); seats[k].scene = null; seats[k].el.replaceChildren(); }); cast.delete(onFrame); leave(); if (lids) lids.disconnect(); moves.disconnect(); doc.removeEventListener('close', nudge, true); doc.removeEventListener('fullscreenchange', nudge); if (see) see.disconnect(); if (fit) fit.disconnect(); if (calm && calm.removeEventListener) calm.removeEventListener('change', change); attr.disconnect(); doc.removeEventListener('ui-strings', words); lips(null); if (ear) ear.end(); if (micEar) micEar.end(); el.remove(); }
    };
    homes.set(host, me);
    let leave = () => {};
    if (o.audio) me.audio(o.audio);
    if (o.lips) lips(o.lips);
    if (join) leave = join(onFrame, (ms) => me.step(ms)); else if (o.clock !== 'manual') { cast.add(onFrame); wake(); }
    me.avatar(o.avatar);
    ['back', 'front'].forEach((k) => { if (o[k]) scene(k, o[k]); });
    return me;
  }

  /* open(file): a package someone chose or dropped. Only pictures inside it count. */
  async function open(file) {
    if (file.size > MAX.text) throw flaw('large', 'the package is too large');
    return check(JSON.parse(await file.text()), { dataOnly: true }).rig;
  }

  UI.stage = Object.assign(stage, { create: stage, clock: sharedClock, contract: 1, check, open, rigs: {}, scenes: {}, checkScene, states: STATES, follows: FOLLOWS, moods: Object.keys(MOODS), visemes: Object.keys(VISEMES), feel: FEEL });
  UI.stage.sums = { cleanClip, mind, puppet, plan, pacer, snap, keyed, shapeOf, MIGRATE, SHAPES, listen };
  UI.part('stage', /*@version*/'2.4.4', true);
})(typeof window !== 'undefined' ? window : globalThis);
