# lists

Lists people put in order by hand, and tables that sort and filter. Files: `ui-lists.js`, `ui-lists.css`. Needs: core, `ui-layers.js`.

```html
<ul data-ui-sortable> <li data-id="a">First</li> <li data-id="b">Second</li> </ul>

<table class="ui-table" data-ui-table="models">
  <thead><tr><th data-sort>Name</th><th data-sort="number">Size</th><th>Notes</th></tr></thead>
  ...
</table>
```

```js
UIComponents.sortable(list, { handle: '.grip', onChange: (e) => save(e.order) });
UIComponents.table(table, { filter: searchField });
```

| `sortable` option | Meaning | Default |
|---|---|---|
| `items` | selector of what can be moved | the children |
| `handle` | selector of a grip; without one the whole item is dragged | none |
| `grip` | without `handle`: selector of a grip that takes the focus and the arrows alone, while the whole item still drags | none |
| `group` | lists with the same group exchange items | none |
| `id(el)` | what stands for an item in `order` | `data-id` |
| `name(el)` | how it is spoken | its text |
| `filter(el, list)` | false: not into that list, or not onto that target | |
| `selected(el)` | the rows your app has selected; dragging one of them takes all | |
| `image(el, all)` | an element that goes with the pointer in place of a copy of the row | the row |
| `onto`, `onDrop({ item, id, items, ids, from, target })` | selector of folders, tabs or a bin that take what is dropped on them, inside the list or elsewhere on the page; a row that is one takes things in its middle. By keyboard: below | |
| `onChange({ item, id, items, ids, from, to, oldIndex, index, order })` | after a drop | |

`sortable()` returns `{ order, dragging, move(id or element, index), destroy() }`. `table()` returns `{ sort(column, way), update(), show(column, on), columns() }`; call `update()` after you add rows.

Without script: `data-ui-sortable="handle"` drags by `.ui-sort__handle`, `data-group` joins lists, and `data-filter="#field"` on a table names its search field.

A `th` with `data-sort` can be sorted: empty for words, `number`, `date`; `data-first="desc"` starts with the highest, `data-key` is its name in what is remembered, `data-always` keeps the column from being hidden. A cell's `data-value` is used in place of its text ("1.2 GB" with `data-value="1200000000"`).

**Events**, both bubble: `ui-sort`, `ui-table`.

**Built in, do not write again:** mouse, a finger after a short rest or at once on the handle, Alt and the arrows (the arrows alone on a handle; in a list of several columns up and down go a row), scrolling at the edge, grids and rows, Escape, spoken places, empty cells last, sort and hidden columns remembered under the table's name, right-to-left.

**Do not** save on every move: `onChange` comes once, after the drop.

Buttons and links inside a row work without a handle too: a drag starts beside them. A row that is one whole link, label or button has no beside: give it a `handle`. A `handle` may match the row itself:
buttons, links and fields inside keep their clicks, fields all their keys, and the others their arrows (Alt and an arrow moves the row from there).

**A grip beside whole-row dragging:** `{ grip: '.grip' }`, with a `<button type="button" class="ui-sort__handle grip" aria-label="Move …">` in each row. It is the keyboard's place to sort from, and a finger on it drags at once. Another class needs `touch-action: none`.

**Drawn anew while held:** you may draw the rows again while one is pressed or dragged; the drop moves the new row with the same `id`, and a row that left adds nothing.

`onDrop` only tells you: move the data, then take the rows away. If they go only after a server answers, return the promise.

**Onto a target by keyboard** (when `onto` and `onDrop` are set): Alt+Enter, where the sorting keys work, starts choosing. The arrows, Home and End go through the targets that are visible and that `filter` allows, each marked as under a pointer; Enter calls `onDrop` as a drag would, with every selected row; Escape, Tab or a press elsewhere cancels. It is all spoken, and the focused row or grip gets `aria-keyshortcuts="Alt+Enter"`. When the app takes the row away, the focus goes to the next one.
