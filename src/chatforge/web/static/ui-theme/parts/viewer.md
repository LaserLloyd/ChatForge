# viewer

Full-screen pictures and videos: swipe or arrow keys between them, wheel, double tap and pinch to zoom, a panel with details and actions, pull down to close. Files: `ui-viewer.js`, `ui-viewer.css`. Needs: core, `ui-layers.js`.

**From links.** Links with the same `data-ui-view` value are one album. Without the script the link opens the file.

```html
<a href="full/1.jpg" data-ui-view="trip"><img src="small/1.jpg" alt="Harbour at dusk"></a>
<a href="full/2.jpg" data-ui-view="trip"><img src="small/2.jpg" alt="The old crane"></a>
```

**From script**, for details and your own actions:

```js
UIComponents.viewer({
  items: [{
    src: 'full/1.jpg', thumb: 'small/1.jpg', alt: 'Harbour at dusk',
    name: 'harbour.jpg',                              // shown, and the name when saved
    video: false,                                     // true for a video whose address does not say so
    details: [{ label: 'Size', value: '1920 x 1080' }],
    text: 'A longer text with a copy button', textLabel: 'Prompt', copyLabel: 'Copy prompt',
    data: 17                                          // yours, handed back to onAction
  }],
  index: 0,
  actions: [{ id: 'use', label: 'Use again', icon: 'refresh-cw' }, { id: 'delete', label: 'Delete', icon: 'trash', danger: true }],
  onAction: (id, data, item) => {}                    // the viewer has closed by then, unless the action says keep
});                                                   // the dialog, or null: nothing to show
```

An item may also be just an address. Addresses other than http, https, blob and picture or video data are dropped.

**Built in, do not write again:** the ends stop, neighbours load ahead, a small picture shows until the large one is there, Retry when one fails, download, copy the picture, open in a new tab, controls that fade while you look, Escape goes back one step (zoom, options, viewer), phone Back closes, focus returns to where it was, right-to-left, reduced motion, 44 px targets.

**Style:** the ground is black in every theme, because pictures are judged on black; the options panel follows the theme.

**Do not** build a second full-screen picture or put private text in `alt`. Ask "are you sure" in `onAction`: after the viewer closed, or with `keep`.

**An action that stays:** `{ id: 'star', label: 'Favourite', keep: true }` calls `onAction` with the viewer open; the button keeps the focus, and the actions are asked for and drawn again afterwards. Return a promise while the work runs: the button shows as busy and a second press does nothing.

`actions` can also be a function, `(data, item) => [...]`: then each picture has its own buttons. `loop: false` on an item plays a video once; `update(place or src, { loop })` changes it for the video that is playing, without starting it again: with false it plays to its end and stops there, with true one that has ended begins again.

**A video the browser will not start** (`play()` refused with `NotAllowedError`: sound before any tap, or a saver mode) gets the button "Play video" on it, and one tap plays it with sound. It goes when the video starts, the picture changes or the viewer closes. `unmute: 'Tap to watch'` gives your own words, `unmute: false` no button. `dialog.on('blocked', ({ blocked }) => {})` says when it comes and goes, as on the stage, and gives back a function that stops listening. `dialog.blocked(retry)` shows it for sound of your own (the tap runs `retry` in place of playing the video; a `retry` that fails brings it back, except with `AbortError`), `dialog.blocked(false)` takes it away.

`viewer()` gives back the dialog. Its `update(place or src, { details, text, name, loop })` changes an item while it is open, for a status that comes late.
