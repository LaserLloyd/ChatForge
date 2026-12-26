# maker: its words

Every text [maker](maker.md) shows or says aloud is in `UIComponents.maker.words`, English. Pass your own as `words`;
keys you leave out stay English. `eyes`, `brows`, `mouth`, `base` and `body` also name rows of the list.

| for | keys |
|---|---|
| Buttons | `choose` `mark` `find` `sendIt` `better` `go` `cancel` `stop` `use` `save` `again` `drawIt` |
| Marking the face | `marked` `unsure` `finding` `head` `eyeL` `eyeR` `browL` `browR` `mouth` `open` |
| The choices | `kind` `eyes` `brows` `present` `covered` `none` `faceFront` `faceWide` `faceBeak` |
| Trying it | `tryIt` `talk` `listen` `think` `happy` `sad` |
| Before sending | `cost` `costPlan` `costNone` `goes` `bill` `provider` |
| Drawing | `drawing` `sheetBase` `sheetBody` `sheetMouths` `sheetEyes` `failed` |
| The list of parts | `base` `body` `drawn` `own` `noneSlot` `slotWhy` |
| Why a drawn part was turned down | `whyFlat` `whyOther` `whyColours` `whyFaceFirst` `whyOtherBody` `whyNoBody` `whyHair` `whyEyesEmpty` `whyEyesFull` `whyEyesOver` `whyNotPair` `whyFew` `whyOurs` `whyLips` `whyPeeled` `whyStillOpen` |
| What went wrong | `notPicture` `emptyPicture` `longPicture` `cantOpen` `cantRead` `elsewhere` `notRead` `noPicture` |
| The saved file | `fileName` |

| key | takes |
|---|---|
| `cost`, `costPlan` | `{n}` pictures, `{usd}` |
| `costNone` | `{n}` |
| `goes` | `{provider}`: the option, else the word `provider` |
| `bill` | `{cost}` `{goes}`: the two sentences of the question before sending |
| `drawing` | `{name}` (a `sheet…` word) `{i}` `{n}` |
| `slotWhy` | `{from}` `{why}` |
| `whyFew`, `whyOurs` | `{n}` mouths |
| `failed` | `{why}` |

- The `why…` words are also what `made.slots.….why` holds.
- `faceFront`, `faceWide` and `faceBeak` name the built-in kinds; a kind of your own in `templates` shows its `name`.
- Errors from `look`, `edit`, `onChange` and the stage are shown as they are: word them where they are thrown.
- The drop overlay and the message for a file of the wrong kind are the kit's (`filesDrop`, `filesType` in `locales/`).
- What is sent to the picture service stays English.
