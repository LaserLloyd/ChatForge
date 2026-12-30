// The reply's text: ThemeForge's `markdown` part with the options markdown.js gives it, driven as
// chat.js drives it (the libraries and parts the page loads, in a jsdom window).
//
//   node --test tests/js
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { loadKit } from './kit.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const STATIC = join(HERE, '..', '..', 'src', 'chatforge', 'web', 'static');
const fixture = (name) => readFileSync(join(HERE, 'fixtures', name), 'utf8');
const { JSDOM } = createRequire(import.meta.url)('jsdom');

const win = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://127.0.0.1:8765/', runScripts: 'outside-only', pretendToBeVisual: true,
}).window;
loadKit(win);
after(() => win.close());

const { prepare, replyOptions, textMode } = await import(pathToFileURL(join(STATIC, 'js', 'markdown.js')).href);

/** A finished reply in the page, as chat.js makes one. */
function reply(text, chat = {}, extra = {}) {
  const el = win.document.createElement('div');
  win.document.body.append(el);
  const writer = win.UIComponents.markdown(el, replyOptions(chat));
  writer.set(prepare(text), false, extra);
  return el;
}

test('a GFM table is a table that scrolls and sorts, with a grip on each heading', () => {
  const table = reply(fixture('showcase.md')).querySelector('.ui-table-wrap > table');
  assert.ok(table, 'no <table> in its wrapper');
  assert.equal(table.querySelectorAll('thead th').length, 4);
  assert.equal(table.querySelectorAll('tbody tr').length, 2);
  const sorted = reply('| name | price |\n|---|---|\n| pear | $1,200 |\n| apple | 95 |\n| fig |  |').querySelector('table');
  const th = sorted.tHead.rows[0].cells[1];
  assert.ok(th.querySelector('.ui-md-grip'), 'no resize grip');
  const col = () => Array.from(sorted.tBodies[0].rows).map((r) => r.cells[1].textContent.trim());
  th.querySelector('.ui-table__sort').click();
  assert.deepEqual(col(), ['95', '$1,200', ''], 'ascending, blanks last');
  th.querySelector('.ui-table__sort').click();
  assert.deepEqual(col(), ['$1,200', '95', ''], 'descending, blanks last');
});

test('fenced code has its bar with the language, Wrap and Copy', () => {
  const block = reply(fixture('showcase.md')).querySelector('figure.ui-codeblock');
  assert.ok(block, 'no code block');
  assert.match(block.querySelector('.ui-codeblock__bar').textContent, /python/);
  assert.equal(block.querySelectorAll('.ui-codeblock__bar button').length, 2);
  assert.ok(block.querySelector('pre > code'), 'code is not inside <pre>');
});

test('prose blocks (text, markdown, untagged) start wrapped, code does not', () => {
  const para = 'A corrected paragraph that is long enough to need wrapping in a 420 pixel popup.';
  const block = (lang, body) => reply(`\`\`\`${lang}\n${body}\n\`\`\``).querySelector('figure.ui-codeblock');
  for (const lang of ['text', 'markdown', 'md', 'TXT', '']) {
    assert.ok(block(lang, para).hasAttribute('data-md-wrap'), `${lang || 'untagged'} should start wrapped`);
    assert.equal(block(lang, para).querySelector('pre').textContent.trimEnd(), para);
  }
  assert.equal(block('python', 'print(1)').hasAttribute('data-md-wrap'), false);
});

test('footnotes and callouts', () => {
  const el = reply(fixture('showcase.md'));
  assert.equal(el.querySelector('sup .ui-md-foot').textContent, '1');
  assert.match(el.querySelector('.ui-md-feet li').textContent, /The footnote text\./);
  assert.doesNotMatch(el.textContent, /\[\^1\]/, 'raw footnote syntax leaked');
  assert.match(el.querySelector('.ui-callout').textContent, /Warning.*cached/s);
});

test('HTML in a reply is shown as text, and nothing in it runs or loads', () => {
  const el = reply(fixture('hostile.md'));
  assert.equal(el.querySelectorAll('script, img, video, iframe').length, 0);
  assert.equal(el.querySelectorAll('[onerror], [onclick], [onload]').length, 0);
  assert.match(el.textContent, /<script>/);
  assert.equal(el.querySelectorAll('a[href^="javascript" i]').length, 0);
  assert.equal(win.__pwned, undefined);
  const tags = reply('use a <b onclick="x()">bold</b> tag and <iframe src="//e"></iframe>');
  assert.equal(tags.querySelectorAll('iframe, b, [onclick]').length, 0);
});

test('links: web ones open outside, other addresses and local paths are words only', () => {
  const a = reply('[docs](https://example.com/docs)').querySelector('a[href]');
  assert.equal(a.getAttribute('target'), '_blank');
  assert.match(a.getAttribute('rel'), /noopener noreferrer/);
  for (const src of ['[x](//evil.example/p)', '[x](data:text/html;base64,PHNjcmlwdD4=)', '[x](javascript:alert(1))', '[x](/home/me/file.txt)']) {
    assert.equal(reply(src).querySelectorAll('a[href]').length, 0, src);
  }
  assert.equal(reply('see /etc/passwd or `~/notes.md`').querySelectorAll('a').length, 0);
});

test('a picture is a link: nothing is loaded from a reply', () => {
  const el = reply('![inline](https://example.com/a.png)');
  assert.equal(el.querySelectorAll('img, video').length, 0);
  assert.equal(el.querySelector('a[href]').getAttribute('href'), 'https://example.com/a.png');
});

test('[[doc:...]] and its kin show their name as text', () => {
  for (const [src, shown] of [['see [[doc:report.pdf]] here', 'see report.pdf here'],
    ['[[doc:abc123|Quarterly report.pdf]]', 'Quarterly report.pdf'],
    ['[[media:/media/a.png|a picture]]', 'a picture']]) {
    const el = reply(src);
    assert.equal(el.querySelectorAll('a, img').length, 0, src);
    assert.equal(el.textContent.trim(), shown, src);
  }
});

test('citation marks go, and half-block drawings keep their lines', () => {
  const U = String.fromCharCode;
  assert.equal(prepare(`x${U(0xe200)}cite${U(0xe202)}turn0${U(0xe201)}y`), 'xy');
  const art = '▀▀▀▀ ▄▄▄▄\n████ ▀▀▀▀\n▄▄▄▄ ████';
  assert.equal(reply(art).querySelector('pre code').textContent.trimEnd(), art);
});

test('a reply cut mid-table or mid-fence still draws, piece by piece', () => {
  const partial = fixture('partial.md');
  const el = reply(partial);
  assert.ok(el.querySelector('pre'), 'the unfinished fence should still be code');
  assert.match(el.textContent, /const x = \[1, 2,/);
  const doc = fixture('showcase.md');
  const live = win.document.createElement('div');
  const writer = win.UIComponents.markdown(live, replyOptions());
  for (let i = 1; i < doc.length; i += 23) assert.doesNotThrow(() => writer.set(doc.slice(0, i), true), `prefix ${i}`);
});

test('standard colours speech and asides; role play and own rules on top', () => {
  const text = '*waves* "Hello there," she said (very quietly). 2d6';
  const std = reply(text);
  assert.ok(std.querySelector('.ui-md-speech'));
  assert.ok(std.querySelector('.ui-md-aside'));
  assert.equal(std.querySelector('.ui-md-action'), null);
  const role = reply(text, { text_style: 'roleplay' });
  assert.ok(role.querySelector('.ui-md-action'));
  assert.equal(role.querySelector('[data-ui-mode]').dataset.uiMode, 'roleplay');
  const rules = '[{"name": "dice", "pattern": "\\\\d+d\\\\d+", "class": "dice"}]';
  for (const style of ['standard', 'roleplay']) {
    assert.equal(reply(text, { text_style: style, text_rules: rules }).querySelector('.dice').textContent, '2d6', style);
  }
  assert.equal(win.UIComponents.markdown.check(textMode({ text_rules: rules })).length, 0);
  assert.ok(reply(text, { text_rules: 'not json' }).querySelector('.ui-md-speech'), 'bad rules are left out');
});

test('reasoning has its box: closed, open or hidden, with its stored seconds', () => {
  const extra = { thinking: 'Let me see.', stats: { seconds: 12 } };
  const box = reply('Done.', {}, extra).querySelector('details.ui-think');
  assert.equal(box.open, false);
  assert.match(box.querySelector('summary').textContent, /Thought for 12/);
  assert.equal(reply('Done.', { show_reasoning: 'open' }, extra).querySelector('details.ui-think').open, true);
  assert.equal(reply('Done.', { show_reasoning: 'hidden' }, extra).querySelector('details.ui-think'), null);
});
