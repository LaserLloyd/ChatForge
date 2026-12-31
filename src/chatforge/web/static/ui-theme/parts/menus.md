# menus

Menus made from a list, right-click menus, a box to search and pick from, a command palette and keyboard shortcuts. Files: `ui-menus.js`, `ui-menus.css`. Needs: core.
A menu that never changes can stay plain HTML (`.ui-menu` in core). Use this for one that depends on what was pressed.

```js
button.onclick = () => UIComponents.menu([
  { label: 'Rename', icon: 'pencil', keys: 'f2', run: rename },
  { label: 'Move to', items: folders.map((f) => ({ label: f.name, run: () => move(f) })) },
  { label: 'Show hidden', checked: hidden, stay: true, run: (on) => show(on) },
  '-', { label: 'Delete', icon: 'trash', danger: true, run: remove }
], { at: button });

UIComponents.contextMenu(list, (event, el) => { const row = el.closest('[data-id]'); return row && menuFor(row); });

UIComponents.commands.standard();   // Ctrl/Command+K opens the palette, ? lists the shortcuts
UIComponents.commands.add({ id: 'new', label: 'New note', group: 'Notes', icon: 'plus', keys: 'mod+shift+n', run: newNote });
```

| In a menu item | Meaning |
|---|---|
| `label` `icon` `hint` `keys` | words, icon name, a small second line, the shortcut shown at the end |
| `run(event)` or `href` | what it does |
| `items` | a second level, opened in place (works on a phone) |
| `checked`, `stay` | a tick; with `stay` the menu stays open and `run` gets the new state |
| `radio` | with `checked`: one of a choice; the radio items that stand together are a group |
| `lead`, `tail` | a node of your own before the words, after them; the node itself goes in, so make it where you make the items |
| `id`, `className` | on the line |
| `danger` `disabled` | red; greyed out |
| `'-'`, `{ heading }` | a line; a small title |

`menu(items, { at, side, sheet, label, id, className, onClose })`: `at` is the button or `{ x, y }`; `id` and `className` go on the menu. `contextMenu(element, items, { native, label, sheet })` returns a function that takes it off; an empty list leaves the browser's own menu, and text fields keep theirs.

**Beside:** `side: 'start'` or `'end'` puts the menu next to `at`, tops level (`start` is left, right in RTL): there, else the other side, else below or above.

**Sheet:** `sheet: true` stands the menu at the bottom of the screen, full width, above a phone's keyboard, the page dimmed; `'phone'` does so only on a small touch screen (under 600px wide or 500px high). A press beside it or Escape closes it, and Back with the part `layers`. It stays when `at` moves or goes. With a sheet `side` does nothing. Say `download: true` on a line that gives a file.

The first line of a second level has the class `ui-menu__back`.

**Is a menu open:** `UIComponents.menu.current` is the open one (`{ node, close }`) or null. The document hears `ui-menu` when one of these menus opens or closes: `detail.open`, `detail.menu`. A menu written as HTML has the browser's own `toggle`.

**Searching and picking, and the app's commands** (`pick()`, `commands`): [menus.commands.md](menus.commands.md).

**Built in, do not write again:** arrow keys, Home, End and typing a letter, focus back to where it was, Escape, Tab (closes and goes on from the button), room at the screen edge, long press on touch, the Menu key, menus inside dialogs, input-method typing, keyboards that are not English, last used first, right-to-left.

**Do not** put a form in a menu, or give a command keys the browser needs (`mod+w`, `mod+t`, `mod+n`).

A `badge` is a small count or word at the end of a line. A menu goes along with its button when that moves: the page scrolls or grows, the window or the phone's keyboard changes the size. It closes when the button is scrolled out of sight.

More for a line: `title` (a tooltip), `icon` as an element of your own, `data: { key: value }` for `data-` attributes (a key that makes no attribute name, empty or with a space, `=` or `>`, is left out), and with `href` also `download` (true or a file name).
