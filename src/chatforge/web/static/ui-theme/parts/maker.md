# maker

One picture in, a character for [stage](stage.md) out. Files: `ui-maker.js`, `ui-maker.css`. Needs: stage (`stage.css` too).

```js
UIComponents.maker(host, {
  picture: '/bots/robin.png', name: 'Robin',
  look: ({ picture, prompt, signal }) => post('/api/avatar/look', { picture, prompt }, signal),              // a vision model's text
  edit: ({ pictures, prompt, aspect, area, signal }) => post('/api/avatar/edit', { pictures, prompt, aspect, area }, signal),   // a picture: data: address or Blob
  price: .043, plan: true, provider: 'MiniMax',
  onAccept: ({ rig }) => save(rig)                  // JSON with everything in it: UIComponents.stage(el, { avatar: rig, audio })
});
```

**It works with neither `look` nor `edit`, and then nothing leaves the page.** The person puts boxes on the eyes, brows and mouth; the maker closes the face over behind them, cuts them out of the picture, adds mouths and closed eyes in the picture's colours, and shows it moving at once. On clean, flat drawings that is often enough.

| lend it | it can also |
|---|---|
| `look` | put the boxes there itself, choose the kind of face, and see what is hidden by sunglasses or a mask |
| `edit` | have better parts drawn: up to 4 pictures (blank face, body, six mouths, closed eyes). It says how many and about what they cost, and sends nothing before the person agrees |

`look` answers with text or an object, `edit` with a `data:` address, a Blob or `{ b64_json }`. **Keys stay on your server.** Both are your functions, so any service fits; `forgeui/avatar.py` has them ready for MiniMax to copy, and `docs/AVATARS.md` says how to join it to an app with its own bots.

**Every drawn part is checked by code before it is used** (flat background, still the same picture, nothing cut off, all six mouths there). One that fails is left out with the reason next to it, the rest are kept, and its place is filled from the picture. A call is sent once: a failed drawing may have been paid for, so only the person can press *Draw again*.

| | |
|---|---|
| options | `picture` (address or Blob), `name`, `look`, `edit`, `price` (dollars for one picture; 0 shows none), `plan` (says a subscription pays), `provider`, `template`, `templates`, `size` (768, the longer side in dots), `words`, `onAccept`, `onChange` |
| returns | `picture(next)`, `find()`, `draw(['mouths'])`, `marks` (read or set), `made` (`{ rig, slots }`), `busy`, `ready`, `destroy()` |
| `slots` | `base` `body` `eyes` `brows` `mouth`: `from` is `drawn`, `own` or `none`, and `why` a sheet was turned down |
| kinds of face | `flat-front-face`, `wide-mouth`, `beak`. They are data (`UIComponents.maker.templates`): places, limits of movement, words for the drawing. Pass your own as `templates` |
| texts | all in `UIComponents.maker.words`, English; pass translations as `words`: [maker.words.md](maker.words.md) |

**What it repairs in a drawn sheet by itself:** lips with an outline on a face that has none are taken off, only the opening of
the mouth stays; closed eyes keep the lids and lose loose strokes; a lash in the brow's box closes with the eye; a tongue in the key
colour becomes a tongue. What it cannot repair it turns down with a reason and uses its own shapes: look at **Talk** and at a
blink before you accept.

**What to give it:** one face from the front, both eyes to be seen, not cut off at the top, on a plain background. From the side or with hair across the eyes it still works, only less well. Set a feature to *Covered* or *None* and the character talks with its head instead. Pixel art comes out as a smooth picture; for true pixels write the rig by hand.

**Before you send someone's picture anywhere, say where it goes** (the maker does, in its cost line), and keep the still picture until the person presses *Use this one*.

**On a phone** building takes one to a few seconds after each change; the finished character is as light as any other.

**From the command line:** `python -m forgeui avatar robin.png` opens the maker on your own computer.

**Do not** call `edit` in a loop until it looks right. Do not publish characters made from pictures that are not yours.
