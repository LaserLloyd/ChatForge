// The popup's Past chats panel (history.js) and its first screen (welcome.js), in chat.js on
// index.html's markup, against a scripted bridge. jsdom draws nothing, so what is hidden or
// inert is checked by its attribute. All text is made up.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const WEB = join(HERE, '..', '..', 'src', 'chatforge', 'web');
const STATIC = join(WEB, 'static');
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const dom = new JSDOM(readFileSync(join(WEB, 'index.html'), 'utf8'), {
  url: 'http://127.0.0.1:8765/index.html', runScripts: 'outside-only', pretendToBeVisual: true,
});
const win = dom.window;
for (const file of ['purify.min.js', 'marked.min.js']) win.eval(readFileSync(join(STATIC, 'vendor', file), 'utf8'));
win.Element.prototype.scrollTo = function scrollTo() {};
for (const [k, v] of Object.entries({
  window: win, document: win.document, location: win.location, DOMPurify: win.DOMPurify, marked: win.marked,
  navigator: win.navigator, requestAnimationFrame: (fn) => { setTimeout(fn, 0); return 1; },
})) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });

const MODEL = 'OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov';
const PROVIDERS = [
  { id: 'local-npu', display_name: 'Local (NPU)', kind: 'ovms', models: [MODEL], default_model: MODEL, key: { source: 'none', required: false } },
  { id: 'cloud', display_name: 'Cloud', kind: 'openai', models: ['big-1'], default_model: 'big-1', key: { source: 'keyring', required: true } },
  { id: 'nokey', display_name: 'No key', kind: 'openai', models: ['big-2'], default_model: 'big-2', key: { source: 'none', required: true } },
];
const TOOLS = ['web_search', 'create_document', 'calculator'];
const ACTIONS = Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, label: `Action ${i}`, hint: '', tools: false }));
const clone = (o) => JSON.parse(JSON.stringify(o));
const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (code, message, hint = '') => ({ ok: false, error: { code, message, hint, action: null } });
const talk = (text) => [{ role: 'user', content: text, ts: 1 }, { role: 'assistant', content: `About ${text}`, ts: 2 }];
const HOSTILE = '<img src=x onerror=alert(1)>';

const calls = [];
const confirms = [];
let answer = true;
let past;
let openId = null;
let listing = {};      // overrides of the next list_chats replies
let hold = null;       // list_chats replies waiting for the test: [{query, release}]
function reset() {
  past = [
    { id: 'c3', title: 'Gamma', updated: 1_700_000_300, messages: 1 },
    { id: 'c2', title: HOSTILE, updated: 1_700_000_200, messages: 4 },
    { id: 'c1', title: 'Alpha', updated: 1_700_000_100, messages: 2 },
  ];
  openId = null; listing = {}; hold = null; answer = true;
  calls.length = confirms.length = 0;
}
reset();
const listReply = (query) => {
  const chats = past.filter((c) => c.title.toLowerCase().includes(String(query || '').toLowerCase()))
    .map((c) => ({ ...c, created: c.updated, open: c.id === openId, snippet: '' }));
  return ok({ chats, total: past.length, unreadable: 0, enabled: true, off_reason: null, limit: 500, ...listing });
};
const api = {
  get_state: async () => ok({
    config: { chat: { provider: 'local-npu', model: MODEL, max_prompt_chars: 4000 }, ui: { sticky: true, hotkey: 'Ctrl+Shift+K' }, local: {},
      quick_actions: clone(ACTIONS), tools: { enabled: TOOLS } },
    providers: clone(PROVIDERS), selected: { provider: 'local-npu', model: MODEL }, runtime: { state: 'unloaded' }, conversation: [],
    limits: { max_prompt_chars: 4000 },
  }),
  list_providers: async () => ok({ providers: clone(PROVIDERS) }),
  select_model: async () => ok(),
  send_message: async (text) => { calls.push(['send_message', text]); return ok({ request_id: `r${calls.length}` }); },
  stop_generation: async (id) => { calls.push(['stop_generation', id]); return ok(); },
  hide_popup: async () => { calls.push(['hide_popup']); return ok(); },
  open_settings: async (tab) => { calls.push(['open_settings', tab]); return ok(); },
  new_chat: async () => { calls.push(['new_chat']); return ok({ kept: true }); },
  undo_clear: async () => ok({ conversation: talk('Back') }),
  list_chats: (query) => {
    calls.push(['list_chats', query]);
    if (!hold) return Promise.resolve(listReply(query));
    return new Promise((resolve) => { hold.push({ query, release: () => resolve(listReply(query)) }); });
  },
  open_chat: async (id, discard) => { calls.push(['open_chat', id, discard]); openId = id; return ok({ conversation: talk(past.find((c) => c.id === id).title) }); },
  rename_chat: async (id, title) => { calls.push(['rename_chat', id, title]); past.find((c) => c.id === id).title = title.trim() || 'First words'; return ok({ title: title.trim() || 'First words' }); },
  delete_chat: async (id) => { calls.push(['delete_chat', id]); past = past.filter((c) => c.id !== id); return ok(); },
  export_chat: async (id) => { calls.push(['export_chat', id]); return ok({ document: { name: 'Gamma.md', path: 'C:\\Docs\\Gamma.md', size: 2048, kind: 'md' } }); },
  reveal_document: async (path) => { calls.push(['reveal_document', path]); return ok(); },
};
win.pywebview = { api };
win.UIComponents = { confirm: async (o) => { confirms.push(o); return answer; } };

const $ = (id) => win.document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = () => sleep(15);
const emit = (evt) => win.__chatforge.emit(evt);
const key = (k, target = win.document.activeElement, extra = {}) => {
  const e = new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
  target.dispatchEvent(e);
  return e;
};
const rows = () => [...$('history-list').children];
const names = () => rows().map((r) => r.querySelector('.history-name')?.textContent);
const act = (id, name) => rows().find((r) => r.dataset.id === id).querySelector(`[data-act="${name}"]`);
const toastText = () => { const t = $('toast'); return t.hidden ? '' : t.textContent; };
const bubbles = () => [...$('messages').querySelectorAll('.bubble')].map((b) => b.textContent.trim());
const named = (name) => calls.filter((c) => c[0] === name);
async function openPanel() { $('btn-history').focus(); $('btn-history').click(); await settle(); }
/** The popup with an empty chat and `provider` chosen. */
async function fresh({ provider = 'local-npu', model = MODEL, tools = TOOLS } = {}) {
  win.__chat.S.setupDone = false; win.__chat.S.setup = null;
  $('history-back').click();
  emit({ type: 'runtime.status', state: 'unloaded' });
  emit({ type: 'settings.changed', config: { chat: { provider, model }, tools: { enabled: tools } } });
  if (win.__chat.S.busy) emit({ type: 'chat.error', request_id: win.__chat.S.reqId, code: 'cancelled', message: 'Stopped.' });
  win.__chat.renderConversation([]);
  $('input').value = '';
  await settle();
  reset();
}

await import(pathToFileURL(join(STATIC, 'js', 'chat.js')).href);
const { whenText } = await import(pathToFileURL(join(STATIC, 'js', 'history.js')).href);
const { examplesFor, hintLine, isSmallLocal } = await import(pathToFileURL(join(STATIC, 'js', 'welcome.js')).href);
await sleep(50);
after(() => { setTimeout(() => process.exit(0), 50).unref(); });

// ------------------------------------------------------------------ past chats ----

test('the button opens the panel over the chat; Back and Escape return to where you were', async () => {
  await fresh();
  assert.equal($('btn-history').textContent.trim(), 'Past chats');
  assert.equal($('btn-new').nextElementSibling, $('btn-history'), 'next to Clear chat');
  for (const leave of [() => $('history-back').click(), () => key('Escape')]) {
    await openPanel();
    assert.equal($('history').hidden, false);
    assert.equal(win.document.activeElement, $('history-search'));
    assert.ok($('composer').hasAttribute('inert') && $('messages').closest('[inert]'), 'what is under it cannot be reached');
    assert.equal($('history-status').textContent, '3 chats');
    leave();
    assert.equal($('history').hidden, true);
    assert.equal(win.document.querySelector('[inert]'), null);
    assert.equal(win.document.activeElement, $('btn-history'));
  }
  assert.equal(named('hide_popup').length, 0, 'Escape closed the panel, not the window');
  key('h', $('input'), { ctrlKey: true });
  assert.equal($('history').hidden, false);
  key('l', $('history-search'), { ctrlKey: true });
  assert.equal($('history').hidden, true);
});

test('titles are shown as text, and every control has a name', async () => {
  await fresh();
  await openPanel();
  assert.deepEqual(names(), ['Gamma', HOSTILE, 'Alpha']);
  assert.equal($('history').querySelector('img'), null);
  assert.match(rows()[0].querySelector('.history-meta').textContent, /1 message$/);
  assert.equal(act('c1', 'more').getAttribute('aria-label'), 'Rename, save or delete “Alpha”');
  assert.equal(act('c1', 'more').getAttribute('aria-expanded'), 'false');
  for (const b of $('history').querySelectorAll('button')) assert.ok((b.getAttribute('aria-label') || b.textContent).trim());
  assert.equal($('history').getAttribute('aria-labelledby'), 'history-title');
});

test('search asks once per pause, and a late answer to an older question is dropped', async () => {
  await fresh();
  await openPanel();
  calls.length = 0;
  hold = [];
  const type = async (text, wait) => { $('history-search').value = text; $('history-search').dispatchEvent(new win.Event('input', { bubbles: true })); await sleep(wait); };
  await type('g', 20); await type('ga', 20); await type('gam', 200);
  assert.deepEqual(named('list_chats'), [['list_chats', 'gam']]);
  await type('alpha', 200);
  const [older, newer] = hold;
  newer.release(); await settle();
  older.release(); await settle();
  assert.deepEqual(names(), ['Alpha']);
  assert.equal($('history-status').textContent, '1 chat found');
  hold = null;
  await type('nothing like it', 200);
  assert.match($('history-status').textContent, /No past chat has “nothing like it” in it/);
  assert.equal($('history-list').hidden, true);
});

test('opening continues the chat, with the focus in the message box', async () => {
  await fresh();
  await openPanel();
  act('c1', 'open').click();
  act('c3', 'open').click();   // a second click while the first is under way
  await settle();
  assert.deepEqual(named('open_chat'), [['open_chat', 'c1', undefined]]);
  assert.deepEqual(bubbles(), ['Alpha', 'About Alpha']);
  assert.equal($('history').hidden, true);
  assert.equal(win.document.activeElement, $('input'));
  // It says which one is open; that one is not deleted from here, and a click just goes back.
  await openPanel();
  assert.match(rows()[2].textContent, /Open now/);
  assert.equal(act('c1', 'delete'), null);
  act('c1', 'open').click();
  assert.equal($('history').hidden, true);
  assert.equal(named('open_chat').length, 1);
});

test('opening during a reply abandons it; late events do not reach the opened chat', async () => {
  await fresh();
  win.__chat.send('A question');
  await openPanel();
  const id = win.__chat.S.reqId;
  emit({ type: 'chat.delta', request_id: id, content: 'half an ans' });
  act('c3', 'open').click();
  await settle();
  emit({ type: 'chat.delta', request_id: id, content: 'wer' });
  emit({ type: 'chat.error', request_id: id, code: 'cancelled', message: 'Stopped.' });
  await settle();
  assert.deepEqual(bubbles(), ['Gamma', 'About Gamma']);
  assert.equal(win.__chat.S.busy, false);
  assert.ok($('stop').classList.contains('hidden'));
});

test('a message whose send is not answered yet is not mixed into another chat', async () => {
  await fresh();
  const real = api.send_message;
  let release;
  api.send_message = () => new Promise((r) => { release = () => r(ok({ request_id: 'late' })); });
  win.__chat.send('A question');
  await openPanel();
  act('c3', 'open').click();
  await settle();
  assert.equal(named('open_chat').length, 0);
  assert.match(toastText(), /just being sent/);
  release();
  api.send_message = real;
  await settle();
});

test('a chat that cannot be opened: the reason, and the list stays', async () => {
  await fresh();
  await openPanel();
  const real = api.open_chat;
  api.open_chat = async () => fail('unreadable', 'That chat cannot be opened: its file is damaged.', 'Your other chats are fine.');
  act('c3', 'open').click();
  await settle();
  api.open_chat = real;
  assert.equal($('history').hidden, false);
  assert.equal(toastText(), 'That chat cannot be opened: its file is damaged. Your other chats are fine.');
  assert.equal(rows().length, 3);
});

test('with past chats off it asks before the chat on screen is lost', async () => {
  await fresh();
  const real = api.open_chat;
  api.open_chat = async (id, discard) => (discard ? real(id, discard) : (calls.push(['asked']), fail('not_kept', 'It would be lost.')));
  await openPanel();
  answer = false;
  act('c3', 'open').click();
  await settle();
  assert.equal(confirms.length, 1);
  assert.match(confirms[0].message, /not kept/);
  assert.equal(named('open_chat').length, 0);
  assert.equal($('history').hidden, false);
  answer = true;
  act('c3', 'open').click();
  await settle();
  api.open_chat = real;
  assert.deepEqual(named('open_chat'), [['open_chat', 'c3', true]]);
  assert.deepEqual(bubbles(), ['Gamma', 'About Gamma']);
});

test('rename: Enter saves, Escape does not and leaves the panel open', async () => {
  await fresh();
  await openPanel();
  act('c3', 'more').click();
  assert.equal(act('c3', 'more').getAttribute('aria-expanded'), 'true');
  act('c3', 'rename').click();
  let input = $('history-list').querySelector('.history-rename input');
  assert.equal(win.document.activeElement, input);
  assert.equal(input.value, 'Gamma');
  emit({ type: 'chats.changed' });   // must not take the box away
  await settle();
  assert.ok(input.isConnected);
  input.value = 'Never saved';
  key('Escape', input);
  await settle();
  assert.equal($('history').hidden, false);
  assert.deepEqual(names()[0], 'Gamma');
  assert.equal(win.document.activeElement, act('c3', 'rename'));
  act('c3', 'rename').click();
  input = $('history-list').querySelector('.history-rename input');
  input.value = 'Plans';
  input.form.dispatchEvent(new win.Event('submit', { cancelable: true, bubbles: true }));
  await settle();
  assert.deepEqual(named('rename_chat'), [['rename_chat', 'c3', 'Plans']]);
  assert.equal(names()[0], 'Plans');
});

test('delete asks first; the focus goes to the next chat', async () => {
  await fresh();
  await openPanel();
  act('c2', 'more').click();
  answer = false;
  act('c2', 'delete').focus(); act('c2', 'delete').click();
  await settle();
  assert.equal(named('delete_chat').length, 0);
  assert.equal(confirms[0].danger, true);
  assert.match(confirms[0].message, /cannot be undone/);
  answer = true;
  act('c2', 'delete').focus(); act('c2', 'delete').click();
  await settle();
  assert.deepEqual(named('delete_chat'), [['delete_chat', 'c2']]);
  assert.deepEqual(names(), ['Gamma', 'Alpha']);
  assert.equal(win.document.activeElement, act('c1', 'open'));
});

test('save as file shows the document with its usual buttons', async () => {
  await fresh();
  await openPanel();
  act('c3', 'more').click();
  act('c3', 'export').click();
  await settle();
  const card = rows()[0].querySelector('.doc-card');
  assert.match(card.textContent, /Gamma\.md/);
  card.querySelector('.doc-reveal').click();
  await settle();
  assert.deepEqual(named('reveal_document'), [['reveal_document', 'C:\\Docs\\Gamma.md']]);
});

test('arrow keys go through the chats and back to the search', async () => {
  await fresh();
  await openPanel();
  key('ArrowDown'); assert.equal(win.document.activeElement, act('c3', 'open'));
  key('ArrowDown'); assert.equal(win.document.activeElement, act('c2', 'open'));
  key('ArrowUp'); key('ArrowUp');
  assert.equal(win.document.activeElement, $('history-search'));
  key('ArrowUp');
  assert.equal(win.document.activeElement, $('history-search'));
});

test('empty, off, unreadable and failing lists each say what is going on', async () => {
  await fresh();
  past = [];
  await openPanel();
  assert.match($('history-status').textContent, /No past chats yet\. When you press Clear chat/);
  past = [{ id: 'c1', title: 'Alpha', updated: 1, messages: 2 }];
  listing = { enabled: false, off_reason: 'setting', unreadable: 2 };
  emit({ type: 'chats.changed' });
  await settle();
  assert.match($('history-note').textContent, /turned off: a chat you clear is not kept\. The ones below stay until you delete them/);
  $('history-note').querySelector('button').click();
  await settle();
  assert.deepEqual(named('open_settings'), [['open_settings', 'chat']]);
  assert.match($('history-foot').textContent, /newest 500 chats.*2 chats could not be read; their files were left alone/);
  listing = { enabled: false, off_reason: 'not_saved' };
  emit({ type: 'chats.changed' });
  await settle();
  assert.match($('history-note').textContent, /not saved on this PC/);
  const real = api.list_chats;
  api.list_chats = async () => fail('unreadable', 'The past chats could not be read.', 'Try again.');
  emit({ type: 'chats.changed' });
  await settle();
  api.list_chats = real;
  assert.equal($('history-status').textContent, 'The past chats could not be read. Try again.');
  assert.equal(rows().length, 0);
});

test('Clear chat says where the chat went, and offers Undo', async () => {
  await fresh();
  win.__chat.renderConversation(talk('Alpha'));
  key('n', $('input'), { ctrlKey: true });
  await settle();
  assert.equal(toastText(), 'Chat cleared. It is in Past chats.Undo');
  $('toast').querySelector('button').click();
  await settle();
  assert.deepEqual(bubbles(), ['Back', 'About Back']);
});

test('dates are short and plain', () => {
  const at = new Date(2026, 5, 15, 12, 0);
  const ts = (...d) => new Date(...d).getTime() / 1000;
  assert.match(whenText(ts(2026, 5, 15, 9, 5), at), /9:05/);
  assert.equal(whenText(ts(2026, 5, 14, 23, 59), at), 'Yesterday');
  assert.doesNotMatch(whenText(ts(2026, 5, 1), at), /2026/);
  assert.match(whenText(ts(2025, 11, 31), at), /2025/);
  assert.equal(whenText(0, at), '');
});

// ----------------------------------------------------------------- first screen ----

const examples = () => [...$('messages').querySelectorAll('.example')];

test('the examples suit the model and the tools that are on', () => {
  const local = PROVIDERS[0];
  const cloud = PROVIDERS[1];
  const kinds = (o) => examplesFor(o).map((e) => e.icon);
  assert.deepEqual(kinds({ provider: local, model: MODEL, tools: TOOLS }), ['write', 'explain', 'sum']);
  assert.deepEqual(kinds({ provider: cloud, model: 'big-1', tools: TOOLS }), ['write', 'doc', 'web', 'file']);
  assert.deepEqual(kinds({ provider: cloud, model: 'big-1', tools: [] }), ['write', 'file', 'explain', 'sum']);
  assert.deepEqual(kinds({ provider: cloud, model: 'big-1' }), ['write', 'file', 'explain', 'sum']);
  assert.equal(isSmallLocal(local, 'OpenVINO/Qwen3-8B-int4-cw-ov'), false);
  assert.equal(isSmallLocal(local, 'OpenVINO/Phi-mini-int4-ov'), true);
});

test('a click fills the message box and sends nothing; what you typed is safe', async () => {
  await fresh();
  assert.equal(examples().length, 3);
  examples()[0].click();
  const first = $('input').value;
  assert.match(first, /thank-you note/);
  assert.equal($('send').disabled, false);
  examples()[1].click();   // another example may take its place
  assert.notEqual($('input').value, first);
  $('input').value = 'my own words';
  examples()[0].click();
  assert.equal($('input').value, 'my own words');
  assert.match(toastText(), /what you typed first/);
  assert.equal(named('send_message').length, 0);
});

test('an example about a file says how to add one', async () => {
  await fresh({ provider: 'cloud', model: 'big-1' });
  examples().find((b) => b.dataset.example === 'file').click();
  assert.match(toastText(), /add the file with the paperclip/);
});

test('no examples while nothing could answer', async () => {
  await fresh({ provider: 'nokey', model: 'big-2' });
  assert.equal(examples().length, 0);
  await fresh();
  emit({ type: 'runtime.status', state: 'not_installed' });
  assert.equal(examples().length, 0);
  emit({ type: 'runtime.status', state: 'unloaded' });
  assert.equal(examples().length, 3);
  emit({ type: 'setup.progress', phase: 'idle', needed: true, runtime_installed: false, autostart_asked: true });
  assert.equal(examples().length, 0);
  assert.ok($('messages').querySelector('.setup-card'), 'the set-up card comes first');
  assert.equal($('messages').querySelector('.empty-hint'), null);
});

test('a finished set-up says it is ready, once, with something to try', async () => {
  await fresh();
  emit({ type: 'setup.progress', phase: 'model', needed: true, percent: 50, autostart_asked: true });
  emit({ type: 'setup.progress', phase: 'done', needed: false, percent: 100, runtime_installed: true, model_installed: true });
  await settle();
  const card = $('messages').querySelector('.ready-card');
  assert.match(card.textContent, /your local AI is ready.*chats stay here/);
  assert.equal(card.querySelectorAll('.example').length, 2);
  assert.equal($('messages').querySelector('.qa-grid'), null, 'nothing else competes with it');
  win.__chat.send('Hello');
  await settle();
  emit({ type: 'chat.done', request_id: win.__chat.S.reqId, content: 'Hi', model: MODEL });
  win.__chat.renderConversation([]);
  assert.equal($('messages').querySelector('.ready-card'), null);
  assert.match($('messages').textContent, /Ask anything/);
});

test('the hint names the hotkey that is set, and follows it', async () => {
  await fresh();
  const hint = () => $('messages').querySelector('.empty-hint').textContent;
  assert.match(hint(), /^Ctrl\+Shift\+K opens ChatForge from any app/);
  emit({ type: 'settings.changed', config: { ui: { hotkey: 'Copilot' } } });
  assert.match(hint(), /^The Copilot key opens ChatForge/);
  assert.match(hintLine('Ctrl+Alt+C', { windows: true }).textContent, /next to the clock, behind the \^ arrow\.$/);
  assert.match(hintLine('', { windows: false }).textContent, /^ChatForge waits in the system tray/);
});

test('a long list of quick actions is cut short; the last chip opens the whole menu', async () => {
  await fresh();
  const chips = [...$('messages').querySelectorAll('.qa-chip')];
  assert.equal(chips.length, 6);
  chips[5].click();
  assert.equal($('quick-menu').hidden, false);
  assert.equal($('quick-menu').querySelectorAll('[data-action]').length, 9);
});

test('the empty chat names who answers in plain words', async () => {
  await fresh();
  const line = () => $('messages').querySelector('.empty-sub')?.textContent;
  assert.match(line(), /, running on this PC$/);
  assert.doesNotMatch(line(), /NPU|int4/, 'the build and the device belong in the chip and the menu');
  await fresh({ provider: 'cloud', model: 'big-1' });
  assert.match(line(), /^big-1 from /);
  await fresh({ provider: 'nokey', model: 'big-2' });
  assert.match(line(), /needs an API key before it can answer/);
});

test('one thing is asked at a time: the start-at-sign-in card comes without the hint, the set-up card without a model', async () => {
  await fresh();
  const find = (sel) => $('messages').querySelector(sel);
  win.__chat.S.setup = { phase: 'idle', needed: false, autostart_asked: false };
  win.__chat.renderConversation([]);
  assert.match(find('.setup-card').textContent, /Start ChatForge when you sign in\?/);
  assert.equal(find('.empty-hint'), null, 'the card names the hotkey already');
  assert.equal(find('.qa-grid'), null);
  assert.equal(find('.ui-btn--primary'), null, 'Send is the strong button here');
  emit({ type: 'setup.progress', phase: 'idle', needed: true, runtime_installed: false, autostart_asked: true });
  assert.match(find('.setup-card').textContent, /Set up local AI/);
  assert.equal(find('.empty-sub'), null, 'no model is named before there is one');
  assert.equal($('messages').querySelectorAll('.ui-btn--primary').length, 1);
});
