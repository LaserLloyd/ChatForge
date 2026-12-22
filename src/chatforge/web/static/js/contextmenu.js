// The right-click menu of both windows (WebView2's own is switched off in the app, and it is a
// browser's: Back, Save as, Inspect). Cut, Copy, Paste, Select all, and Copy link on a link.
// Also on the Menu key and Shift+F10. A page that shows its own menu calls preventDefault.
import { el } from './util.js?v=13';

const TEXT_TYPES = new Set(['text', 'search', 'url', 'email', 'tel', 'password', 'number', '']);

function fieldOf(target) {
  const node = target && target.closest ? target.closest('input, textarea, [contenteditable="true"]') : null;
  if (!node) return null;
  if (node.tagName === 'INPUT' && !TEXT_TYPES.has((node.getAttribute('type') || '').toLowerCase())) return null;
  return node;
}

function selectionIn(field) {
  if (!field || field.isContentEditable) return String(window.getSelection() || '');
  try {
    if (field.selectionStart == null) return '';   // type=number has no selection to read
    return field.value.slice(field.selectionStart, field.selectionEnd);
  } catch { return ''; }
}

/** What belongs in the menu at `target`: `[{id, label, keys, enabled}]`. */
export function menuFor(target) {
  const field = fieldOf(target);
  const link = !field && target && target.closest ? target.closest('a[href]') : null;
  const selected = selectionIn(field);
  const items = [];
  if (field) {
    const secret = field.type === 'password';   // a hidden key is not for the clipboard
    const fixed = field.readOnly || field.disabled;
    items.push({ id: 'cut', label: 'Cut', keys: 'Ctrl+X', enabled: !!selected && !secret && !fixed });
    items.push({ id: 'copy', label: 'Copy', keys: 'Ctrl+C', enabled: !!selected && !secret });
    items.push({ id: 'paste', label: 'Paste', keys: 'Ctrl+V', enabled: !fixed });
    items.push({ id: 'all', label: 'Select all', keys: 'Ctrl+A', enabled: field.isContentEditable || !!field.value });
    return items;
  }
  if (link && /^(https?:|mailto:)/i.test(link.getAttribute('href') || '')) items.push({ id: 'link', label: 'Copy link', keys: '', enabled: true });
  if (selected) items.push({ id: 'copy', label: 'Copy', keys: 'Ctrl+C', enabled: true });
  const block = target && target.closest ? target.closest('[data-select-all], .bubble, pre, .log-view') : null;
  if (block) items.push({ id: 'all', label: 'Select all', keys: '', enabled: true });
  return items;
}

/**
 * @param {{call: Function}} opts.api
 * @param {Function} opts.toast      (message) => void
 * @param {Function} opts.copyText   (text) => Promise<boolean>
 */
export function initContextMenu({ api, toast, copyText }) {
  let menu = null;
  let back = null;   // puts the focus and the selection back as they were

  function close({ restore = true } = {}) {
    if (!menu) return;
    menu.remove();
    menu = null;
    const undo = back;
    back = null;
    if (restore && undo) undo();
  }

  function remember(field) {
    const focus = field || document.activeElement;
    let at = null;
    if (field && !field.isContentEditable) { try { at = [field.selectionStart, field.selectionEnd]; } catch { at = null; } }
    const sel = window.getSelection();
    const range = !field && sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    return () => {
      if (focus && focus.isConnected && focus.focus) focus.focus({ preventScroll: true });
      if (at && at[0] != null) { try { field.setSelectionRange(at[0], at[1]); } catch { /* type=number */ } }
      if (range) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(range); }
    };
  }

  async function run(id, target) {
    const field = fieldOf(target);
    close();
    if (id === 'link') {
      const href = target.closest('a[href]').getAttribute('href').replace(/^mailto:/i, '');
      toast((await copyText(href)) ? 'Link copied.' : 'The link could not be copied.');
    } else if (id === 'copy' || id === 'cut') {
      const text = selectionIn(field);
      // The browser's own command keeps the formatting (and, for Cut, Undo).
      let done = false;
      try { done = document.execCommand(id); } catch { done = false; }
      if (!done && id === 'copy') done = await copyText(text);
      if (!done) toast(`Press ${id === 'cut' ? 'Ctrl+X' : 'Ctrl+C'} instead.`);
    } else if (id === 'paste') {
      const res = await api.call('clipboard_text');
      if (!res || !res.ok) {
        const e = (res && res.error) || {};
        toast([e.message || 'That could not be pasted.', e.hint].filter(Boolean).join(' '));
        return;
      }
      field.focus({ preventScroll: true });
      const one = field.tagName === 'INPUT' ? res.text.replace(/[\r\n]+/g, ' ').trim() : res.text.replace(/\r\n?/g, '\n');
      let done = false;
      try { done = document.execCommand('insertText', false, one); } catch { done = false; }
      if (!done && !field.isContentEditable) {
        try { field.setRangeText(one, field.selectionStart, field.selectionEnd, 'end'); } catch { field.value += one; }
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (id === 'all') {
      if (field && !field.isContentEditable) { field.focus({ preventScroll: true }); field.select(); return; }
      const block = field || target.closest('[data-select-all], .bubble, pre, .log-view');
      const range = document.createRange();
      range.selectNodeContents(block);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
    }
  }

  function open(target, x, y) {
    const items = menuFor(target);
    if (!items.length) return false;
    close({ restore: false });
    back = remember(fieldOf(target));
    menu = el('div', { class: 'ctx-menu', role: 'menu', 'aria-label': 'Edit' }, items.map((i) => {
      const b = el('button', { type: 'button', role: 'menuitem', class: 'ctx-item', tabindex: '-1', dataset: { action: i.id } }, [
        el('span', { text: i.label }), i.keys ? el('span', { class: 'ctx-keys', 'aria-hidden': 'true', text: i.keys }) : null,
      ]);
      b.disabled = !i.enabled;
      b.addEventListener('mousedown', (e) => e.preventDefault());   // keep the selection
      b.addEventListener('click', () => run(i.id, target));
      return b;
    }));
    menu.addEventListener('contextmenu', (e) => e.preventDefault());
    menu.addEventListener('keydown', onKey);
    document.body.append(menu);
    const box = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - box.width - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - box.height - 4))}px`;
    const first = menu.querySelector('.ctx-item:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
    return true;
  }

  function onKey(e) {
    const items = [...menu.querySelectorAll('.ctx-item:not(:disabled)')];
    const i = items.indexOf(document.activeElement);
    const go = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (go != null) { e.preventDefault(); items[(go + items.length) % items.length].focus(); }
    if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); }
  }

  document.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    let { clientX: x, clientY: y } = e;
    if (e.button !== 2 || (!x && !y)) {   // the Menu key or Shift+F10: at the element, not the pointer
      const r = e.target.getBoundingClientRect();
      x = r.left + 12;
      y = Math.min(r.bottom, window.innerHeight - 8);
    }
    open(e.target, x, y);
  });
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) close({ restore: false }); }, true);
  window.addEventListener('blur', () => close({ restore: false }));
  window.addEventListener('resize', () => close({ restore: false }));
  document.addEventListener('scroll', () => close({ restore: false }), true);
  return { open, close, get isOpen() { return !!menu; } };
}
