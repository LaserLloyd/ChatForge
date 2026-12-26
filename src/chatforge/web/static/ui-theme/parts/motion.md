# motion

A special movement for any character, made with sliders and a time line. Files: `ui-motion.js`, `ui-motion.css`. Needs: layers, stage.

```js
const maker = UIComponents.motion(host, { rig, clip: 'tuckIn', onSave: ({ rig, file, problems }) => store(rig) });
```

`clip` is one the character has, one of the ready ones (`nod` `shake` `hop` `lookAround` `peekaboo`), or a new name.

- **Rows:** a channel that moves (`head.nod`), a drawing that changes, something hidden, its depth, or what it is cut to. Only
  what this character has is offered.
- **Points:** double-click a row or press `+` to add one, drag to change its moment, right-click or Delete to remove. Arrow keys
  move the chosen point by 10 ms (100 with Shift); up and down change its value.
- **Record:** choose a point, then hold the record slider and move it. The time line runs until you let go, and the many points
  become the few that say the same.
- **Record** (the button): a slider for each moving row, and the movement repeats until you stop it (the button or Escape).
  Whatever you move is recorded, two at once with two fingers, or one after the other: a slider records while it is held,
  and one moved by keys until you leave it. What you do not touch stays. The whole take is one step back.
- **Marks** are names at a moment, added from "Add a row". With `sounds: { ding: 'ding.mp3', thud: () => play() }` the
  names are offered and sound when the preview passes them, not while you drag the time. The file keeps only the name; your
  app plays it for real: `bot.on('mark', ({ name }) => mySounds[name].play())`.
- Ctrl+Z and Ctrl+Y go back and forward. Below the rows it says what would look wrong: a movement that does not end at 0 jumps.
- **Files:** a movement is saved as a small `forge-clip` file and opens on another character; rows that character has no part for
  are left out and named. **Save as video** records the
  movement as a video file ([stage.film.md](stage.film.md)), where the browser can.

## The tortoise as the example

Open `UIComponents.stage.rigs.tortoise` with `clip: 'tuckIn'` (part [animals](animals.md)). What it is made of:

1. The head part has a channel of its own: `"moves": { "tuck": { "x": 15, "y": 5 } }`. Any name works.
2. `tuck` goes to a little under 0, then to 1, stays, and comes back to 0. That small step the wrong way first is what makes it lively.
3. `order` puts the head behind the shell while it slides, and lets go at the end (`null`).
4. `hide` takes it away once it is inside. Two more parts, a dark opening and a pair of eyes, are always there with `opacity: 0`;
   the channel `peek` shows them.
5. `marks` tell the app when it is hidden and when it is back, for a sound.

## Without the screen

```js
const e = UIComponents.motion.edit(rig, 'wink');
e.about({ length: 600 }); e.set('tracks', 'lids', 0, 0); e.set('tracks', 'lids', 200, 1); e.set('tracks', 'lids', 600, 0);
if (!e.check().length) rig = e.save();
const { rig: other, notes } = UIComponents.motion.apply(frog, e.file());   // the same movement on another character
```

`undo()` `redo()` `hold(true)` (many changes, one step back), `record(channel, [[ms, value], …])`, `rows()`, `offer`. Change the
words with `words` or `UIComponents.motion.words`. The stage's own `pose(clip, ms)` draws a single moment, for an export.
