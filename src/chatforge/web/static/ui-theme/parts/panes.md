# panes

A divider between two panes, and dialogs and panels people can resize. Files: `ui-panes.js`, `ui-panes.css`. Needs: core, `ui-layers.js`.
For a window that floats, docks and minimises, use `windows`.

```html
<div data-ui-split="mail" data-size="320" data-min="220" data-fold>
  <nav>list</nav>
  <main>message</main>
</div>
<dialog class="ui-dialog" data-ui-resizable="settings">...</dialog>
```

| On the split | Meaning | Default |
|---|---|---|
| `data-ui-split` | a name; the size is remembered under it. Empty: not remembered | |
| `data-size` `data-min` `data-max` | the sized pane, px | 280 160 none |
| `data-side` | which pane has the size: `start`, `end`, or `top` and `bottom` for one above the other | `start` |
| `data-rest` | what the other pane keeps | 240 |
| `data-fold` | the sized pane may fold away | off |
| `data-narrow` | under this width one pane shows at a time | 640 |

**Script:** `split(element, options)` returns `{ size, folded, narrow, set(px), fold(on), reset(), show('first' or 'second'), update(), destroy() }`. On a phone call `show('second')` when a list item is opened; the Back button returns to the list. `resizable(element, { name, minWidth, minHeight, edges, centred, onChange })` returns `{ size, set(w, h), reset(), full(on), destroy() }`.

**Events**, both bubble: `ui-split` (`detail.size`, `folded`, `done`), `ui-resize` (`detail.width`, `height`, `full`).

**Built in, do not write again:** mouse, touch and pen, arrow keys (Shift for bigger steps), Home, End, Enter to fold or fill the screen, double-click for the first size, a remembered size brought back when the screen got smaller, right-to-left, a phone's full-width layout.

**Do not** set the width of the sized pane yourself, or put a third pane directly in a split: nest a second split.
