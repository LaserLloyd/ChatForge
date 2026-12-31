# composer: keys, sending meanwhile, drafts, menus, phones

The rest of [composer.md](composer.md).

| Option | Meaning | Default |
|---|---|---|
| `modEnter` | `'line'`: where Enter sends, Ctrl or Command and Enter breaks the line | `'send'` |
| `queue` | `true`: people can send while an answer comes, for a server that keeps the order. Stop stands in the place of Send while there is nothing to send, else beside it | off |
| `drafts` | where text and quotes are kept: `{ get(chat), set(chat, { text, at, quotes }), clear(chat) }`, promises too; `false`: nowhere. **Where several people use one device, say it**: by itself it is one store for the browser. What comes late never goes over what was typed meanwhile | this browser |
| `use` | elements the page has already: `{ field, attach, send, stop }`. They take their part in the box and keep their id, their picture and what listens to them. So the box can stand in the page before any script runs. With a `stop` of yours it takes the place of Send while an answer comes, also without `queue` | made here |
| `titles` | `{ attach, send, stop }`: what a button says under the pointer, as with its key: "Send (Enter)" | its name |
| `canSend({ text, files })` | false: Send is off and Enter does nothing, as over a limit. `refresh()` asks again when the reason lies outside the box | |
| `onBusy()` | Enter was pressed while an answer comes, without `queue`: say so | |
| `onUp()` | arrow up in an empty field, as to edit the last message. Return false and the key does what it always does | |
| `longText` | characters, or a function. A paste that makes the text longer goes in whole, and a line offers it as a file; `longTextName` is its name (`pasted-text.txt`). `onLongText({ text, attach })` asks in your own way | off |

**Several people on one device:** `composer.reset()` when one leaves: text, quotes and files of every conversation are gone from the page, and nothing is written any more for who left. Then `chat = …` for the next one.

**Files that come another way:** `files: { choose() {} }` opens a dialog of your own (a desktop app's), and `composer.files.have([{ name, size, type, result }])` shows what it brought. `chip`, `onRemove` and `failed` giving false: [files.md](files.md). With `onRefused`, `maxFiles` counts what is there already.

**Your own place for drops:** `files: { zone }`, an element; a hidden one takes none, where the app has an overlay of its own. `composer.take(files)` gives the box files by the same rules (`accept`, `maxSize`, `onRefused`). `composer.refresh()` asks `thumbs` again, as when somebody switches pictures off.

**A menu while one types.** `'/'` counts at the start of the text, other signs anywhere but inside a word or an address. The list is an array, searched here, or `(query) => list`, a promise too, for a server; or `{ items, label, first }` (`label` may be a function), `first: true` for "at the start only".

| In an entry | |
|---|---|
| `label` `hint` `icon` or `picture()` | what it shows |
| `words` `group` `disabled` | more to find it by; a heading; greyed out |
| `insert` | what is written; without it the sign and the label |
| `run(composer)` | does something instead, and what was typed for it goes |

Those chosen and still in the text come as `mentions`: `{ id, label, sign }`.

**On a phone** it moves up by what the keyboard covers, and the messages over it get the rest. For that it stands at the end of a column that is as high as the screen: `display: flex; flex-direction: column; block-size: 100dvh`, the messages with `flex: 1; min-block-size: 0; overflow: auto`.
