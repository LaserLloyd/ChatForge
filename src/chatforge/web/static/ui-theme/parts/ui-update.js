/* GENERATED part ui-update.js: ThemeForge 2.5.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 5d3b53f3fd850f29 */
/* ui-update.js: "a new version is ready" (optional part of ThemeForge; needs ui-components.js).
   Directions: docs/parts/update.md

     UIComponents.updates({ worker: '/sw.js' });          // an app with a service worker
     UIComponents.updates({ version: '/api/version' });   // one without: any address whose answer changes with a release

   An open tab goes on running what it loaded. This looks when the tab comes back to the front, and every
   half hour, and says so in a message with Reload. It never reloads by itself: someone may be typing. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.part) { global.console.error('ui-update.js needs ui-components.js before it'); return; }
  if (UI.updates) return;
  const doc = global.document;

  function updates({ worker = '', scope, version = '', every = 30 * 60 * 1000, onReady = null } = {}) {
    const workers = worker ? global.navigator.serviceWorker : null;      // none without https
    const had = !!(workers && workers.controller);                       // a first visit has nothing to update
    let registration = null, first = null, asked = false, message = null;
    const it = { ready: false, check, reload };

    function ready() {
      if (it.ready || asked) return;
      it.ready = true;
      if (typeof onReady === 'function' && onReady(it) === false) return;      // the app says it in its own way
      message = UI.toast(UI.t('updateReady'), { action: { label: UI.t('updateReload'), onClick: reload } });
    }

    function reload() {
      asked = true;
      if (message) UI.dismissToast(message);
      const go = () => global.location.reload();
      if (!registration || !registration.waiting) { go(); return; }
      workers.addEventListener('controllerchange', go, { once: true });
      registration.waiting.postMessage({ type: 'skip-waiting' });
    }

    async function check() {
      if (registration) await registration.update().catch(() => {});           // offline: next time
      if (!version) return;
      const answer = await global.fetch(version, { cache: 'no-store', credentials: 'same-origin' }).catch(() => null);
      if (!answer || !answer.ok) return;
      const now = await answer.text();
      if (first === null) first = now; else if (now !== first) ready();
    }

    if (workers) {
      // A worker that takes over by itself (skipWaiting in its install step) shows as a change of controller.
      if (had) workers.addEventListener('controllerchange', ready);
      workers.register(worker, { scope, updateViaCache: 'none' }).then((r) => {
        registration = r;
        const watch = (next) => { if (next) next.addEventListener('statechange', () => { if (next.state === 'installed' && workers.controller) ready(); }); };
        if (r.waiting && workers.controller) ready();
        watch(r.installing);
        r.addEventListener('updatefound', () => watch(r.installing));
      }, (e) => global.console.warn('updates: ' + e.message));
    }
    check();
    doc.addEventListener('visibilitychange', () => { if (!doc.hidden) check(); });
    if (every) global.setInterval(() => { if (!doc.hidden) check(); }, every);
    return it;
  }

  UI.updates = updates;
  UI.part('update', /*@version*/'2.5.0', false);
})(window);
