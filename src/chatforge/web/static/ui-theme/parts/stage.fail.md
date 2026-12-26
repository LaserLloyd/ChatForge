# stage when something fails

A [character](stage.md) never leaves a hole in the page. Comes with the part `stage`.

**When something fails** it ends at the still picture with the ring, and `error` fires once: a package that is broken or too new, a picture that does not load, three drawing errors in a row. A picture with no layers moves its head a little and leaves talking to the ring; so does a mouth under 12 px.

```js
if (!(await bot.ready)) console.log(bot.problem);        // { where: 'avatar', word: 'load', error }, or null when all is well
bot.on('error', ({ where, word, error }) => {});         // the same, once; also for a scene and for sound
```

| `word` | Meaning |
|---|---|
| `format` | not a character package, or a broken one |
| `version` | made for a newer ThemeForge, or no version |
| `large` | too many parts, pictures or shapes, or too heavy |
| `address` | a picture address it does not take: another site, none, or not inside with `dataOnly` |
| `load` | the package or a picture did not come |
| `canvas` `drawing` | this browser gives nothing to draw on; three faults in a row while drawing |

`where` is `avatar`, `drawing`, `scene` or `audio`. `bot.problem` is about the character only; the next `avatar()` clears it.
`error.message` is for a log, in English: show people words of your own.

**Rigs that people send:** `UIComponents.stage.check(rig, { dataOnly: true })` throws (`error.word` is `address`) unless every
picture is inside the package as `data:`, so that a stored rig cannot ask another address for anything. Keep `{ rig }` of what
it returns, not what came in. `stage.open(file)` does this by itself. A server that stores rigs has to check for itself.
