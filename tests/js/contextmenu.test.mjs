// The right-click menu (contextmenu.js): what it offers where, Paste through the bridge, the
// keyboard, and the focus and selection it gives back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const JS = join(HERE, '..', '..', 'src', 'chatforge', 'web', 'static', 'js');
const { JSDOM } = createRequire(import.meta.url)('jsdom');

const win = new JSDOM(`<!doctype html><html><body>
  <textarea id="t">hello world</textarea><input id="k" type="password" value="sk-secret"><input id="c" type="checkbox">
  <div class="bubble" id="b">Read <a id="a" href="https://example.com/x">this</a> now</div><p id="p">plain</p>
</body></html>`, { url: 'http://127.0.0.1:8765/index.html', pretendToBeVisual: true }).window;
for (const [k, v] of Object.entries({ window: win, document: win.document, Event: win.Event })) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const $ = (id) => win.document.getElementById(id);
const { initContextMenu } = await import(pathToFileURL(join(JS, 'contextmenu.js')).href);

const said = [];
const copied = [];
let clip = { ok: true, text: 'one\r\ntwo' };
const menu = initContextMenu({
  api: { call: async (name) => { assert.equal(name, 'clipboard_text'); return clip; } },
  toast: (t) => said.push(t),
  copyText: async (t) => { copied.push(t); return true; },
});
const rightClick = (node, init = {}) => node.dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 20, clientY: 20, ...init }));
const items = () => [...win.document.querySelectorAll('.ctx-item')].map((b) => [b.dataset.action, !b.disabled]);
const item = (id) => win.document.querySelector(`.ctx-item[data-action="${id}"]`);
const key = (k) => win.document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const tick = () => new Promise((r) => setTimeout(r, 5));

test('in the message box: Cut and Copy need a selection, Paste and Select all do not', () => {
  $('t').setSelectionRange(0, 0);
  assert.equal(rightClick($('t')), false, 'the browser menu is not shown');
  assert.deepEqual(items(), [['cut', false], ['copy', false], ['paste', true], ['all', true]]);
  $('t').setSelectionRange(0, 5);
  rightClick($('t'));
  assert.deepEqual(items(), [['cut', true], ['copy', true], ['paste', true], ['all', true]]);
  menu.close();
});

test('a hidden key can be pasted but never copied out', () => {
  $('k').setSelectionRange(0, 9);
  rightClick($('k'));
  assert.deepEqual(items(), [['cut', false], ['copy', false], ['paste', true], ['all', true]]);
  menu.close();
});

test('Paste replaces the selection and tells the page', async () => {
  let heard = 0;
  $('t').addEventListener('input', () => { heard += 1; }, { once: true });
  $('t').value = 'hello world';
  $('t').setSelectionRange(0, 5);
  rightClick($('t'));
  item('paste').click();
  await tick();
  assert.equal($('t').value, 'one\ntwo world');
  assert.equal(heard, 1);
  assert.equal(win.document.activeElement, $('t'));
});

test('in a one-line field a pasted line break does not split the key', async () => {
  $('k').value = '';
  clip = { ok: true, text: 'sk-abc\r\n' };
  rightClick($('k'));
  item('paste').click();
  await tick();
  assert.equal($('k').value, 'sk-abc');
});

test('nothing to paste is said, with the way for pictures', async () => {
  clip = { ok: false, error: { message: 'There is no text to paste.', hint: 'For a picture press Ctrl+V.' } };
  rightClick($('t'));
  item('paste').click();
  await tick();
  assert.match(said.at(-1), /no text to paste.*Ctrl\+V/);
});

test('on a link: copy its address; elsewhere without a selection there is no menu', async () => {
  rightClick($('a'));
  assert.deepEqual(items().map(([id]) => id), ['link', 'all']);
  item('link').click();
  await tick();
  assert.deepEqual(copied, ['https://example.com/x']);
  assert.equal(rightClick($('p')), false);
  assert.equal(menu.isOpen, false);
  rightClick($('c'));
  assert.equal(menu.isOpen, false);
});

test('Select all in a reply selects that reply', () => {
  rightClick($('b'));
  item('all').click();
  assert.equal(String(win.getSelection()), $('b').textContent);
  rightClick($('b'));
  assert.deepEqual(items().map(([id]) => id), ['copy', 'all']);
  menu.close();
});

test('keyboard: the Menu key opens it, arrows move, Escape gives the focus and selection back', () => {
  $('t').value = 'hello world';
  $('t').focus();
  $('t').setSelectionRange(2, 4);
  let escaped = false;
  win.document.addEventListener('keydown', (e) => { if (e.key === 'Escape') escaped = true; });
  rightClick($('t'), { button: 0, clientX: 0, clientY: 0 });
  assert.equal(win.document.activeElement, item('cut'));
  key('ArrowDown');
  assert.equal(win.document.activeElement, item('copy'));
  key('End');
  assert.equal(win.document.activeElement, item('all'));
  key('ArrowDown');
  assert.equal(win.document.activeElement, item('cut'));
  key('Escape');
  assert.equal(menu.isOpen, false);
  assert.equal(escaped, false, 'the page would hide the popup');
  assert.equal(win.document.activeElement, $('t'));
  assert.deepEqual([$('t').selectionStart, $('t').selectionEnd], [2, 4]);
});
