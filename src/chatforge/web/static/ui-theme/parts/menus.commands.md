# menus: searching, picking, commands

Part of [menus](menus.md).

**`pick({ label, placeholder, items, source, value })`** gives a promise of the chosen item or null. Items: `id`, `label`, `hint`, `icon` or `picture()` (a node), `group`, `keys`, `words` (more to find it by), `disabled`. `source(query)` adds items from a server.

**What typing finds:** the `label`, `hint` and `words` of an item. A `group` is a heading, not a search key: its name counts only when nothing matches otherwise, so "notes" still shows the group Notes when no item says it. With a `source`, that waits until the source has answered and given nothing; until then an empty list says "Searching". The palette works the same way; its own heading "Recent" is never searched. `commands.open({ recent: false })` or `standard({ recent: false })` leaves that heading out, a number says how many stand under it (5).

| In a command | Meaning |
|---|---|
| `id` `label` `run` | required |
| `label` `group` `hint` `words` | text, or a function asked when it is drawn: a new language needs no new `add()` |
| `keys` | `mod+k` (Command on a Mac, Ctrl elsewhere), `g i` for one after the other, or a list |
| `when()` | false hides it and switches its keys off |
| `typing` | its keys also work inside a text field |
| `over` | its keys also work while a dialog is open |
| `hidden` | not in the palette |

`commands`: `run(id)`, `list()`, `keys(id, keys)` for the person's own keys, `show(keys)` as text, `open()`, `help()`, `field(button, { value, onChange })` to record keys in a settings page.

