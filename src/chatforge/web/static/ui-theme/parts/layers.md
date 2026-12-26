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

UIComponents.reducedMotion();                              // true: do not animate
```

**In core, without this part:** `UIComponents.layers.push({ node, close })` returns a release, `UIComponents.layers.isOpen()`, `UIComponents.layers.closeAll()`. A lock screen calls `closeAll()` first, because browser dialogs lie above anything a stacking number can reach.

**Order on the page:** content, windows, then whatever opened last (menus, sheets, dialogs, toasts).

**Do not** listen for `popstate` or Escape for a panel yourself, and do not call `history.back()` to close one.
