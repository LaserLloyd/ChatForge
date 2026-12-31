// The message box (js/message-box.js): ThemeForge's part `composer` as ChatForge wants it. What the
// popup does with it is in chat.test.mjs; here the options that are this app's own.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { loadKit } from './kit.mjs';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'chatforge', 'web');
const { JSDOM } = createRequire(import.meta.url)('jsdom');
const dom = new JSDOM(readFileSync(join(WEB, 'index.html'), 'utf8'), { url: 'http://127.0.0.1:8765/index.html', runScripts: 'outside-only', pretendToBeVisual: true });
const win = dom.window;
loadKit(win);
win.Element.prototype.scrollIntoView = function scrollIntoView() {};
Object.assign(win.HTMLElement.prototype, { showPopover() {}, hidePopover() {} });   // not in jsdom
Object.assign(globalThis, { window: win, document: win.document });
after(() => win.close());

const { createMessageBox } = await import(pathToFileURL(join(WEB, 'static', 'js', 'message-box.js')).href);
const $ = (id) => win.document.getElementById(id);
const sent = [];
const said = [];
let limit = 20;
const box = createMessageBox({
  host: $('composer-box'), use: { field: $('input'), attach: $('attach'), send: $('send'), stop: $('stop') }, start: $('quick'), over: $('action-bar'),
  files: { choose: () => said.push('dialog'), send: async (file) => ({ id: file.name }), chip: () => win.document.createElement('span') },
  limit: () => limit, actions: () => [{ id: 'p', label: 'Proof this' }, { id: 'n', label: 'News insight' }, { id: 'j', label: '文章を校正' }],
  onAction: (a) => said.push(a.id), onSend: (m) => sent.push(m), onStop: () => said.push('stop'), onBusy: () => said.push('busy'), onUp: () => said.push('up'),
});
const type = (text) => { box.focus(); $('input').value = text; $('input').setSelectionRange(text.length, text.length); $('input').dispatchEvent(new win.Event('input', { bubbles: true })); };
const press = (key, more) => { const e = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }); $('input').dispatchEvent(e); return e.defaultPrevented; };
const menu = () => ($('input').hasAttribute('aria-controls') ? [...win.document.querySelectorAll('.ui-composer__option')].map((n) => n.textContent) : []);

test('the elements of the page are the box, once', () => {
  assert.equal(win.document.querySelectorAll('.ui-composer').length, 1);
  assert.ok(box.node.contains($('input')) && box.node.contains($('attach-list')) && box.node.contains($('action-bar')));
  assert.equal($('send').title, 'Send (Enter)');
  $('attach').click();
  assert.deepEqual(said.splice(0), ['dialog']);
});

test('"/" offers the quick actions by the start of a word; a path stays text', () => {
  type('/'); assert.deepEqual(menu(), ['Proof this', 'News insight', '文章を校正']);
  type('/in'); assert.deepEqual(menu(), ['News insight']);
  type('/校'); assert.deepEqual(menu(), ['文章を校正']);
  type('/etc/hosts'); assert.deepEqual(menu(), []);
  type('see /pro'); assert.deepEqual(menu(), []);
  type('/pro'); press('Enter');
  assert.deepEqual([said.splice(0), box.text, sent.length], [['p'], '', 0]);
});

test('Enter sends, also with Alt; not with Shift, over the limit, while a word is written or a reply runs', () => {
  type('one'); press('Enter'); type('two'); press('Enter', { altKey: true });
  assert.deepEqual(sent.splice(0).map((m) => m.text), ['one', 'two']);
  type('three'); assert.equal(press('Enter', { shiftKey: true }), false);
  press('Enter', { isComposing: true }); press('Enter', { keyCode: 229 }); press('Enter', { keyCode: 229, altKey: true });
  box.busy = true; press('Enter'); press('Enter', { altKey: true }); assert.deepEqual(said.splice(0), ['busy', 'busy']); assert.equal($('send').hidden, true); box.busy = false;
  limit = 4; box.refresh(); press('Enter'); assert.equal($('send').disabled, true);
  assert.equal(sent.length, 0); assert.equal(box.text, 'three');
  limit = 20; box.refresh(); assert.equal($('send').disabled, false);
});
