// "Past chats": a panel over the conversation with the chats that were put away.
//
//   createHistoryPanel({ api, onOpen, docCard, toast, announce, confirm, openSettings, behind })
//     onOpen(id)   continues a chat (chat.js, which owns the conversation on screen);
//                  resolves to true when it is there
//     behind       the elements under the panel: inert while it is open
//
// The panel's frame is in index.html (#history and its parts); the rows are built here from
// the bridge's list_chats. The list belongs to the app: it is read again on every opening and
// on `chats.changed`, and a search is answered there too. Plain DOM through el(); the titles
// and the text in it are the user's (and a model's), so they are only ever set as text.
import { el, railIcon, RAIL_ICONS, composing } from './util.js?v=14';

const $ = (id) => document.getElementById(id);
const SEARCH_WAIT_MS = 160;
const MORE = ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'];

/** "14:02" today, "Yesterday", "12 Dec", "12 Dec 2025". */
export function whenText(ts, now = new Date()) {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.round((day(now) - day(d)) / 86400000);
  if (days === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}

function count(n, one, many) { return `${n.toLocaleString()} ${n === 1 ? one : many}`; }

export function problemText(r, fallback) {
  const e = (r && r.error) || {};
  return [e.message || fallback, e.hint].filter(Boolean).join(' ');
}

export function createHistoryPanel({ api, onOpen, docCard, toast, announce, confirm, openSettings, behind = [] }) {
  const panel = $('history');
  const search = $('history-search');
  const list = $('history-list');
  const status = $('history-status');
  const note = $('history-note');
  const foot = $('history-foot');
  let isOpen = false;
  let opener = null;       // what had the focus before: it gets it back
  let data = null;         // the last list_chats reply
  let asked = 0;           // only the newest question's answer is shown
  let searchTimer = 0;
  let expanded = null;     // the chat whose buttons are shown
  let editing = null;      // ...and the one being renamed
  let stale = false;       // the list changed while a name was being typed
  let busy = false;        // a chat is being opened or deleted
  const saved = new Map(); // id -> the document "Save as file" made, while the panel is open

  // ------------------------------------------------------------- the list ----

  async function load() {
    const mine = ++asked;
    const query = search.value.trim();
    const r = await api.call('list_chats', query);
    if (mine !== asked || !isOpen) return;
    if (editing) { stale = true; return; }
    if (!r || !r.ok) {
      data = null;
      list.replaceChildren();
      note.hidden = foot.hidden = true;
      status.textContent = problemText(r, 'The past chats could not be read.');
      return;
    }
    data = r;
    render(query);
  }

  /** Which control has the focus, so that a new list can give it back. */
  function focusMark() {
    const row = document.activeElement && document.activeElement.closest('.history-row');
    if (!row || !list.contains(row)) return null;
    return { id: row.dataset.id, act: document.activeElement.dataset.act, at: [...list.children].indexOf(row) };
  }

  function giveFocus(mark) {
    if (!mark) return;
    const rows = [...list.children];
    const row = rows.find((n) => n.dataset.id === mark.id);
    const same = row && [...row.querySelectorAll('[data-act]')].find((b) => b.dataset.act === mark.act && !b.closest('[hidden]'));
    const next = rows[Math.min(mark.at, rows.length - 1)];
    (same || (row || next)?.querySelector('[data-act="open"]') || search).focus();
  }

  function render(query = search.value.trim()) {
    const mark = focusMark();
    const top = list.scrollTop;
    const chats = data.chats || [];
    list.replaceChildren(...chats.map(row));
    list.hidden = !chats.length;
    list.scrollTop = top;
    if (chats.length) status.textContent = query ? `${count(chats.length, 'chat', 'chats')} found` : count(chats.length, 'chat', 'chats');
    else if (query) status.textContent = `No past chat has “${query}” in it. Try fewer or other words.`;
    else if (data.enabled) status.textContent = 'No past chats yet. When you press Clear chat, the chat goes here, and you can come back to it any time.';
    else status.textContent = 'No past chats.';
    status.dataset.empty = String(!chats.length);

    note.hidden = !!data.enabled;
    if (!data.enabled) {
      const why = data.off_reason === 'not_saved'
        ? 'Chats are not saved on this PC (persist_conversation in config.toml), so a chat you clear is gone.'
        : 'Past chats are turned off: a chat you clear is not kept.';
      const kids = [el('span', { text: `${why}${data.total ? ' The ones below stay until you delete them.' : ''} ` })];
      if (data.off_reason !== 'not_saved') {
        const b = el('button', { class: 'link-btn', type: 'button', text: 'Change this in Settings' });
        b.addEventListener('click', () => openSettings('chat'));
        kids.push(b);
      }
      note.replaceChildren(...kids);
    }
    const lines = [];
    if (data.total) lines.push(`Kept on this PC only. The newest ${Number(data.limit || 0).toLocaleString()} chats are kept${data.limit_mb ? `, up to ${data.limit_mb} MB` : ''}.`);
    if (data.unreadable) lines.push(`${count(data.unreadable, 'chat', 'chats')} could not be read; ${data.unreadable === 1 ? 'its file was' : 'their files were'} left alone.`);
    foot.textContent = lines.join(' ');
    foot.hidden = !lines.length;
    giveFocus(mark);
  }

  function button(act, text, label, fn, cls = '') {
    const b = el('button', { class: `ui-btn ui-btn--ghost ui-btn--sm ${cls}`.trim(), type: 'button', 'aria-label': label, text, dataset: { act } });
    b.addEventListener('click', fn);
    return b;
  }

  function row(chat) {
    const title = String(chat.title || '');
    const acts = `history-acts-${chat.id}`;
    const shown = expanded === chat.id;
    const open = el('button', { class: 'history-open', type: 'button', dataset: { act: 'open' }, title }, [
      el('span', { class: 'history-name', dir: 'auto', text: title }),
      el('span', { class: 'history-meta' }, [
        chat.open ? el('span', { class: 'history-now', text: 'Open now' }) : null,
        el('span', { text: [whenText(chat.updated), count(chat.messages || 0, 'message', 'messages')].filter(Boolean).join(' · ') }),
      ]),
      chat.snippet ? el('span', { class: 'history-snippet', dir: 'auto', text: chat.snippet }) : null,
    ]);
    open.addEventListener('click', () => openChat(chat));
    const more = el('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon history-more', type: 'button', dataset: { act: 'more' },
      'aria-expanded': String(shown), 'aria-controls': acts, 'aria-label': `Rename, save or delete “${title}”`, title: 'Rename, save or delete' }, [railIcon(MORE)]);
    more.addEventListener('click', () => { expanded = shown ? null : chat.id; render(); });
    const doc = saved.get(chat.id);
    return el('li', { class: 'history-row', dataset: { id: chat.id } }, [
      editing === chat.id ? renameForm(chat) : el('div', { class: 'history-line' }, [open, more]),
      el('div', { class: 'history-acts', id: acts, ...(shown && editing !== chat.id ? {} : { hidden: '' }) }, [
        button('rename', 'Rename', `Rename “${title}”`, () => {
          editing = chat.id;
          render();
          const box = list.querySelector('.history-rename input');
          if (box) { box.focus(); box.select(); }
        }),
        button('export', 'Save as file', `Save “${title}” as a file`, (e) => exportChat(chat, e.currentTarget)),
        chat.open ? null : button('delete', 'Delete', `Delete “${title}”`, () => deleteChat(chat), 'history-delete'),
      ]),
      shown && doc && editing !== chat.id ? docCard(doc) : null,
    ]);
  }

  // -------------------------------------------------------------- actions ----

  /** One thing at a time: a second click on a slow disk must not open two chats. */
  async function alone(work) {
    if (busy) return;
    busy = true;
    panel.setAttribute('aria-busy', 'true');
    try { await work(); } finally { busy = false; panel.removeAttribute('aria-busy'); }
  }

  function openChat(chat) {
    if (chat.open) { close(); return undefined; }
    return alone(async () => {
      if (await onOpen(chat.id)) { close({ focus: false }); $('input').focus(); announce(`Chat opened: ${chat.title}`); } else await load();
    });
  }

  function deleteChat(chat) {
    return alone(async () => {
      const yes = await confirm({ title: 'Delete this chat?', message: `“${chat.title}” will be deleted from this PC. This cannot be undone.`,
        confirmLabel: 'Delete', cancelLabel: 'Keep it', danger: true });
      if (!yes) return;
      const r = await api.call('delete_chat', chat.id);
      if (!r || !r.ok) toast(problemText(r, 'The chat could not be deleted.'), { timeout: 6000 });
      else { expanded = null; saved.delete(chat.id); announce('Chat deleted'); }
      await load();
    });
  }

  async function exportChat(chat, b) {
    if (b.disabled) return;
    b.disabled = true;
    const r = await api.call('export_chat', chat.id);
    b.disabled = false;
    if (!r || !r.ok) { toast(problemText(r, 'The chat could not be saved as a file.'), { timeout: 6000 }); b.focus(); return; }
    saved.set(chat.id, r.document);
    b.focus();
    render();
    announce(`Saved as ${r.document.name} in your documents folder`);
  }

  function renameForm(chat) {
    const input = el('input', { class: 'ui-input', type: 'text', maxlength: '200', dir: 'auto', 'aria-label': 'New name', value: chat.title, dataset: { act: 'name' } });
    const done = (r) => {
      editing = null;
      if (r) {
        if (r.ok) { chat.title = r.title; announce(`Renamed to ${r.title}`); } else toast(problemText(r, 'The new name could not be saved.'), { timeout: 6000 });
      }
      render();
      giveFocus({ id: chat.id, act: 'rename', at: 0 });
      if (stale) { stale = false; load(); }
    };
    const form = el('form', { class: 'history-rename' }, [
      input,
      el('button', { class: 'ui-btn ui-btn--sm ui-btn--primary', type: 'submit', text: 'Save' }),
      button('cancel', 'Cancel', 'Cancel renaming', () => done(null)),
    ]);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (input.readOnly) return;
      input.readOnly = true;
      done(await api.call('rename_chat', chat.id, input.value));
    });
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !composing(e)) { e.preventDefault(); e.stopPropagation(); done(null); }
    });
    return form;
  }

  // ------------------------------------------------------- open and close ----

  function show() {
    if (isOpen) { search.focus(); return; }
    isOpen = true;
    opener = document.activeElement;
    search.value = '';
    expanded = editing = null;
    status.textContent = 'Reading your past chats…';
    status.dataset.empty = 'true';
    list.replaceChildren();
    note.hidden = foot.hidden = true;
    panel.hidden = false;
    for (const n of behind) n.toggleAttribute('inert', true);
    search.focus();
    load();
  }

  /** `focus` false: the caller puts the focus where it belongs. */
  function close({ focus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    asked += 1;
    clearTimeout(searchTimer);
    saved.clear();
    panel.hidden = true;
    list.replaceChildren();
    for (const n of behind) n.toggleAttribute('inert', false);
    if (focus && opener && opener.isConnected && opener !== document.body) opener.focus();
    opener = null;
  }

  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    expanded = null;
    searchTimer = setTimeout(load, SEARCH_WAIT_MS);
  });
  $('history-back').addEventListener('click', () => close());
  // Up and Down go through the chats, as in a menu; Tab still reaches every button.
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (composing(e) || e.target.closest('.history-rename')) return;
    const rows = [...list.children];
    const at = rows.findIndex((n) => n.contains(e.target));
    if (at < 0 && e.target !== search) return;
    const to = at + (e.key === 'ArrowDown' ? 1 : -1);
    if (at < 0 && to < 0) return;
    e.preventDefault();
    (to < 0 ? search : rows[Math.min(to, rows.length - 1)]?.querySelector('[data-act]'))?.focus();
  });

  return {
    show,
    close,
    get isOpen() { return isOpen; },
    /** The list may have changed (`chats.changed`). */
    refresh() { if (isOpen) load(); },
    focus() { search.focus(); },
  };
}
