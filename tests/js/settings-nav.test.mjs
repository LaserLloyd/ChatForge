// Settings: finding things. The search over every section, the list and section pages of a
// narrow window, and where the window opens when there is no local model yet. settings.html
// runs in jsdom against dev-mock.js, as in settings.test.mjs, but with a narrow matchMedia
// and an empty first run (?firstrun=1).
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test, before, after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/chatforge/web');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let dom; let doc; let narrow = true;
const $ = (id) => doc.getElementById(id);
async function until(fn) { for (let i = 0; i < 80 && !fn(); i++) await sleep(50); return fn(); }

before(async () => {
  dom = new JSDOM(readFileSync(path.join(web, 'settings.html'), 'utf8'), { url: 'http://localhost:8766/settings.html?firstrun=1', pretendToBeVisual: true });
  const w = dom.window;
  w.matchMedia = () => ({ matches: narrow });
  w.scrollTo = () => {};
  for (const [k, v] of Object.entries({
    window: w, document: w.document, location: w.location, sessionStorage: w.sessionStorage,
    localStorage: w.localStorage, Node: w.Node, HTMLElement: w.HTMLElement,
  })) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  doc = w.document;
  await import(pathToFileURL(path.join(web, 'static/js/settings.js')).href);
  await until(() => doc.documentElement.dataset.ready === 'true');
});
after(() => { dom.window.close(); setTimeout(() => process.exit(0), 50).unref(); });

const shown = () => [...doc.querySelectorAll('.panel')].filter((p) => !p.hidden).map((p) => p.id.slice('panel-'.length));
const rowShown = (id) => !$(id).closest('.s-miss') && !$(id).closest('[hidden]');
function search(text) {
  $('s-search').value = text;
  $('s-search').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
const press = (node, key, mods = {}) => node.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods }));

test('with no local model yet, Settings opens on Models, where the set-up steps are', () => {
  assert.equal($('firstrun').hidden, false);
  assert.deepEqual(shown(), ['models']);
  assert.equal(doc.body.dataset.view, 'section');
  const strong = [...doc.querySelectorAll('#firstrun .ui-btn--primary')].map((b) => b.id);
  assert.deepEqual(strong, ['fr-install'], 'one strong button: the step that is next');
});

test('narrow window: Back returns to the list and to the row it came from; a row opens its section', () => {
  $('s-back').click();
  assert.equal(doc.body.dataset.view, 'list');
  assert.equal(doc.activeElement.id, 'tab-models');
  press($('tab-models'), 'ArrowDown');
  assert.equal(doc.activeElement.id, 'tab-providers');
  assert.equal(doc.body.dataset.view, 'list', 'an arrow only moves along the list');
  $('tab-tools').click();
  assert.equal(doc.body.dataset.view, 'section');
  assert.deepEqual(shown(), ['tools']);
  assert.equal(doc.activeElement.id, 'head-tools', 'the focus goes to the new page');
});

test('search shows the matching rows of every section and hides the rest', async () => {
  narrow = false;
  search('past chats');
  assert.deepEqual(shown(), ['chat']);
  assert.equal(rowShown('g-history'), true);
  assert.equal(rowShown('chats-delete'), true);
  assert.equal(rowShown('g-personality'), false);
  assert.match($('s-found').textContent, /^2 settings found$/);
  assert.equal(doc.querySelectorAll('[role="tab"][aria-selected="true"]').length, 0);
  assert.ok($('tab-logs').classList.contains('s-dim'));

  search('CELSIUS');   // a word that is not on the page, in any case
  assert.deepEqual(shown(), ['tools']);
  assert.equal(rowShown('g-units'), true);

  search('npu gpu');   // it opens the fold it is in
  assert.deepEqual(shown(), ['models']);
  assert.equal($('local-advanced').open, true);
  assert.equal(rowShown('local-device'), true);
  assert.equal(rowShown('g-idle'), false);

  search('api key');   // provider and key rows are read for it
  assert.ok(await until(() => shown().includes('keys') && shown().includes('providers')), shown().join());
});

test('search without a match says so; clearing puts the section and its folds back', () => {
  search('zebra');
  assert.deepEqual(shown(), []);
  assert.equal($('s-none').hidden, false);
  assert.match($('s-none-text').textContent, /“zebra”/);
  $('s-none-clear').click();
  assert.equal($('s-search').value, '');
  assert.equal($('s-none').hidden, true);
  assert.deepEqual(shown(), ['tools']);
  assert.equal($('tab-tools').getAttribute('aria-selected'), 'true');
  assert.equal($('local-advanced').open, false);
  assert.equal(doc.querySelectorAll('.s-miss, .s-dim').length, 0);

  search('theme');
  press($('s-search'), 'Escape');
  assert.deepEqual(shown(), ['tools']);
  search('theme');
  $('tab-appearance').click();   // picking a section ends the search
  assert.equal($('s-search').value, '');
  assert.deepEqual(shown(), ['appearance']);
});

test('a search opens the service, and its Advanced, that a match is inside of', async () => {
  search('context window');
  assert.ok(await until(() => shown().includes('providers')), shown().join());
  const card = doc.querySelector('.provider-card[data-id="openai"]');
  const adv = card.querySelector('.svc-adv');
  assert.deepEqual([card.open, adv.open], [true, true]);
  search('openai');   // its name: the closed line says it
  assert.deepEqual([card.open, adv.open], [false, false]);
  assert.equal(doc.querySelector('.provider-card[data-id="minimax"]').classList.contains('s-miss'), true);
  search('region');
  assert.equal(doc.querySelector('.provider-card[data-id="minimax"]').open, true);
  assert.equal(card.classList.contains('s-miss'), true);
  search('base url');
  assert.deepEqual([card.open, adv.open], [true, true]);
  search('once a day');
  assert.ok($('provider-cards').closest('.s-miss'), 'a group without a match goes, heading and all');
  search('clear cache');
  assert.equal($('h-installed').closest('.s-miss'), null);
  $('qa-list').querySelector('.qa-label').value = 'Haiku please';
  $('qa-list').querySelector('.qa-label').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  search('haiku');
  assert.deepEqual(shown(), ['actions']);
  $('g-revert').click();
  press($('s-search'), 'Escape');
  assert.deepEqual([card.open, adv.open], [false, false]);
});

test('Save changes on a value the search is hiding ends the search and goes to the field', () => {
  for (const query of ['reasoning', 'location', 'zebra']) {   // its section is on screen, is not, and nothing is
    $('g-mpc').value = '5';
    $('g-mpc').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    search(query);
    assert.equal(rowShown('g-mpc'), false);
    $('general-form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal($('s-search').value, '');
    assert.deepEqual(shown(), ['chat'], query);
    assert.equal(rowShown('g-mpc'), true);
    assert.equal(doc.activeElement.id, 'g-mpc');
    assert.match($('err-chat.max_prompt_chars').textContent, /^Enter a whole number/);
    assert.equal($('g-msg').textContent, 'Not saved. See the message beside the field.');
    $('g-revert').click();
    $('tab-appearance').click();
  }
  // A narrow window saves from the list too, where no field is on screen.
  $('g-mpc').value = '5';
  $('g-mpc').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  $('tab-chat').click();
  narrow = true;
  $('s-back').click();
  $('general-form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(doc.body.dataset.view, 'section');
  assert.equal(doc.activeElement.id, 'g-mpc');
  narrow = false;
  $('g-revert').click();
  $('tab-appearance').click();
});

test('a search that shows the log reads it first; an empty log is not copied', async () => {
  const api = window.pywebview.api;
  const orig = api.get_logs;
  let lines = [];
  let copied = null;
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (t) => { copied = t; } } }, configurable: true, writable: true });
  api.get_logs = async () => ({ ok: true, lines });
  const said = () => [...doc.querySelectorAll('.ui-toast')].map((t) => t.textContent).join(' ');
  search('log');
  assert.ok(shown().includes('logs'));
  assert.ok(await until(() => /^The last 0 lines/.test($('log-count').textContent)), 'it was not read');
  $('log-copy').click();
  assert.ok(await until(() => /Nothing was copied/.test(said())));
  assert.equal(copied, null);
  press($('s-search'), 'Escape');

  lines = ['2026-10-07 10:00:00.000 INFO     started'];
  search('log');
  assert.ok(await until(() => /started/.test($('log-view').textContent)));
  $('log-copy').click();
  assert.ok(await until(() => copied !== null));
  assert.equal(copied, lines[0]);
  assert.ok(await until(() => /Logs copied/.test(said())));
  press($('s-search'), 'Escape');
  api.get_logs = orig;
});

test('Ctrl+F goes to the search box', () => {
  $('tab-logs').focus();
  press(doc.activeElement, 'f', { ctrlKey: true });
  assert.equal(doc.activeElement.id, 's-search');
});

test('every setting the page had is still in it, once', () => {
  for (const id of ['g-hotkey', 'g-hotkey-record', 'g-hotkey-copilot', 'g-hotkey-reset', 'g-autostart', 'g-sticky', 'g-reply', 'g-theme', 'g-theme-grid',
    'g-personality', 'g-instructions', 'g-reasoning', 'g-mpc', 'g-history', 'chats-delete', 'qa-list', 'qa-add', 'qa-restore', 'docs-open', 'g-location', 'g-units',
    'g-fallback', 'g-fallback-model', 'g-idle', 'local-device', 'local-mpl', 'auto-refresh', 'refresh-all', 'add-form', 'key-list', 'keys-store', 'model-list',
    'rt-install', 'rt-recheck', 'search-form', 'log-view', 'log-level', 'log-diagnostics', 'log-copy', 'log-open', 'log-open-config', 'about-check', 'ext-cards']) {
    assert.equal(doc.querySelectorAll(`#${id}`).length, 1, id);
  }
  // Text fields outside the form still belong to it, so Enter and Save changes reach them.
  for (const id of ['g-hotkey', 'g-personality', 'g-instructions', 'g-mpc', 'g-location', 'g-idle', 'local-mpl', 'g-fallback-model']) {
    assert.equal($(id).getAttribute('form'), 'general-form', id);
  }
});
