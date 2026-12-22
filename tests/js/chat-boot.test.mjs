// A message sent while the popup is still starting (a slow first start): it must stay on
// screen with its reply. chat.js is loaded against a bridge whose get_state answers late.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB = join(HERE, '..', '..', 'src', 'chatforge', 'web');
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const dom = new JSDOM(readFileSync(join(WEB, 'index.html'), 'utf8'), { url: 'http://127.0.0.1:8765/index.html', runScripts: 'outside-only', pretendToBeVisual: true });
const win = dom.window;
for (const file of ['purify.min.js', 'marked.min.js']) win.eval(readFileSync(join(WEB, 'static', 'vendor', file), 'utf8'));
win.Element.prototype.scrollTo = function scrollTo() {};
for (const [k, v] of Object.entries({
  window: win, document: win.document, location: win.location, DOMPurify: win.DOMPurify, marked: win.marked, FileReader: win.FileReader,
  requestAnimationFrame: (fn) => setImmediate(() => fn(0)),
})) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });

const provider = { id: 'p', display_name: 'P', kind: 'openai', models: ['m'], default_model: 'm', key: { source: 'none', required: false } };
let answerState;
const sent = [];
const api = {
  get_state: () => new Promise((resolve) => { answerState = resolve; }),
  send_message: async (text) => { sent.push(text); return { ok: true, request_id: 'r1' }; },
  list_providers: async () => ({ ok: true, providers: [provider] }),
};
win.pywebview = { api: new Proxy(api, { get: (t, k) => t[k] || (async () => ({ ok: true })) }) };
after(() => { win.close(); setTimeout(() => process.exit(0), 50).unref(); });
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };

test('a message sent before the window is ready is shown, sent once and answered', async () => {
  await import(pathToFileURL(join(WEB, 'static', 'js', 'chat.js')).href);
  await settle();
  win.__chat.send('early bird');
  win.__chat.send('early bird');   // Enter twice
  await settle();
  assert.deepEqual(sent, []);
  answerState({ ok: true, config: { chat: { provider: 'p', model: 'm' }, ui: {}, tools: {} }, providers: [provider], selected: { provider: 'p', model: 'm' }, runtime: { state: 'unloaded' }, conversation: [], setup: null });
  await settle();
  assert.deepEqual(sent, ['early bird']);
  win.__chatforge.emit({ type: 'chat.done', request_id: 'r1', content: 'Good morning.', model: 'm', provider: 'p' });
  await settle();
  const text = win.document.getElementById('messages').textContent;
  assert.match(text, /early bird/);
  assert.match(text, /Good morning\./);
});
