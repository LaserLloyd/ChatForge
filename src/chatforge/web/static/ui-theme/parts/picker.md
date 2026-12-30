# picker

A bar of characters, voices, models or accounts to choose from: faces with a name and a state, one tap to change. Files: `ui-picker.js`, `ui-picker.css`. Needs: core, `ui-layers.js`, `ui-menus.js`, `ui-lists.js`.

```js
const bar = UIComponents.picker(document.querySelector('#cast'), {
  label: 'Characters', name: 'cast', value: 'mara',
  items: [{ id: 'mara', name: 'Mara', image: '/faces/mara.webp', status: 'live', badge: 2 }, { id: 'odo', name: 'Odo' }],
  order: true, add: addCharacter,
  menu: (item) => [{ label: 'Edit', icon: 'pencil', run: () => edit(item) }],
  onPick: (item) => open(item.id), onOrder: (ids) => save(ids)
});
bar.update('odo', { status: 'busy', badge: 1 });
```

| In an item | Meaning |
|---|---|
| `id` `name` | required |
| `image` or `emoji` | the face; without one, its letters on a tint that stays the same |
| `status` | `live` `idle` `success` `warning` `danger` `info`; `statusText` is what is spoken |
| `badge` | a number or a short word |
| `group` `note` | for the search box |
| `disabled` | shown, not to be chosen |
| `ariaLabel` | what is spoken in place of its name and state |
| `style` | `{ property: value }` on its button, `--your-own` too |
| `className` | a class of your own on its button |
| `data` | `{ key: value }` for `data-` attributes; texts, numbers and true or false |
| `fixed` | with `order`: it stays in its place, and the others move around it |

| Option | Meaning | Default |
|---|---|---|
| `items` `value` `label` | what to choose from, the one chosen (`null`: none), what the bar is called | |
| `size` | `sm` `md` `lg` | `md` |
| `order` | `true`: people drag to reorder; `'keep'`: remembered too, under `name` | off |
| `search` | a button that opens a search over all: `true`, `false`, or `'auto'` from 8 on | `'auto'` |
| `add` `addLabel` | a function for a + at the end | none |
| `addTile` | `'start'` or `'end'`: the + is a tile in the row instead, with `addLabel` written under it | off |
| `addGroup` | with `groups` and `addTile`: the group the tile stands in, at its start or end; its heading shows also when empty | none |
| `orientation` | `'horizontal'`, `'vertical'` (a column) or `'grid'` (wraps); also `bar.orientation = …` | `'horizontal'` |
| `groups` | `true`: the items' `group` as headings in the bar, each group together; a list of names: in that order, also the empty ones. A drag moves an item within its group | off |
| `face(item)` | a face you draw: return a new element each time, or nothing for the usual face; drawn again when `update` or `items` brings the item | none |
| `dot(item)` | a state mark of your own in the dot's place; keep `statusText` for what is spoken | none |
| `tab` | `'each'`: every item its own Tab stop | `'one'` |
| `menu(item)` | items for a right click or long press | none |
| `recent` | how many of the ones used last stand first in the search | 6 |

**Event:** `ui-pick` on the bar, `detail.id` and `detail.item`.

**A column or a grid** takes its height from its place (give the parent one) and scrolls inside it. With `size: 'sm'` a
column is a list of rows, face beside name, as for a drawer. For a column on the desk and a labelled grid on a phone,
set `orientation` when your media query changes.

**Your own elements in the row** (`.ui-picker__row`) stay where you put them when the items change.

Returns `{ value, items, orientation, update(id, change), next(step), search(), destroy() }`; `value`, `items` and `orientation` can be set. `UIComponents.picker.face(item)` gives only the face, for a header or a message.

**Built in, do not write again:** arrow keys (in a grid up and down go a row), Home and End, the chosen one kept in view, scrolling, faces that do not load, letters and tints, reordering by keyboard.

**Do not** use it for two or three choices (a segmented control does that) or for pages (tabs or the nav rail).
