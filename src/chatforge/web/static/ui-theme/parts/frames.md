# frames

A frame editor on a picture: panels, crops, regions, masks. Files: `ui-frames.js`, `ui-frames.css`. Needs: core, `ui-menus.js`.

```js
const editor = UIComponents.frames(document.querySelector('#page'), {
  image: '/pages/12.webp', size: [1600, 2400],          // the picture's own pixels
  frames: page.panels,                                  // [{ polygon: [[x, y], ...], ...your fields }]
  onChange: (panels, { kind }) => save(panels)
});
```

**How it is used**

| To | Do |
|---|---|
| start | New frame (N) puts a square in the largest free place; or drag on the empty picture |
| move a frame | drag inside it |
| move one side | point at the side and drag; the corners follow along the sides next to it |
| move one corner | drag the corner anywhere; Shift keeps the frame a box |
| move both frames at a gap | drag in the middle of the gap, or Shift and drag a side |
| add a point | double-click or right-click the side; with `clickCorner`, one click |
| take a point away | double-click or right-click it, or Delete on a chosen corner |
| copy a frame | Ctrl (Command on a Mac) and drag it, or Ctrl+D |
| cut | X and a line across; with frames selected it cuts those, or else every frame it crosses |
| merge | M, then press the frame to join with; or select several first |
| even out the gaps | G |
| draw a frame corner by corner | D, a click for each corner, and the first one again |
| place freely for a moment | hold Alt while dragging |

A press takes the smallest frame under it. Another click in the same place goes to the frame below, and a drag then moves that one. Hold Space and drag to move a zoomed picture.

Touch: tap a frame to choose it, then drag; hold a side to add a point and drag it, tap a corner twice to take it away; two fingers zoom and move the picture. Keyboard: Tab to a frame, arrows move it (Shift by 10), S and C walk its sides and corners and the arrows move that one, Insert adds a point, Delete removes, Ctrl+Z and Ctrl+Y. A press beside the picture keeps the keys working.

| Option | Meaning | Default |
|---|---|---|
| `image` `size` `alt` | address, `[width, height]`, words for the picture | `size` from the picture |
| `frames` | your records; every field you had is kept | `[]` |
| `min` `corners` | smallest side in picture px; most corners | 12 60 |
| `snap` | how near, in screen px, before it lines up | 6 |
| `clickCorner` | a click on a side of the selected frame adds a point | off |
| `gap` `gutter` | the widest space that still counts as a gap; the gap that copies, snapping and Even gaps use, in picture px | 6% of the picture; the page's usual gap |
| `tools` | which buttons, in order | all |
| `features` | first state of each switch below | all on |
| `hide` | switches not to offer | none |
| `remember` | where the switches are kept, per person; `''` for nowhere | `ui-frames` |
| `suggestions` | shapes shown dashed; a click takes one | none |
| `find(point)` | your own edge search: a promise of a shape | no button |
| `onSelect(ids)` `onStatus(text)` `onBusy(on)` `onReady()` `onFeatures(on)` | | |

**The switches** people have under Options: `snapFrames`, `snapEdges`, `snapGaps`, `gaps` (both sides of a gap move together), `sketch` (drag on the empty picture draws), `glass` (a magnifier), `sizes`, `tips`. The editor works with any of them off.

Returns `value()`, `load(frames)`, `selected`, `select(i)`, `tool`, `setTool(name)`, `features`, `setFeature(name, on)`, `square()`, `add(polygon)`, `duplicate()`, `remove()`, `merge()`, `split(a, b)`, `halve('across' or 'down')`, `even()`, `straighten()`, `move(from, to)`, `order('ltr', 'rtl' or 'vertical')`, `crop(i)`, `undo()`, `redo()`, `zoomTo(n)`, `key(event)`, `suggest(shapes)`, `busy`, `destroy()`.

**What comes out:** each record as it went in, its own `id` too, with `polygon` in whole pixels, `bbox` `[x0, y0, x1, y1]`, `reading_idx` from 1, `over` when it had holes or extra shapes, and `key: null` for a new or copied frame. A cut keeps the record on the first piece. An outline that closes itself with its first point once more loses that point, and one that reaches past the picture is brought back to its edge. A shape that would cross itself, be thinner than `min` or need more than `corners` is never saved; frames that do not face each other are not merged, because the space between them would be swallowed.

**Built in, do not write again:** zoom, picture loading, hit areas in screen pixels at any zoom, one undo step for each drag, Escape to give up a drag, right-to-left, spoken frames.

**Do not** scale the coordinates yourself or lay your own handles over it.

Replacing your own editor: see `docs/ADOPTING.md`. The records stay as they are.

`reading: 'rtl'` says that the panels are read from the right: after a cut, the piece that is read first keeps the frame's id and data. Set `editor.reading` to change it: undo, selection and order stay (`order('rtl')` renumbers).

`data(index, { note: 'x' })` changes your own fields of a frame as one step that Undo knows; `undefined` takes a field away.
