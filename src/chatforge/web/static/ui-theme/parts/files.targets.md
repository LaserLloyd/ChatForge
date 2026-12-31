# files: places to drop on

Part of [files](files.md). `targets: [{ id: 'attach', label: 'Attach' }, { id: 'read', label: 'Read text from it', accept: 'image/*' }]` shows one area for each while files are over the zone (also with an `icon` and a second line, `detail`), marks the one under the pointer and calls `onFiles(files, id)`. A target's `accept` stands in for the zone's. A drop beside the areas gives nothing, and Escape calls it off. The button, paste and `take(files)` give the first; `take(files, id)` picks one. The areas are for dragging only and hidden from assistive technology: **give the keyboard a button for each**.

**Which places apply** can depend on the person and the files. Give a function:

```js
UIComponents.dropZone(composer, {
  targets: ({ types, count }) => [
    can.insert && { id: 'insert', label: 'Insert into the chat' },
    can.upload && { id: 'upload', label: 'Upload to the file server', detail: 'Shared with everyone' }
  ],
  hint: ({ count }) => (count > 1 ? 'Drop the files on one of these' : 'Drop the file on one of these'),
  onFiles: (files, id) => send(files, id)
});
```

- It gets `{ types, count, event }`: what a browser tells before a drop. **Names are not known**, and some browsers leave `types` empty and `count` 0 (they are set after a drop, a paste or a choice). `event` is missing for `take()`.
- It is asked once when files come over the zone, not at every move, and again at the next drag, so changed rights count. False entries are left out.
- **None:** no overlay and no marking. The drop is taken from the browser, so the page stays, and given to nobody. One target still shows its one area.
- **The button, paste and `take()` ask it too**, with the files in hand. With no place, or with an id that does not apply, the files are refused: `onRefused` gets `why: 'target'`, else a toast says it (word `filesNoPlace`). The file dialog is filtered by the zone's `accept` only.
- A function that throws counts as none, with a console error. It hides choices, it does not secure them: **the server checks rights again**.

`hint` is one line over the areas, a string or a function of the same `drag`.

**Said aloud** (with a function or a `hint`): when the overlay appears, the hint (or "Drop to add") and the labels, once; the label and detail of the marked place when the pointer rests on it. Nothing on Escape, leaving or the drop.
