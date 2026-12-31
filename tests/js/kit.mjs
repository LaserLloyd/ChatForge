// The libraries and the kit parts a page loads before chat.js, evaluated into a jsdom window.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const UI = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'chatforge', 'web', 'static', 'ui-theme');

/** `bare` leaves out the kit's own toasts and dialogs: the popup then uses its fallbacks, which
 *  the tests read. */
export function loadKit(win, { bare = true } = {}) {
  for (const file of ['vendor/marked/marked.umd.js', 'vendor/dompurify/purify.min.js', 'ui-components.js',
    'parts/ui-thinking.js', 'parts/ui-markdown.js', 'parts/ui-layers.js', 'parts/ui-menus.js', 'parts/ui-files.js', 'parts/ui-composer.js']) win.eval(readFileSync(join(UI, file), 'utf8'));
  // jsdom has no media queries: a desk with a mouse.
  win.matchMedia ??= (media) => ({ media, matches: false, addEventListener() {}, removeEventListener() {} });
  if (bare) for (const name of ['toast', 'confirm', 'alert', 'prompt']) win.UIComponents[name] = undefined;
}
