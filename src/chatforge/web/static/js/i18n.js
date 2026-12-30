// i18n shim for ChatForge (English only): the keys chat.js asks for. Adapted from
// DisPatch_Chat locales/en.json (MIT, LaserLloyd). The words inside a reply's text are the kit's
// own (ui-theme/locales/).
const DICT = {
  'msg.copy': 'Copy',
  'msg.copied': 'Copied',
  'msg.regenerate': 'Regenerate',
  'menu.recent': 'Recently used',
};

export function t(key, vars) {
  let s = Object.prototype.hasOwnProperty.call(DICT, key) ? DICT[key] : String(key || '');
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
