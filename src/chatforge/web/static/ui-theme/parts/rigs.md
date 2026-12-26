# rigs

Two characters for [stage](stage.md): `person` (shapes, 400 by 400, smooth) and `frog` (64 by 64 pixels, 12 drawings a second). Files: `ui-rigs.js`. Needs: stage.

```js
UIComponents.stage(host, { avatar: UIComponents.stage.rigs.person, audio });
const mine = structuredClone(UIComponents.stage.rigs.person);   // a copy to change: colours are in mine.palette
```

A rig is data, never code: parts with drawings, and what each channel does to a part. Everything special about a character, such as the frog's `ribbit` clip or the person's hair, is in its package, so a user of your app can make the same with the same format. The whole of it is in ThemeForge's `docs/RIGS.md`; the short version:

```json
{ "format": "forge-rig", "version": 1, "size": [400, 400], "focus": { "x": 200, "y": 196, "w": 320, "face": 150 },
  "parts": [
    { "id": "head", "tags": ["head"], "pivot": [200, 282], "z": 20,
      "moves": { "head.tilt": { "rotate": 6 }, "head.nod": { "y": 7 } },
      "art": { "draw": [{ "path": "M126 178C…Z", "fill": "skin" }] } },
    { "id": "mouth", "parent": "head", "z": 41, "width": 30, "swap": { "by": "mouth" },
      "arts": { "closed": {}, "small": {}, "open": {}, "wide": {}, "round": {} } } ],
  "clips": { "wink": { "length": 400, "trigger": { "state": ["eager"] }, "tracks": { "lids": [[0, 0], [120, 1], [300, 0]] } } } }
```

| | |
|---|---|
| a drawing | `draw` (SVG paths), `rows` (pixels, one letter a colour) or `image` (a picture of the package, with `crop` and `at`) |
| channels | `head.turn` `head.tilt` `head.nod` `body.lean` `body.rise` `body.turn` `eyes.x` `eyes.y` `lids` `brows.lift` `brows.tilt` `breath` `voice`, and any name of your own that a clip or an extra drives |
| `lag` | hair, ears, a tail: they arrive later and settle last |
| `extras` | small things now and then: `{ "channel": "ear.twitch", "kind": "flick", "every": [6, 17] }`; also `sway` and `puff` |
| glasses, a face mask | leave the covered part out. Talking then shows in the head, and `voice` can puff the mask |

**Do not** give a face an anger it should not have: `moods` lists the ones allowed, and the rest become neutral.
