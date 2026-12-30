// The libraries and the kit parts a page loads before chat.js, evaluated into a jsdom window.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const UI = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'chatforge', 'web', 'static', 'ui-theme');

/** `bare` leaves out the kit's own toasts and dialogs: the popup then uses its fallbacks, which
 *  the tests read. */
export function loadKit(win, { bare = true } = {}) {
  for (const file of ['vendor/marked/marked.umd.js', 'vendor/dompurify/purify.min.js', 'ui-components.js',
    'parts/ui-thinking.js', 'parts/ui-markdown.js']) win.eval(readFileSync(join(UI, file), 'utf8'));
  if (bare) for (const name of ['toast', 'confirm', 'alert', 'prompt']) win.UIComponents[name] = undefined;
}
