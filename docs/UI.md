# ChatForge: how the interface works

## This app (written by hand)

Two pages in `src/chatforge/web/` (the popup `index.html`, `settings.html`) with their scripts in `static/js/` and styles
in `static/css/`, served by `desktop/webserver.py`; in a plain browser `static/js/dev-mock.js` stands in for the app.
A reply is one `markdown` part (`chat.js`), its options in `js/markdown.js`. Tests: `tests/js` and `tests/unit`.

<!-- themeforge:start 2.6.3, generated: change ThemeForge, not this -->
## Shared parts in this repository

Copied from ThemeForge 2.6.3 into `src/chatforge/web/static/ui-theme/`. **Never edit files there.**

| Part | Use it for | Directions |
|---|---|---|
| core | themes, buttons, fields, lists, dialogs, menus, toasts, settings | `src/chatforge/web/static/ui-theme/parts/core.md` |
| thinking | a model's reasoning told apart from its answer, whatever marks it uses, and the box it is shown in | `src/chatforge/web/static/ui-theme/parts/thinking.md` |
| markdown | the text of a message: Markdown, role play or your own rules, drawn steadily while it arrives | `src/chatforge/web/static/ui-theme/parts/markdown.md` |
| layers | the phone's Back button, dragging and swiping for your own panels | `src/chatforge/web/static/ui-theme/parts/layers.md` |
| menus | menus from a list, right-click menus, search and pick, a command palette, shortcuts | `src/chatforge/web/static/ui-theme/parts/menus.md` |
| files | files dropped, pasted or chosen, with small pictures, progress and retry | `src/chatforge/web/static/ui-theme/parts/files.md` |
| composer | the box a message is written in: grows, files, quotes, drafts for each chat, menus on / and @, Send and Stop | `src/chatforge/web/static/ui-theme/parts/composer.md` |

- Read the one page above that you need, never the scripts and stylesheets themselves.
- Something else needed? `src/chatforge/web/static/ui-theme/parts/index.md` lists every part; add its name to `parts` in `forgeui.json`.
- Colours, sizes and order on the page: only the `var(--...)` names in `core.md`.
- Wrong in a shared part? Fix it in ThemeForge, then refresh. Needed only here? This app's own files.
- `python scripts/themeforge/check.py`: finds a copied file that was edited, is missing or is out of date.
- Update: `python -m forgeui refresh <this folder>` from a ThemeForge checkout or the installed package. Undo: revert that one commit. `forgeui.lock.json` says what is here.
<!-- themeforge:end -->
