# lips

Mouth shapes read from the voice itself, for speech that comes without word timings. The [stage](stage.md) already moves
the mouth with loudness; this tells an "oh" from an "ee". Load it only where that is worth 34 KB more. It has no stylesheet.

```js
const bot = UIComponents.stage(host, {
  avatar: rig, audio: player,
  lips: UIComponents.lips({ from: '/static/headaudio/' })
});
```

**Copy the library once.** The listening is done by [HeadAudio](https://github.com/met4citizen/HeadAudio) 1.1.0 by Mika
Suominen (its license is MIT). It is not in `ui-theme/`: copy the folder `vendor/headaudio/` of the ThemeForge
repository (or its release zip) into your static files, whole, with its `LICENSE`, and name its address as `from`. The
server must send `.mjs` as `text/javascript`. Nothing is loaded from another site, and no sound leaves the browser.

| Use | For |
|---|---|
| `lips({ from })` | a reader for one character: give it as the option `lips`, or later with `bot.lips(reader)`; `bot.lips(null)` stops it |
| `reader.on`, `reader.why` | whether it reads now, and what stopped it |
| `UIComponents.lips.load` | `(url) => import(url)`: replace it when your bundler has to do the import |

**What it needs:** the sound itself. `audio` must be an audio or video element, a Web Audio node or a `MediaStream`. With a
function that gives a loudness there is nothing to read: give the stage the node that feeds your speakers. In Safari and
Firefox an element's sound is closed to a page, so play through Web Audio there and pass the node.

**Which wins:** `say` with timings, then a shape the app gives with `viseme`, then this, then loudness. A mouth shape it does not know falls back to loudness by itself.

**When it does not work** the mouth follows loudness as before, a line goes to the console, and nothing else changes: no
https, no audio worklets, a file that does not load (it tries once more, after three more seconds of speech), a fault in the listener, or
a device whose audio falls behind for four seconds.

**What to expect.** It was trained on four English voices and its author calls it far from perfect; other languages get
plausible mouths, not right ones. It needs a clean voice without music.

**Sound and mouth.** Measured with three synthetic English voices in Chromium: the mouth follows the voice's node by about
55 ms and closes in silences, so no offset is needed. Closed lips on p, b and m are seldom right. If you do see the mouth
late and own the audio graph, delay only what goes to the speakers, never what goes to the stage:

```js
const late = new DelayNode(ctx, { delayTime: .055 });
voice.connect(late).connect(ctx.destination);   // and audio: voice for the stage
```

**Your own reader.** `bot.lips` takes any object with `open(node)`, `read(seconds)` and `close()`. `open` gets the Web Audio
node of the voice; `read` is asked for each drawing while the character talks and answers a viseme name or nothing. A reader that
throws is closed and let go, and loudness goes on.
