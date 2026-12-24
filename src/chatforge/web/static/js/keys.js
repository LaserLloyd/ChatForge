// Settings > Keys: every API key in one list, with what it is for, whether it works, and the
// buttons to set, replace, test and remove it. A key is never shown: only its last four
// characters. The typed one lives in its <input> until it is handed to save_api_key.
import { el } from './util.js?v=13';
import { guideFor, keySite, siteName, stepsList } from './keyguide.js';

const DAY = 86400;

/** "just now", "2 hours ago", "yesterday", else the date. */
export function ago(ts, now = Date.now() / 1000) {
  if (!ts) return 'never';
  const s = Math.max(0, now - ts);
  const say = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (s < 60) return 'just now';
  if (s < 3600) return say(Math.floor(s / 60), 'minute');
  if (s < DAY) return say(Math.floor(s / 3600), 'hour');
  if (s < 2 * DAY) return 'yesterday';
  if (s < 30 * DAY) return say(Math.floor(s / DAY), 'day');
  return new Date(ts * 1000).toLocaleDateString();
}

/** The row's badge: `[text, ui-badge variant]`. */
export function keyBadge(row) {
  const key = row.key || {};
  if (!key.source || key.source === 'none') return key.required === false ? ['Not needed', ''] : ['Not set', ''];
  if (row.test_ok === true) return ['Works', 'success'];
  if (row.test_ok === false) return ['Did not work', 'danger'];
  return ['Set, not tested', 'info'];
}

function statusText(row) {
  const key = row.key || {};
  if (!key.source || key.source === 'none') {
    return key.required === false ? 'No key is set. This server is on this PC and may not ask for one.' : 'No key is set.';
  }
  const parts = [key.ends_with ? `Ends in …${key.ends_with}` : 'A key is set'];
  parts.push(row.tested_at ? `tested ${ago(row.tested_at)}` : 'not tested yet');
  parts.push(row.used_at ? `last used ${ago(row.used_at)}` : 'not used yet');
  return `${parts.join(' · ')}.`;
}

/**
 * @param {HTMLElement} opts.list      the <ul> to fill
 * @param {HTMLElement} opts.where     the line that says where keys are kept
 * @param {{call: Function}} opts.api
 * @param {Function} opts.confirm      ({title, message, confirmLabel, danger}) => Promise<boolean>
 * @param {Function} opts.toast
 */
export function createKeysPanel({ list, where, api, confirm, toast }) {
  const rows = new Map();   // provider id -> the row's update()
  const failed = (res) => {
    const e = (res && res.error) || {};
    return [e.message || (typeof e === 'string' ? e : 'That did not work.'), e.hint].filter(Boolean).join(' ');
  };

  function build(first) {
    let row = first;
    const id = row.provider_id;
    const uid = `key-${id}`;
    const badge = el('span', { class: 'ui-badge' });
    const status = el('p', { class: 'ui-setting__desc key-state', id: `${uid}-status` });
    const env = el('p', { class: 'ui-callout ui-callout--info ui-small' });
    const result = el('p', { class: 'ui-small key-result', role: 'status', 'aria-live': 'polite' });
    const say = (text, tone = '') => { result.textContent = text; result.className = `ui-small key-result ${tone}`; };
    const button = (text, cls, fn) => {
      const b = el('button', { type: 'button', class: `ui-btn ui-btn--sm ${cls}`, 'aria-label': `${text}: ${row.name}`, text });
      b.addEventListener('click', fn);
      return b;
    };
    const setBtn = button('Set key', '', () => open(editor.hidden));
    const testBtn = button('Test', 'ui-btn--ghost', test);
    const removeBtn = button('Remove', 'ui-btn--danger quiet', remove);

    const input = el('input', {
      id: `${uid}-input`, class: 'ui-input ui-mono', type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'none',
      'data-key-input': '', placeholder: 'Paste the key', 'data-lpignore': 'true', 'data-1p-ignore': 'true',
    });
    const eye = el('button', { type: 'button', class: 'ui-btn eye', 'data-eye': '', 'aria-pressed': 'false', 'aria-label': 'Show API key', text: 'Show' });
    eye.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      eye.setAttribute('aria-label', show ? 'Hide API key' : 'Show API key');
      eye.textContent = show ? 'Hide' : 'Show';
    });
    const guide = guideFor(row);
    const site = keySite(row);
    const save = button('Save and test', 'ui-btn--primary', submit);
    const cancel = button('Cancel', 'ui-btn--ghost', () => { open(false); setBtn.focus(); });
    const get = site ? button(`Open ${siteName(site)}`, '', async () => {
      const res = await api.call('open_external', site);
      if (res && res.ok === false) say(failed(res), 'danger-text');
    }) : null;
    const editor = el('div', { class: 'key-editor' }, [
      stepsList(guide, 'key-steps ui-small'),
      guide.note ? el('p', { class: 'ui-help', text: guide.note }) : null,
      el('label', { class: 'ui-label', for: `${uid}-input`, text: `API key for ${row.name}` }),
      el('div', { class: 'key-line' }, [input, eye]),
      el('div', { class: 'ui-row' }, [save, cancel, get]),
    ]);
    editor.hidden = true;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      if (e.key === 'Escape') { e.preventDefault(); open(false); setBtn.focus(); }
    });

    const node = el('li', { class: 'ui-setting key-row s-action', dataset: { provider: id, find: `api key ${row.name}` }, 'aria-labelledby': `${uid}-name` }, [
      el('div', { class: 'ui-setting__text' }, [
        el('div', { class: 'ui-setting__label' }, [el('h4', { class: 'key-name', id: `${uid}-name`, text: row.name }), badge]),
        el('p', { class: 'ui-setting__desc', text: row.purpose }),
        status,
      ]),
      el('div', { class: 'ui-setting__control' }, [setBtn, testBtn, removeBtn]),
      env, editor, result,
    ]);

    function open(show) {
      editor.hidden = !show;
      setBtn.setAttribute('aria-expanded', String(show));
      if (show) input.focus(); else input.value = '';
    }
    const busy = (on) => { for (const b of [setBtn, testBtn, removeBtn, save, input]) b.disabled = on; if (!on) paint(); };

    async function submit() {
      let key = input.value.trim();
      if (!key) { say('Paste the key first.', 'danger-text'); input.focus(); return; }
      busy(true);
      say('Saving…');
      const saving = api.call('save_api_key', id, key);
      key = '';
      input.value = '';
      const res = await saving;
      if (!res || !res.ok) { busy(false); say(failed(res), 'danger-text'); input.focus(); return; }
      open(false);
      await test();
      setBtn.focus();
    }
    async function test() {
      busy(true);
      say('Testing: ChatForge sends one very short message…');
      const res = await api.call('test_provider', id, null, null);
      await refresh();
      busy(false);
      const good = !!(res && res.ok);
      say((res && res.summary) || (good ? 'It works.' : failed(res)), good ? 'ok-text' : 'danger-text');
    }
    async function remove() {
      const yes = await confirm({
        title: `Remove the key for ${row.name}?`,
        message: 'ChatForge forgets it, and cannot use this service until you set a key again. The key itself stays valid at the service: to stop it from working anywhere, delete it there.',
        confirmLabel: 'Remove key', danger: true,
      });
      if (!yes) return;
      const res = await api.call('remove_api_key', id);
      if (!res || !res.ok) { say(failed(res), 'danger-text'); return; }
      await refresh();
      say('The key was removed.');
      setBtn.focus();
    }

    function paint() {
      const key = row.key || {};
      const has = !!key.source && key.source !== 'none';
      const [text, variant] = keyBadge(row);
      badge.textContent = text;
      badge.className = `ui-badge${variant ? ` ui-badge--${variant}` : ''}`;
      status.textContent = `${statusText(row)}${row.in_use ? ' Your chat uses this service now.' : ''}`;
      status.classList.toggle('sr-only', !has && key.required !== false && !row.in_use);   // the badge says it
      env.hidden = key.source !== 'env';
      env.textContent = key.source === 'env' ? `This key comes from the environment variable ${key.env_name}, which goes before a key saved here. Change or remove it in Windows' environment variables, then restart ChatForge.` : '';
      setBtn.textContent = has ? 'Replace key' : 'Set key';
      setBtn.setAttribute('aria-label', `${setBtn.textContent}: ${row.name}`);
      testBtn.disabled = !has && key.required !== false;
      testBtn.hidden = testBtn.disabled;
      removeBtn.hidden = !(key.source === 'keyring' || key.env_overrides_saved);
    }
    open(false);
    paint();
    return { node, open, update(next) { row = next; paint(); } };
  }

  /** Read the list again; rows are kept, so a half-typed key survives. */
  async function refresh() {
    const res = await api.call('list_keys');
    if (!res || !res.ok) { where.textContent = failed(res); return; }
    where.textContent = `Your keys are kept in ${res.store}, not in a file, under names that contain “${res.service}”. ChatForge never shows them again and never writes them to its log.`;
    const ids = new Set(res.keys.map((k) => k.provider_id));
    for (const [id, r] of rows) if (!ids.has(id)) { r.node.remove(); rows.delete(id); }
    for (const k of res.keys) {
      if (rows.has(k.provider_id)) rows.get(k.provider_id).update(k);
      else { const r = build(k); rows.set(k.provider_id, r); list.append(r.node); }
    }
  }

  return {
    refresh,
    /** Go straight to one key, ready to paste. */
    async edit(id) {
      await refresh();
      const r = rows.get(id);
      if (!r) return;
      r.open(true);
      if (r.node.scrollIntoView) r.node.scrollIntoView({ block: 'center' });
    },
    toastError: (res) => toast(failed(res), 'bad'),
  };
}
