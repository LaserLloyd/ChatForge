// The message box: ThemeForge's part `composer` (ui-theme/parts/ui-composer.js) on the elements
// index.html has for it, so #input, #send, #stop, #attach and #quick are there before any script runs.
//
// The part owns the keys (input methods too), the height, Send and Stop in one place, the row of
// files and the menu for "/". This module says how ChatForge wants it; chat.js decides what
// attaching, sending and stopping do. Around the box, in #composer, stay the app's own lines: files
// that could not be attached, the note about pictures, the quick actions' menu and the foot. The
// picked quick action stands in the box, over the text.
import { railIcon, composing } from './util.js?v=14';

const BOLT = ['M13 2.5L4.5 13.5h6.5l-1 8 8.5-11h-6.5z'];

/** Quick actions with a word that starts with what was typed after "/". Not "contains": a path like
 *  /etc/hosts must stay a path. Japanese and Chinese put no blank between words, so there any place counts. */
const starting = (actions, typed) => actions.filter(({ label }) => (/[^\u0000-\u024f]/.test(typed)
  ? label.includes(typed)
  : label.toLowerCase().split(/[\s-]+/).some((w) => w.startsWith(typed.toLowerCase()))));

/**
 * host       where the box stands; its first child is the same box as index.html draws it
 * use        { field, attach, send, stop }: its elements; start: what stands after the paperclip
 * over       the app's own line between the files and the text
 * files      { choose, send, chip, onRemove, onChange, onRefused, maxFiles, maxSize }
 * limit()    the most characters a message may have
 * actions()  the quick actions for "/"; onAction(action)
 * onSend({ text, files }), onStop(), onBusy(), onUp(), onInput(), onLongText({ attach })
 */
export function createMessageBox({ host, use, start, over, files, limit, actions, onAction, onSend, ...on }) {
  const inPage = host.firstElementChild;
  const nowhere = document.createElement('div');   // the app's overlay takes the drops, on the whole window
  nowhere.hidden = true;
  host.after(nowhere);
  const box = window.UIComponents.composer(host, {
    ...on, use, start, enter: 'send', layout: 'grow', drafts: false, placeholder: use.field.placeholder,
    titles: { attach: use.attach.title, send: use.send.title, stop: use.stop.title },
    // Not while a file is still being read, and not over the limit.
    canSend: ({ text, files: list }) => text.length <= limit() && list.every((f) => f.state === 'done'),
    longText: limit,
    files: { ...files, zone: nowhere, paste: null, failed: () => false },   // chat.js hears every paste in the window
    menus: {
      '/': {
        label: 'Quick actions',
        items: (typed) => starting(actions(), typed).map((a) => ({
          label: a.label, hint: a.hint, picture: () => railIcon(BOLT), run: () => onAction(a),
        })),
      },
    },
    onSend: (message) => { onSend({ text: message.text, files: Array.from(message.files, (f) => f.result) }); },
  });
  inPage.remove();
  box.node.querySelector('.ui-composer__row').before(over);
  const list = box.node.querySelector('.ui-composer__tray');
  list.id = 'attach-list';
  list.classList.add('attach-list');
  list.setAttribute('aria-label', 'Attached files');
  // Alt and Enter sends too.
  box.field.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || composing(e)) return;
    e.preventDefault();
    if (box.busy) on.onBusy(); else box.send();
  });
  return box;
}
