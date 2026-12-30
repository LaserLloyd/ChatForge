// The text of a reply. The Markdown itself (reading, cleaning, code blocks, tables, callouts,
// footnotes, formulas, role play, the reasoning box, drawing while it arrives) is ThemeForge's
// `markdown` part (ui-theme/parts/ui-markdown.js). Here is only what is ChatForge's: the options
// its settings give the part, and what is done to a finished text before the part reads it.

// "standard" colours quotations and asides in brackets.
const STANDARD = [{ name: 'speech', on: true }, { name: 'aside', on: true }];
const THINKING = { collapsed: 'closed', hidden: 'hidden', open: 'open' };

/** The part's mode from chat.text_style and chat.text_rules (a list of rules, or an object with
 *  `rules`, as parts/markdown.rules.md has them). Rules that are not JSON are left out: the
 *  Settings window says so under the field. */
export function textMode({ text_style: style, text_rules: rules } = {}) {
  let own = {};
  try {
    const read = JSON.parse(rules || '[]');
    own = Array.isArray(read) ? { rules: read } : read || {};
  } catch { /* not JSON */ }
  const base = style === 'roleplay' ? 'roleplay' : 'standard';
  return { ...own, extends: base, rules: [...(base === 'standard' ? STANDARD : []), ...[own.rules || []].flat()] };
}

/** The part's options for a reply, from the `chat` settings. */
export function replyOptions(chat = {}) {
  return {
    mode: textMode(chat),
    thinking: THINKING[chat.show_reasoning] || 'closed',
    breaks: true,
    html: false,   // HTML in a reply is shown as it was written
    // [[doc:id|name]] and its kin name things this app has no page for: the name is shown.
    embeds: [{ pattern: /\[\[(?:doc|media|image|view):([^\]|]*)(?:\|([^\]]*))?\]\]/, render: ([, id, name]) => (name || id).trim() }],
  };
}

// Search-result citation markers: private-use delimiters (U+E200 open, U+E202 separator,
// U+E201 close) some models emit around a citation.
const CITATION_RE = /[ \t]*\ue200cite(?:\ue202[^\ue200\ue201\r\n]*)?\ue201?/g;
// Half-block drawings (a QR code): as Markdown they lose their alignment, so they are code.
const isBlockArt = (text) => /^(?:[\t \u00a0▀▄█]*\n)*(?:[\t \u00a0]*[▀▄█][\t \u00a0▀▄█]*(?:\n|$)){2,}$/u.test(text);

/** A whole text, before the part reads it. */
export function prepare(text) {
  const src = String(text || '').replace(/\r\n?/g, '\n').replace(CITATION_RE, '');
  return isBlockArt(src) ? `\`\`\`\n${src}\n\`\`\`` : src;
}
