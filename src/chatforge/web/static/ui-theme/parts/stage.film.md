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

`fps: 12` draws at most so often and lets the page sleep in between, `fps: { idle: 8 }` only in the states you name; a change of state is drawn at once. A mouth wants 12 or more. Out of sight, behind something in full screen, in a hidden tab, and
behind a modal dialog unless it is talking, nothing runs at all, not even a timer, until that ends or its sound starts (a
function as `audio` still has to be asked, five times a second). It does not get bored or sleepy there either, with a silent player or without one; while
a sound plays it follows, and is in the right pose when it comes back. What `read()` is saying goes by meanwhile, so it says no old
words on the way back; on `clock: 'manual'` too, for the time the tab was hidden (give the first step after it the time as usual, not in slices). On a
clock of its own up to `behind` ms are left. `python tools/measure_stage.py` in the
ThemeForge repository shows what a character costs on your computer.
