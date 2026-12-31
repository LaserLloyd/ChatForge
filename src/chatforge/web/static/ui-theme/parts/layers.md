# layers

What windows and the viewer stand on, and what an app needs for its own pop-over things: the phone's Back button, dragging, and one place that knows what is open. Files: `ui-layers.js` (no stylesheet). Needs: core.

With this part loaded, Back also closes every sheet and drawer of core (`<dialog class="ui-sheet">`, `.ui-drawer`). Nothing to write for that.

```js
const release = UIComponents.back(() => closeMyPanel());  // Back closes it
UIComponents.back.settled(() => openAnotherPage());        // after closing, before adding an entry of your own
release();                                                 // it was closed another way

const stop = UIComponents.drag(handle, {                   // one mouse, pen or finger
  filter: (event) => !event.target.closest('button'),      // optional: false ignores the press
  start: (d) => {},                                        // return false to leave it alone
  move: (d) => {},                                         // d: { x, y, dx, dy, vx, vy, event }
  end: (d) => {},                                          // d.cancelled: put it back
  slop: 6,                                                 // px; a shorter move is a click
  late: (e) => !!e.target.closest('a')                     // true: a link pressed without moving still opens
});                                                        // the handle needs touch-action: none

const box = UIComponents.panel(button, {                   // opens at a button; on a phone a sheet from below
  content: list, title: 'Columns',                         // an element or several
  focus: list.querySelector('input'),                      // what gets the focus; else nothing does
  match: true,                                             // at least as wide as the button
  above: true,                                             // over the button where there is room, else under it
  sheet: false,                                            // true or false: always, never
  onClose: () => {}
});                                                        // { node, sheet, open, place(), close() }

UIComponents.reducedMotion();                              // true: do not animate
```

A panel stays with its button when the page moves, opens above it where there is more room, closes on Escape, a press elsewhere or Tab past its end, and gives the focus back. A second press on the button is yours: `if (box.open) box.close()`.

**A native field drawn anew** (what `select` and `dates` stand on): `UIComponents.standIn(native, { box, field, under, sync, key, gone })` keeps it in the page, unseen under your `box`, passes on its label, `required`, errors and focus, and `standIn.hear(native, ['value'], redraw)` hears a value set by script and a form that is reset.

**In core, without this part:** `UIComponents.layers.push({ node, close })` returns a release, `UIComponents.layers.isOpen()`, `UIComponents.layers.closeAll()`. A lock screen calls `closeAll()` first, because browser dialogs lie above anything a stacking number can reach.

**Order on the page:** content, windows, then whatever opened last (menus, sheets, dialogs, toasts).

**Do not** listen for `popstate` or Escape for a panel yourself, and do not call `history.back()` to close one.
