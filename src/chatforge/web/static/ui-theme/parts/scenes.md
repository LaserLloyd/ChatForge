# scenes

What is behind a character and in front of it. Files: `ui-scenes.js` (data only). Needs: stage.

```js
const bot = UIComponents.stage(host, { avatar, back: 'meadow', front: 'thinking' });
await bot.scene('back', 'night');            // a ready scene
await bot.scene('back', '/office.webp');     // a picture
await bot.scene('front', videoElement);      // your own element: a video, a picture, anything
await bot.scene('front', null);              // nothing
```

| Behind | In front |
|---|---|
| `meadow` `night` `underwater` `room` `code` | `rain` `snow` `confetti`, `thinking` (only while it thinks or works), `asleep` (only while it sleeps) |

- One thing behind and one in front at a time. Both are cut to the circle and take no clicks.
- A scene behind takes the place of the character's own backdrop and of its parts with the tag `background` or `ground`.
- **A character that is a flat picture covers what is behind it.** Characters drawn in parts, or made by the maker with a
  cut-out body, do not.
- A video is yours: start it, mute it and loop it yourself. A video with a see-through background works where the browser plays it.
- Without the part you can still give `scene` a picture, an element or a scene package of your own.
- With less motion a scene stands still. A scene that will not load or draw is left out and reported as the event `error` with
  `where: 'scene'`; the character goes on.

**Your own scene** is data, drawn by the same code as a character: copy one from `src/scenes/` and see "A scene" in
[RIGS.md](https://github.com/LaserLloyd/ThemeForge/blob/main/docs/RIGS.md). Draw what drifts twice, one length apart, and move it by
that length: then nobody sees the seam. The channel `voice` is the loudness of the voice, 0 to 1.
