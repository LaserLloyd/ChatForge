# stage and blocked sound

A [character](stage.md) whose sound the browser holds back until a tap. Comes with the part `stage`.

```js
const bot = UIComponents.stage(host, { avatar, unmute: true });             // or unmute: 'Tap to hear me'
audio.play().catch((e) => { if (e.name === 'NotAllowedError') bot.blocked(() => audio.play()); });   // works without the option too
bot.on('blocked', ({ blocked }) => { if (blocked) showCaptions(); });
```

`bot.blocked(retry)` puts a button low on the character, inside its circle. A tap, Enter or Space resumes the Web Audio
the stage listens to and calls `retry` inside the tap, which is what browsers ask for. A `retry` that throws or rejects
brings the button back (not with an `AbortError`: a newer sound took its place). It also goes when the stage hears sound, at `stop()`, and at `bot.blocked(false)`: call that if
your sound starts by another way that the stage does not hear. The press is the button's own: no `tap` event, and a button
around the stage does not get it. Under 140 px only the sign shows; the words are still its name.

**By itself**, with `unmute` set, it comes in one case: `audio` is a Web Audio node, its context is not running, and for
0.6 s the app has been saying something (`say`, `level`, `viseme` or `state('talking')`). A context that only idles,
`read()` and `follow()` never bring it. It goes when the context runs. An audio or video element is not watched: a browser
that blocks it rejects `play()`, so call `blocked` there. So does a `MediaStream`.

A tap on the button can only resume what the stage knows. Resume a second context of your own in `retry`.
