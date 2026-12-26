# board

A surface to arrange things on by hand: dashboards, layouts, notes. Drag, resize, line up, copy, undo. Files: `ui-board.js`, `ui-board.css`. Needs: core, `ui-layers.js`, `ui-menus.js`.
To mark areas in a picture use `frames`; for a list in one direction `lists`.

```js
const board = UIComponents.board(document.querySelector('#board'), {
  types: {
    note: { label: 'Note', icon: 'file-text', width: 240, height: 160, data: () => ({ text: '' }), render: (item) => noteNode(item) },
    chart: { label: 'Chart', icon: 'chart-column', width: 480, height: 280, minWidth: 240, render: (item) => chartNode(item.data) }
  },
  items: await load(), onChange: (items) => save(items)
});
```

An item is plain data: `{ id, type, x, y, w, h, title, data, locked }`, in px. The order of the list is the order of the layers.

| Option | Meaning | Default |
|---|---|---|
| `types` | `label`, `icon`, `width`, `height`, `minWidth`, `minHeight`, `data`, `render(item, body)` returning a node | required |
| `grid` `snap` | px steps; lines that show when edges or middles meet | 8 on |
| `palette` | buttons to add each type, by press or by dragging it in | on |
| `width` | a fixed width; else as wide as the room | none |
| `narrow` | under this width items stand one under the other | 560 |
| `readOnly` `menu(items)` | only to look at; more items for the right-click menu | |
| `onChange(items, { kind })` `onSelect(ids)` `onOpen(item)` | once per action; double-click or Enter | |

Returns `{ items, selected, select(ids), add(type, change), update(id, change), remove(), duplicate(), front(), back(), lock(), undo(), redo(), destroy() }`.

**Built in, do not write again:** eight edges, a box around several, Ctrl/Command and drag to copy, Alt to place freely, Escape to give up a drag, arrows (Shift resizes, Alt by 1 px), Delete, Ctrl+D, Ctrl+Z and Ctrl+Y, a free place for a new item, buttons and fields inside items that still work, a phone layout in reading order.

**Do not** redraw an item's content on a move: `render` is asked again only when its `data` or `title` changes. Change data through `update`, never in place.
