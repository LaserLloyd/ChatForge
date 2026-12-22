// What an API key is and how to get one, in words for someone who has never seen one. Used by
// the popup (the key card, and "Use an API key" on the set-up card) and by Settings > Keys.
import { el } from './util.js?v=13';

const MINIMAX = {
  international: 'https://platform.minimax.io',
  china: 'https://platform.minimaxi.com',
};
const PAID = 'You pay the service for what you use, so the account usually needs some credit first.';

/** The page where a key for `provider` is made ("" when there is none to name). */
export function keySite(provider, region = provider.region) {
  if (MINIMAX[region]) return MINIMAX[region];
  return String(provider.docs_url || '');
}
export const siteName = (url) => url.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

/** `{about, steps, note}` for one provider view (`{id, display_name | name, docs_url, region}`). */
export function guideFor(provider, region = provider.region) {
  const name = provider.display_name || provider.name || provider.id;
  if (provider.id === 'studioforge') {
    return {
      about: 'The models on your own StudioForge server',
      steps: ['On the PC that runs StudioForge, open a terminal and run: studioforge keys create', 'Copy the key it shows. It is shown only once.', 'Paste it below.'],
      note: 'Only needed when StudioForge runs on another PC than this one.',
    };
  }
  const site = keySite(provider, region);
  const about = { openai: 'The models behind ChatGPT', minimax: 'MiniMax’s models', deepseek: 'DeepSeek’s models' }[provider.id] || `The models of ${name}`;
  if (!site) {
    return { about, steps: [`Ask whoever runs ${name} for an API key, or make one on its website.`, 'Copy it and paste it below.'], note: '' };
  }
  return {
    about,
    steps: [`Open ${siteName(site)} and sign in, or make an account.`, 'Make a new API key there and copy it. It is usually shown only once.', 'Paste it below.'],
    note: PAID,
  };
}

/** The steps as a list; `cls` styles it for the page it is on. */
export function stepsList(guide, cls) {
  return el('ol', { class: cls }, guide.steps.map((t) => el('li', { text: t })));
}

/**
 * "Use an API key" with no provider chosen yet: what a key is, and which service.
 * @param {object[]} opts.providers  the online provider views
 * @param {Function} opts.onPick     called with the provider view
 */
export function createServiceChooser({ providers, onPick, onCancel, onManage }) {
  const uid = `sv-${Math.random().toString(36).slice(2, 8)}`;
  const buttons = providers.map((p) => {
    const ready = p.key && p.key.source && p.key.source !== 'none';
    const b = el('button', { class: 'sv-item', type: 'button', dataset: { provider: p.id } }, [
      el('span', { class: 'sv-name', text: p.display_name || p.id }),
      el('span', { class: 'sv-about', text: ready ? `${guideFor(p).about}. Key saved.` : guideFor(p).about }),
    ]);
    b.addEventListener('click', () => onPick(p));
    return b;
  });
  const manage = el('button', { class: 'ui-btn ui-btn--ghost', type: 'button', text: 'Another service…' });
  manage.addEventListener('click', () => onManage());
  const cancel = el('button', { class: 'ui-btn', type: 'button', text: 'Cancel' });
  cancel.addEventListener('click', () => onCancel());
  const node = el('section', { class: 'key-card', 'aria-labelledby': uid }, [
    el('h2', { class: 'kc-title', id: uid, text: 'Which online service?' }),
    el('p', { class: 'kc-body', text: 'An API key is like a password that lets ChatForge use your account with an online AI service. Your messages then go to that service.' }),
    el('div', { class: 'sv-list', role: 'group', 'aria-labelledby': uid }, buttons),
    el('div', { class: 'kc-actions' }, [cancel, manage]),
  ]);
  return { node, focus: () => (buttons[0] || cancel).focus() };
}
