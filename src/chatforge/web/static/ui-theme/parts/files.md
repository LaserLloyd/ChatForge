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
| `maxSize` `maxFiles` `multiple` | bytes, or `(file) => bytes`; a number; more than one | none none true |
| `pasteAccept` | which files a paste brings, as `accept`; others are left to the browser | all |
| `strict` | false: `accept` counts only for the button that chooses, dropped and pasted files all come through | true |
| `page` | a file dropped anywhere on the page counts; not while a dialog is open over it | off |
| `paste` | true, or the element whose paste brings files | off |
| `choose` | opens a dialog of your own in place of the browser's | |
| `button` | opens the file dialog | `[data-ui-choose]` inside |
| `targets` `hint` | places to drop on, and a line over them: [targets](files.targets.md) | none |
| `onFiles(files)` `onRefused(list)` | what came in; without `onRefused` a toast says why | |

`dropZone()` returns `{ choose(), take(files), disabled, destroy() }`; set `disabled = true` to switch it off for a while. `attachments(row, { send, maxFiles, onChange, onRemove, thumbs, failed, retry, chip })` returns `{ add(files), remove(id), clear(), refresh(), items, busy }` (`refresh()` asks `thumbs` again); an item has `id`, `file`, `state` (`waiting`, `sending`, `done`, `failed`) and `result`. Without `send` the files wait until your form goes out. `fileSize(bytes)` writes a size in the person's language.

**Two things to do with a drop**, or places that depend on who asks and what comes: `targets`, on [their own page](files.targets.md).

**No element:** `dropZone(null, { onFiles })` for `choose()` alone, `dropZone(null, { paste: true, onFiles })` for paste. It takes no drops unless `page: true`, draws nothing and sends no `ui-files` event; each call makes another, so call `destroy()`. Two that both have `paste: true` both take a paste: give each its own element.

**A file that misses:** a browser opens a dropped file in place of the page. `const undo = UIComponents.dropGuard()` stops that outside every zone. It leaves alone what another handler has taken (`preventDefault`), file fields, text and things dragged within the page. `dropGuard({ links: '#files' })` (an element, a selector, or true for the page) stops a dragged link there as well, which would open in place of the page; text fields still take it.

**Your words:** `thumbs: false` shows an icon instead of a small picture (no object URL is made). `'films'` shows a still of films too; a function is asked for each file. `failed` is what a file that was not sent says, a string or `(error, file) => words`; false takes the file out of the row, for an app that says it elsewhere; `retry` is the word on the button that sends it again.

**Your own element for a file:** `chip: (item, { remove, again }) => element`, made anew when its state changes and on `refresh()`; `item.result` is what `send` or `have()` gave. Its first button gets the focus when the one before it goes. `onRemove(item)`: somebody took it away (not `clear()` or `remove()`).

**Event:** `ui-files` on the zone, `detail.files`, `detail.refused` and, with targets, `detail.target`.

**Built in, do not write again:** the overlay while dragging, small pictures, progress, retry, stopping a send that is removed, folders refused with words, memory given back, focus after a removal.

**Do not** trust `accept` or `maxSize`: the server checks type and size again, and never uses the file's name as a path.

**Files that are there already:** `tray.have([{ name, size, type, url, result }])` shows what the server has when a form is opened again; it is not sent, and its item has `there: true`. Pasting from a document puts its text in, not the picture of it that comes along.
