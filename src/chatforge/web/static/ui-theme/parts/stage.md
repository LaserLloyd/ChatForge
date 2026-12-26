# stage

A character in a circle that waits, listens, thinks and talks. Files: `ui-stage.js`, `ui-stage.css`. Needs: core. Ready characters: [rigs](rigs.md), [animals](animals.md). Backgrounds and overlays: [scenes](scenes.md). Movements of your own: [motion](motion.md).

```js
const bot = UIComponents.stage(host, { avatar: rigOrPicture, audio: audioElement });
```

That is the whole of level 0, and it will not change (`UIComponents.stage.contract` is 1): sound means talking, silence means waiting. `avatar` is a rig (object, or an address ending in `.json`) or any picture. `audio` is an audio or video element, a Web Audio node, a `MediaStream`, or a function that gives 0 to 1. It only listens in; your sound keeps its own way out. Firefox does not let a page read an element's loudness, so there the mouth murmurs along; a Web Audio node gives the real thing.

| Level | You tell it | It does |
|---|---|---|
| 0 | nothing | talks with the sound; waits, looks around, gets curious, bored, drowsy, falls asleep, wakes |
| 1 | `state('listening')` `thinking` `talking` `working` `error` `idle` | your word beats its guess. `state('auto')` gives the guess back |
| 2 | `mood('happy', .8)`, `look(x, y)` (-1 to 1, `null` to let go), `hear(0 to 1)` the person's voice, `level(0 to 1)` its own, `viseme('aa')`, `say({ words, visemes })`, `play('nod')`, `stop()` when talked over | finer acting. Whatever a rig cannot do is left out |

`speaking`, `hearing`, `transcribing`, `connecting`, `paused`, `offline` and their like are understood. A word it does not know means waiting.

**In a text chat** with no sound it can still think, talk and rest: [stage.chat.md](stage.chat.md).

**Sound the browser holds back:** a button on the character, one tap starts it: [stage.sound.md](stage.sound.md).

**The mouth** takes the best thing it has: `say` with timings (`words: [{ text, start, end }]` in ms, or `visemes: [[ms, 'aa']]` in the Oculus names, VRM vowels or Azure numbers), then `viseme`, then the sounds the part [lips](lips.md) hears, then loudness. `say(plan, () => audio.currentTime * 1000)` ties it to your player. With lips, three synthetic English voices in Chromium had the mouth about 55 ms behind the sound's node and closed in silences: set no offset. Closed lips on p, b and m are seldom right.

| | |
|---|---|
| options | `name`, `still` (picture to fall back on), `ring: false`, `seed`, `personality: { energy, curiosity, sleepiness, sleep: false }`, `clock: 'manual'` with `step(ms)` for tests and export, or one [clock for several](stage.film.md); `film(clip)` saves a video |
| `on(type, fn)` | `state` `clip` `mark` `tap` `ready` `error` `blocked`; returns a function that stops it |
| `supports()` | what this character and browser can do: `lips`, `channels`, `clips`, `moods` |
| also | `stage(host)` without options gives back the one that is there; `avatar(next)` and its promise `ready`, `audio(next)`, `lips(reader)`, `mic(stream)`, `idle('asleep')`, `now`, `destroy()` |
| `stage.check(rig)` | `{ rig, notes }`: a clean copy, or an error that says why not. [`{ dataOnly: true }`](stage.fail.md) for rigs from people. `stage.open(file)` for one a person chose |
| CSS | `--ui-stage-size` (160px). `--ui-stage-level` is the voice |

**Talked over:** call `stop()` and stop your player. What the player still lets out (its buffer, about a quarter of a
second) does not start the character again: after `stop()` cut off sound that was playing, the stage takes no notice of the
sound until it has been quiet for 0.12 s. The next reply moves the mouth from its first sound. `state`, `say`, `level`,
`viseme` with an open mouth and `audio(next)` end the wait at once; use one if a new reply can follow with no silence
between. An app that calls `stop()` and lets the sound play on gets a still character until the sound pauses.

**A tap** reaches your code and is never swallowed, so a button around the stage still interrupts or pauses.

**Your own character** from one picture: [maker](maker.md).

**When something fails** it ends at the still picture with the ring, `ready` is false and `bot.problem` says why: [stage.fail.md](stage.fail.md).

**On a phone:** it draws less often while little moves, stops when out of sight, behind a modal dialog or in a hidden tab ([more, and `fps`](stage.film.md)), and steps down by itself when frames take too long. A browser starts sound only after a tap; until then it waits as usual. The microphone needs https or localhost: on your own network give the server a certificate the phone trusts (`tailscale cert`, or `mkcert` with its root installed on the phone).

**Built in, do not write again:** poses that hold and then snap, blinks, breath, glances, hair that follows, nods while listening, dips on stressed words, idle moods, reduced motion (one still pose for each state).

**Do not** call `level` from a timer when you can pass `audio`. Do not blend mouths; one drawing at a time looks better. Do not put it over text.
