# stage: a clock of its own, and video

Several [characters](stage.md) on one time, and a movement saved as a video. Comes with the part `stage`.

```js
const time = UIComponents.stage.clock();                      // it starts playing, as the page's clock does
const a = UIComponents.stage(left, { avatar: owl, clock: time }), b = UIComponents.stage(right, { avatar: cat, clock: time });
time.pause();  time.step(500);  time.play();                   // time.now (ms that have passed), time.playing
```

Playing, they are drawn in the same frame, and a hidden page or a character out of sight behaves as on the page's clock.
`step(ms)` moves all of them by exactly that, playing or not. A character that fails does not stop the others; `destroy()`
takes it off the clock. `bot.step(ms)` still moves one alone.

## A clip as a video file

```js
if (bot.supports().film) {
  const film = await bot.film('nod', { fps: 30, size: 512, signal });      // { blob, type, ext, seconds }
  link.href = URL.createObjectURL(film.blob); link.download = 'nod.' + film.ext;
}
```

The clip is one the character has, a ready one, or clip data, as for `pose`. It is mp4 (H.264) where the browser records
it, else webm (VP9 or VP8: Firefox). It is recorded as it plays, so a clip of 3 s takes 3 s; while the page is hidden it
waits. The character on the page is not touched. `size` is the side of the square picture in pixels.

Behind the character is the theme's colour of the circle, or `back: '#0a7'`; `back: 'none'` paints nothing, which most
players show as black. Ready scenes and scene packages behind and in front are in the video. A picture, a video or an
element of your own given to `scene` is not. There is no sound, and marks play none. It rejects with a message where the
browser cannot record, and with an `AbortError` when `signal` aborts or the character is destroyed.

## Less work

`fps: 12` draws at most so often, `fps: { idle: 8 }` only in the states you name; a change of state is drawn at once. With
every character of the page capped, the page itself is woken less often. A mouth wants 12 or more. Out of sight, behind
something in full screen, and behind a modal dialog unless it is talking, it does not draw at all, and what `read()` is saying goes by meanwhile, so it says
no old words on the way back. The same after a hidden tab, except on a clock of its own: there up to `behind` ms are left.
