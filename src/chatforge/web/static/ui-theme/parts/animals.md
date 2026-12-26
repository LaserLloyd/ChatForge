# animals

Eleven more characters for [stage](stage.md). Files: `ui-animals.js` (about 78 KB, 16 KB sent compressed). Needs: stage.

```js
UIComponents.stage(host, { avatar: UIComponents.stage.rigs.owl, audio });
```

| Name | Drawn as | Its own movements |
|---|---|---|
| `penguin` `octopus` `tortoise` `fruitbat` `lobster` `owl` `bee` | 64 by 64 pixels, 12 drawings a second | `waddle` `ripple` `tuckIn` `flutter` `clack` `hoot` `buzz` |
| `duck` | shapes, a bill that opens (`wide-mouth`) | `quack` |
| `cat` `dog` | shapes, a muzzle, ears and a tail that follow late (`round-animal`) | `slowBlink` `wag` |
| `robot` | shapes, a face on a screen, a lamp that glows with the voice (`screen-face`) | `scan` |

They play their movements by themselves while they wait, and you can ask: `bot.play('tuckIn')`. The `marks` in them
(`quack`, `hidden`) reach your app as the event `mark`, for a sound.

**As templates:** copy one and change its numbers and colours. `cat` and `dog` share every eye, muzzle and mouth, so a bear or a
fox is another pair of ears, another palette and another tail. `structuredClone(UIComponents.stage.rigs.cat)` gives you the
copy; [RIGS.md](https://github.com/LaserLloyd/ThemeForge/blob/main/docs/RIGS.md) is the format.

**Only one of them?** Copy its file from `src/animals/` and give it to the stage as the avatar; you then need no part at all.

All are MIT-0. The seven pixel animals were made cell by cell from the Animal Friends pack of DisPatch Chat (MIT-0). None
looks angry: `moods` leaves that out.
