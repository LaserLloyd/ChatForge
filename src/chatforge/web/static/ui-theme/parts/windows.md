# windows

Resizable windows, docking beside the page, a divider, and a pill switcher that keeps minimised windows one tap away. Files: `ui-windows.js`, `ui-windows.css`. Needs: core, `ui-layers.js`.
For things people keep open beside something else. A short question is a dialog, the details of one row a drawer (both core).

```html
<ui-window name="notes" heading="Notes" icon="file-text" width="900" height="640">
  ...your content; it stays in the page where you put it...
</ui-window>
<ui-switcher></ui-switcher>
```

Put both directly under the page, not inside a tab, a card or anything with `overflow` or `transform`. Load order: core, `ui-layers.js`, `ui-windows.js`.

| On `ui-window` | Meaning | Default |
|---|---|---|
| `name` | unique; its place is remembered under it | required |
| `heading` | title on the bar and the pill | the name |
| `icon` | ThemeForge icon name or an image address; `element.glyph = () => node` for your own drawing | none |
| `open` | open at start; adding or removing it later opens or closes | closed |
| `layout` | first layout: `float`, `left`, `right`, `full` | `float` |
| `dock` | sides it may dock to; `""` for none | `left right` |
| `width` `height` `min-width` `min-height` | first size and lower limit, px | 1040 760 360 240 |
| `badge`, `status` | number and short text on the pill | none |
| `busy`, `unsaved` | never unloaded; `unsaved` also asks before closing | off |
| `lazy` | content is loaded on `ui-load` and may be dropped on `ui-unload` | off |
| `slot="bar"` on a child | your own buttons on the bar | none |

| On `ui-switcher` | Meaning | Default |
|---|---|---|
| `place` | `bottom`, `top`, or `inline` (inside your own header) | `bottom` |
| `show` | `all`: a pill for every window, open ones too | minimised only |
| `max-open` | windows open at once, the oldest becomes a pill; a phone shows 1 | 3 |
| `max-live` | minimised `lazy` windows that stay loaded | 5, phone 3 |

**Script**, `UIComponents.windows`: `open(name)`, `minimise(name)`, `close(name, { force })` (a promise: false when the person kept it), `layout(name, value)`, `attention(name, on)` marks the pill as finished, `list()`, `saved()` names last left open or minimised, for an app that makes windows on demand, `closeAll()` for a lock, `store(name)` one memory per person and `store(null)` to remember nothing, `area(element)` limits windows to that element.

**Events** on the element, all bubble, `detail.name`: `ui-open`, `ui-minimise` (`detail.by`: `button`, `pull`, `back`, `escape`, or `app` for your own call or a newer window), `ui-close`, `ui-layout`, `ui-load`, `ui-unload`, and `ui-sleep` before an old `lazy` window is unloaded: `preventDefault()` keeps it.

**Your main area** gets class `ui-beside-windows`, so it makes room for docked windows. The class sets that element's padding: when your main area has padding or a centred width of its own, put the class on a plain element around it.

**Built in, do not write again:** move, resize from every edge, snap to a side or full, double-click for full, arrow keys and Shift on the grip, a layout menu, F6 between windows and page, Escape and phone Back minimise and never close, full screen on a phone, pull a pill up to close it, right-to-left, reduced motion, and a saved place brought back when the screen got smaller.

**A framework that draws the page (Vue, React, NiceGUI):** use the tag like any other. The script writes only `data-ui-*` attributes on it, so a redraw changes nothing. In NiceGUI: `ui.element('ui-window').props('name=notes heading=Notes')`.

**Style:** `ui-window::part(frame)`, `::part(bar)`, `::part(title)`, `ui-switcher::part(pill)`. Colours come from the theme.

**No script:** the content shows in the page, under its heading.

**Do not** move the tag in the page (a frame inside reloads), set its position, or put a window in a window.
