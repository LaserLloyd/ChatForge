/* GENERATED part ui-lips.js: ThemeForge 2.4.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: abbeed4b691e7435 */
/* ui-lips.js: mouth shapes read from the voice itself, for speech that comes without word timings
   (optional part of ThemeForge; needs ui-stage.js, and the folder vendor/headaudio on your server).
   Directions: docs/parts/lips.md

     UIComponents.stage(host, { avatar: rig, audio: player, lips: UIComponents.lips({ from: '/static/headaudio/' }) });

   The listening is done by HeadAudio (Mika Suominen, MIT), which stays a library of its own. This file only
   loads it at the first word, asks it for the mouth, and steps aside when it does not work here. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-lips.js needs ui-stage.js of the same release before it'); return; }
  if (UI.lips) return;

  const FILES = { node: 'headaudio.min.mjs', worklet: 'headworklet.min.mjs', model: 'model-en-mixed.bin' };
  /* hold: ms a sound keeps the mouth at least. pause: s of silence that still counts as an answer. late: how far the audio
     may fall behind the clock, as a part of it, before this device is called too slow. again: s of speech until the second try. */
  const FEEL = { hold: 80, pause: .15, late: .1, watch: 2, again: 3 };

  /* Loaded once for a page, and once more for each audio context. What fails is forgotten, so a later sound may try again. */
  const once = (map, key, make) => { if (!map.has(key)) map.set(key, make().catch((e) => { map.delete(key); throw e; })); return map.get(key); };
  const libraries = new Map(), contexts = new WeakMap();
  function prepare(ctx, base) {
    if (!ctx.audioWorklet || !global.AudioWorkletNode) return Promise.reject(new Error('it needs https or localhost, and a browser with audio worklets'));
    if (!contexts.has(ctx)) contexts.set(ctx, { loads: new Map(), free: [] });
    const c = contexts.get(ctx);
    return Promise.all([once(libraries, base, () => lips.load(base + FILES.node)), once(c.loads, base, () => ctx.audioWorklet.addModule(base + FILES.worklet))]).then(([lib]) => ({ lib, free: c.free }));
  }
  /* A listener never ends by itself once it is made, so one that is let go waits for the next sound. */
  async function hire(ctx, base) {
    const { lib, free } = await prepare(ctx, base); let head = null; while (free.length && (!head || head.dead)) head = free.pop();
    if (!head || head.dead) { const h = head = new lib.HeadAudio(ctx, { visemeMinMs: FEEL.hold, visemeRampMs: 1 }); h.onprocessorerror = () => { h.dead = true; if (h.lost) h.lost(); }; }
    if (!head.taught) { try { await head.loadModel(base + FILES.model); head.taught = true; } catch (e) { free.push(head); throw e; } }
    return head;
  }

  /* lips({ from }): a reader for the stage. `on` says whether it is reading now, `why` what stopped it. */
  function lips(options = {}) {
    if (!options.from) throw new Error('lips needs from: the address of the folder vendor/headaudio on your server');
    const base = new URL(String(options.from).replace(/\/*$/, '/'), global.document.baseURI).href;
    let node = null, head = null, turn = 0, tries = 0, best = null, most = 0, silent = 9, watch = null, slow = 0, last = null, wait = 0;
    const me = { on: false, why: '', open, read, close };

    function off(e) {
      const n = node; close(); tries++; if (tries === 1) { last = n; wait = FEEL.again; } me.why = String((e && e.message) || e);
      global.console.warn('lips: ' + me.why + '. The mouth follows loudness.');
    }
    function open(next) {
      close(); if (tries > 1) return; node = next; const mine = ++turn, ctx = next.context;
      me.ready = hire(ctx, base).then((h) => {
        if (mine !== turn) { contexts.get(ctx).free.push(h); return false; }
        head = h; h.onvalue = (name, much) => { if (much > most) { most = much; best = name.slice(7); } }; h.lost = () => off('the listener stopped');
        if (h.dead) throw new Error('the listener stopped');
        node.connect(h); me.on = true; me.why = ''; watch = null; slow = 0; silent = 9; return true;
      }).catch((e) => { if (mine === turn) off(e); return false; });
    }
    function close() {
      turn++; const h = head, n = node; head = node = last = null; me.on = false;
      if (h) { try { n.disconnect(h); } catch (e) { /* gone already */ } h.onvalue = h.lost = null; h.visemeActive = -1; if (!h.dead) contexts.get(h.context).free.push(h); }
    }
    /* The mouth of this moment: a viseme, 'sil' for a short pause, or null when it does not know. */
    function read(seconds) {
      if (last && (wait -= seconds) <= 0) open(last);
      if (!head || /suspended|interrupted/.test(head.context.state)) return null;
      best = null; most = 0;
      head.update(Math.max(1, seconds * 1000)); if (best === 'sil') best = null;
      silent = best ? 0 : silent + seconds; const got = best || (silent < FEEL.pause ? 'sil' : null);
      keepingUp(seconds); return got;
    }
    /* Audio that falls behind the clock is audio that crackles: the voice matters more than the lips. */
    function keepingUp(seconds) {
      const ctx = head.context, at = global.performance.now() / 1000;
      if (ctx.state !== 'running' || seconds > .25 || !watch || at - watch.last > .5) { watch = { at, sound: ctx.currentTime, last: at }; return; }
      watch.last = at; if (at - watch.at < FEEL.watch) return;
      slow = ctx.currentTime - watch.sound < (at - watch.at) * (1 - FEEL.late) ? slow + 1 : 0; watch = null;
      if (slow > 1) { tries = 1; off('this device is too slow for it'); }
    }
    return me;
  }

  UI.lips = Object.assign(lips, { create: lips, files: Object.values(FILES), feel: FEEL, load: (url) => import(url) });
  UI.part('lips', /*@version*/'2.4.3', false);
})(typeof window !== 'undefined' ? window : globalThis);
