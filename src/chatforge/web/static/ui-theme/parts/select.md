# select

A drop-down that looks like the app: search, pictures, several at once, free text, choices from a server. Files: `ui-select.js`, `ui-select.css`. Needs: core, `ui-layers.js`.

```html
<select class="ui-select" name="model" data-ui-select>
  <option value="">Choose a model</option>
  <optgroup label="On this computer"><option value="s9" data-icon="cpu" data-hint="5.1 GB" data-badge="new">Small 9</option></optgroup>
</select>

<select name="tags" multiple data-ui-select data-create>…</select>          <!-- several, as chips -->
<input class="ui-input" name="city" list="cities" data-ui-select>            <!-- any text, with suggestions -->
```

```js
UIComponents.select(field, { source: async (query, { signal }) => (await fetch('/api/people?q=' + encodeURIComponent(query), { signal })).json() });
```

The native field stays in the page and stays the one that knows: read `select.value`, listen for `change`, send the form, use `required`, `disabled`, `<fieldset disabled>` and `reset` as before. Setting `select.value` from script shows at once, and so do options you add or take away. Without script it is the browser's own. For every drop-down of a page: `data-ui-selects` on `<body>` or a part of it; `data-ui-select="off"` leaves one alone.

| Option | In HTML | Meaning |
|---|---|---|
| `items` | `<option>`s | `[{ value, label, hint, icon, image, badge, group, disabled, words }]` or plain texts |
| `value` | | what is chosen at first; a list where there can be several |
| `source(query, { signal })` | | the choices for what was typed, or a promise of them; asked anew as one types |
| `search` | `data-search` | a search field in the list: true, false; else from 8 choices on, and with `source` or `create` |
| `clear` | `data-clear` | a cross that empties the field; Delete does too |
| `create` | `data-create` | what was typed can be added: `true`, or `(text) => item`, a promise too; null adds nothing, an error is shown |
| `placeholder` | `data-placeholder` | shown while nothing is chosen; else the text of the option with an empty value |
| `all` | `data-all` | where there can be several: All and None under the list |

| In an item | On an `<option>` | |
|---|---|---|
| `hint` | `data-hint` | a second line |
| `icon` | `data-icon` | an icon of the set, or a node (script only) |
| `image` | `data-image` | a picture's address |
| `picture(item)` | | an element you draw, a new one each time |
| `badge` | `data-badge` | a short word at the end |
| `words` | `data-words` | more to find it by |

Returns `{ value, items, chosen, node, open(), close(), update(), destroy() }`. `value` and `items` can be set; `value` is a list where there can be several, and `chosen` gives the whole items. After `option.selected = …` from script call `update()`: that is the one change nobody can hear.

**With an `<input>`** the value is the text in it, and the choices only help: from its `<datalist>`, `items` or `source`. The value of a choice is what goes into the field.

**On a phone** it opens as a sheet from below, with large rows; the keyboard comes when the search is touched.

**An error:** `aria-invalid="true"` on the native field, or `UIComponents.validate(field, 'Choose one')`.

**Built in, do not write again:** the arrows, Page up and down, Home, End, typing a letter, Enter, Space, Escape, Tab; Backspace takes the last chip away; accents do not matter when searching; what fits best stands first; only the newest answer of `source` counts, the older question is aborted; a failed one has Retry; long lists are drawn as you scroll; names, counts and choices are spoken; right to left.

**Do not** use it for two to four choices that fit side by side (a segmented control or radios), or for actions (`menu()`).

**A panel of your own at a button:** `UIComponents.panel()`, in [layers](layers.md).
