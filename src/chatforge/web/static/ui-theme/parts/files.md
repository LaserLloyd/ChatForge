# files

Files dropped, pasted or chosen, and the row of what waits to be sent. Files: `ui-files.js`, `ui-files.css`. Needs: core.

```html
<form class="ui-composer" id="ask">
  <div id="tray"></div>
  <textarea class="ui-textarea"></textarea>
  <button class="ui-btn" type="button" data-ui-choose>Add files</button>
</form>
```

```js
const tray = UIComponents.attachments(document.querySelector('#tray'), { maxFiles: 10,
  send: async (file, { signal, progress }) => (await fetch('/api/files', { method: 'POST', body: file, signal })).json() });
UIComponents.dropZone(document.querySelector('#ask'), { accept: 'image/*,.pdf', maxSize: 20e6, page: true, paste: true, onFiles: tray.add });
```

| `dropZone` option | Meaning | Default |
|---|---|---|
| `accept` | as on `<input type="file">` | everything |
| `maxSize` `maxFiles` `multiple` | bytes, a number, more than one | none none true |
| `strict` | false: `accept` counts only for the button that chooses, dropped and pasted files all come through | true |
| `page` | a file dropped anywhere on the page counts; not while a dialog is open over it | off |
| `paste` | true, or the element whose paste brings files | off |
| `button` | opens the file dialog | `[data-ui-choose]` inside |
| `targets` | `[{ id, label, detail, icon, accept }]`: places to drop on (below) | none |
| `onFiles(files)` `onRefused(list)` | what came in; without `onRefused` a toast says why | |

`dropZone()` returns `{ choose(), take(files), disabled, destroy() }`; set `disabled = true` to switch it off for a while. `attachments(row, { send, maxFiles, onChange, thumbs, failed, retry })` returns `{ add(files), remove(id), clear(), items, busy }`; an item has `id`, `file`, `state` (`waiting`, `sending`, `done`, `failed`) and `result`. Without `send` the files wait until your form goes out. `fileSize(bytes)` writes a size in the person's language.

**Two things to do with a drop:** `targets: [{ id: 'attach', label: 'Attach' }, { id: 'read', label: 'Read text from it', accept: 'image/*' }]` shows one area for each while files are over the zone (also with an `icon` and a second line, `detail`), marks the one under the pointer and calls `onFiles(files, id)`. A target's `accept` stands in for the zone's. A drop beside the areas gives nothing, and Escape calls it off. The button, paste and `take(files)` give the first; `take(files, id)` picks one. The areas are for dragging only and hidden from assistive technology: **give the keyboard a button for each**.

**No element:** `dropZone(null, { onFiles })` for `choose()` alone, `dropZone(null, { paste: true, onFiles })` for paste. It takes no drops unless `page: true`, draws nothing and sends no `ui-files` event; each call makes another, so call `destroy()`. Two that both have `paste: true` both take a paste: give each its own element.

**A file that misses:** a browser opens a dropped file in place of the page. `const undo = UIComponents.dropGuard()` stops that outside every zone. It leaves alone what another handler has taken (`preventDefault`), file fields, text and things dragged within the page. `dropGuard({ links: '#files' })` (an element, a selector, or true for the page) stops a dragged link there as well, which would open in place of the page; text fields still take it.

**Your words:** `thumbs: false` shows an icon instead of a small picture (no object URL is made). `failed` is what a file that was not sent says, a string or `(error, file) => words`; `retry` is the word on the button that sends it again.

**Event:** `ui-files` on the zone, `detail.files`, `detail.refused` and, with targets, `detail.target`.

**Built in, do not write again:** the overlay while dragging, small pictures, progress, retry, stopping a send that is removed, folders refused with words, memory given back, focus after a removal.

**Do not** trust `accept` or `maxSize`: the server checks type and size again, and never uses the file's name as a path.

**Files that are there already:** `tray.have([{ name, size, type, url, result }])` shows what the server has when a form is opened again; it is not sent, and its item has `there: true`. Pasting from a document puts its text in, not the picture of it that comes along.
