# update

"A new version is ready", with Reload, in a tab that still runs the old one. File: `ui-update.js`. Needs: core.

```js
UIComponents.updates({ worker: '/sw.js' });            // registers your service worker and watches it
UIComponents.updates({ version: '/api/version' });     // no worker: an address whose text changes with each release
```

| Option | Meaning | Without it |
|---|---|---|
| `worker` `scope` | the service worker to register | none |
| `version` | an address to ask; the first answer is the running version | none |
| `every` | milliseconds between looks while the tab is in front; `0` for only when it comes back | half an hour |
| `onReady` | `(updates) => {}` when there is one; return `false` to say it in your own way | the message |

It gives back `{ ready, check(), reload() }`. `reload()` lets the new worker take over first, so the page never runs new scripts on an old cache.

**It never reloads by itself:** somebody may be typing.

**The worker:** serve it from the top of your site with `Cache-Control: no-cache`. The least that works:

```js
const CACHE = 'app-v1';                        // change it with every release
const SHELL = ['/', '/app.js', '/app.css'];    // what the app needs to open without a network
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('message', (e) => { if (e.data && e.data.type === 'skip-waiting') skipWaiting(); });
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
```

**Do not** call `skipWaiting()` in `install`: open tabs would mix old and new files.
