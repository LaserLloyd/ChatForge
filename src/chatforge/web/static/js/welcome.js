// The empty chat's example prompts and its hint line (chat.js renderEmpty puts them up).
//
// The examples follow what is set up: a small model on this PC gets things it does well; a
// bigger or a cloud model also gets a document, the web and a file, as far as the tools for
// them are switched on. A click fills the message box and never sends.
import { el, railIcon } from './util.js?v=13';

const ICON = {
  write: ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4'],
  explain: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.2.9 1.9h5.2c0-.7.3-1.4.9-1.9A6 6 0 0 0 12 3z'],
  sum: ['M6 3h12v18H6z', 'M9 7h6', 'M9 12h.01', 'M12 12h.01', 'M15 12h.01', 'M9 16h.01', 'M12 16h.01', 'M15 16h.01'],
  doc: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z', 'M14 3v5h5', 'M9 13h6', 'M9 17h4'],
  web: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
  file: ['M20 11.5l-7.6 7.6a4.6 4.6 0 0 1-6.5-6.5l7.9-7.9a3.1 3.1 0 0 1 4.4 4.4l-7.8 7.8a1.55 1.55 0 0 1-2.2-2.2L15.4 7.5'],
};

const WRITE = { icon: 'write', label: 'Write a thank-you note', text: 'Write a short, warm thank-you note to a neighbour who watered my plants while I was away.' };
const EXPLAIN = { icon: 'explain', label: 'Explain a heat pump', text: 'Explain in simple words how a heat pump warms a house.' };
const SUM = { icon: 'sum', label: 'Work out a discount', text: 'A jacket costs 85 and is 30% off. What do I pay, and how much do I save?' };
const DOC = { icon: 'doc', label: 'Make a Word document', tool: 'create_document', text: 'Make a packing list for a weekend by the sea and save it as a Word document.' };
const WEB = { icon: 'web', label: 'Look up the news', tool: 'web_search', text: 'Search the web for this week’s most important science news and sum it up in five points.' };
const FILE = { icon: 'file', label: 'Sum up a file', needsFile: true, text: 'Sum up the attached file in five short points.' };

/** A model on this PC counts as small unless its name says 7B or more. */
export function isSmallLocal(provider, model) {
  if (!provider || provider.kind !== 'ovms') return false;
  const size = /(\d+(?:\.\d+)?)b(?![a-z])/i.exec(String(model || '').split('/').pop());
  return !size || Number(size[1]) < 7;
}

/** The three or four examples for `provider`/`model` with the switched-on `tools`. */
export function examplesFor({ provider, model, tools = [] }) {
  if (isSmallLocal(provider, model)) return [WRITE, EXPLAIN, SUM];
  const rich = [DOC, WEB, FILE].filter((e) => !e.tool || tools.includes(e.tool));
  return [WRITE, ...rich, EXPLAIN, SUM].slice(0, 4);
}

/** The buttons; `onPick(example)` fills the message box. */
export function exampleButtons(examples, onPick) {
  return el('div', { class: 'examples', role: 'group', 'aria-label': 'Examples to try' }, examples.map((e) => {
    const b = el('button', { class: 'example', type: 'button', title: e.text, dataset: { example: e.icon } }, [
      railIcon(ICON[e.icon]), el('span', { class: 'example-label', text: e.label }),
    ]);
    b.addEventListener('click', () => onPick(e));
    return b;
  }));
}

/** What to call the configured hotkey in a sentence. */
export function hotkeyName(hotkey) {
  const text = String(hotkey || '').trim();
  return text.toLowerCase() === 'copilot' ? 'The Copilot key' : text;
}

/** "Ctrl+Alt+C opens ChatForge from any app. It waits next to the clock, behind the ^ arrow." */
export function hintLine(hotkey, { windows = /Windows/i.test(navigator.userAgent) } = {}) {
  const name = hotkeyName(hotkey);
  const where = windows ? 'next to the clock, behind the ^ arrow' : 'in the system tray';
  const copilot = name.startsWith('The ');
  return el('p', { class: 'empty-hint' }, name
    ? [copilot ? name : el('kbd', { text: name }), ` opens ChatForge from any app. It waits ${where}.`]
    : [`ChatForge waits ${where}.`]);
}

/** Shown once, in the place of the set-up card, when the set-up has finished. */
export function readyCard(examples, onPick) {
  return el('section', { class: 'setup-card ready-card', 'aria-label': 'Local AI is ready' }, [
    el('h2', { class: 'sc-title', text: 'All set: your local AI is ready' }),
    el('p', { class: 'sc-body', text: 'It runs on this PC, so your chats stay here. The first answer can take a minute while the AI starts up. Try one of these, or type your own question below.' }),
    exampleButtons(examples, onPick),
  ]);
}
