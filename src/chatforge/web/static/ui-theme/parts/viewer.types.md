# viewer: what it shows

More on [viewer](viewer.md).

**What an item is:** its `type`, else its `mime` (`'video/mp4'`), else the ending of the address, then of the `name`; when nothing says it, a picture.

| `type` | Shown as |
|---|---|
| `image` | a picture, moving ones too; zooms |
| `video` | a video; zooms, with the viewer's own bar below it that stays in place; `poster` |
| `audio` | a card with the name and the bar |
| `pdf` | the browser's own reader; on a phone, or where there is none, a card with Open. Your server must send it as `application/pdf` |
| `page` | somebody's page, in a frame apart from yours (`sandbox` changes its rights) |
| `view` | what your `render(data, item)` gives: a node or a promise of one, on the theme's colours, scrolling by itself |
| `file` | a card with name, size, Open and Download. Give `size` when you know it: else one HEAD request asks your server |

```js
UIComponents.viewer({ items: [
  { src: '/files/7/raw', mime: 'video/mp4', name: 'harbour.mp4' },
  { src: '/files/8/raw', name: 'notes.txt', type: 'view', render: async (data, item) => {
    const box = document.createElement('pre');
    box.textContent = await (await fetch(item.src)).text();
    return box;
  } }
] });
```

`note` is a line of your own on a card, such as why it is not shown. `href` is the address of Open and Download when it is not `src`. An item with `render` can do without `src`. A `render` that fails shows the card with Retry, and its error is in the console.

**A video the browser will not start** (`play()` refused with `NotAllowedError`: sound before any tap, or a saver mode) gets the button "Play video" on it, and one tap plays it with sound. It goes when the video starts, the picture changes or the viewer closes. `unmute: 'Tap to watch'` gives your own words, `unmute: false` no button. `dialog.on('blocked', ({ blocked }) => {})` says when it comes and goes, as on the stage, and gives back a function that stops listening. `dialog.blocked(retry)` shows it for sound of your own (the tap runs `retry` in place of playing the video; a `retry` that fails brings it back, except with `AbortError`), `dialog.blocked(false)` takes it away.
