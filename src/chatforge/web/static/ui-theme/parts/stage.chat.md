# stage in a text chat

A [character](stage.md) for a reply that is read, not heard. Comes with the part `stage`.

**Talking without sound:** in a text chat, `const voice = bot.read()`, then `voice.add(piece)` for each piece of the reply as
it comes (cut anywhere) and `voice.end()`. The mouth keeps a reading pace (`pace`, words a second, 2.5), pauses at stops and
line ends, and takes a beat for each character of Chinese, Japanese, Thai and the like. A stream faster than that is
skimmed: no more than `behind` ms (3000) waits to be spoken, `Infinity` speaks it all. `voice.stop()`, `bot.stop()`, a
`say` or the next `read` end it at once, and later `add`s do nothing. With less motion the mouth stays still in the talking pose.

**A character in a chat app** thinks while the reply is made, talks while it arrives and rests afterwards:

```js
const reply = chat.add({ role: 'assistant' }).wait('thinking');
const off = bot.follow(reply.waiting), voice = bot.read();
stopButton.onclick = () => { stopper.abort(); voice.stop(); reply.done(); };
try {
  for await (const piece of answer(question, stopper.signal)) {
    voice.add(piece); reply.append(piece);             // the first piece ends the wait
  }
  voice.end(); reply.done();                           // it says the rest, then rests
} catch (e) { if (e.name !== 'AbortError') reply.fail(); voice.stop(); off(); }
```

`bot.follow(wait, map)` takes any [wait](waits.md). `queued` is idle; `thinking` `model` `connecting` thinking; `working`
`tool` `searching` `reading` `loading` `picture` `saving` working; `drafting` `speaking` talking; `listening` listening; a
failure shows `error` for about 4 s, then it rests, or sooner on a retry. The table is `UIComponents.stage.follows`; `map`
changes entries (`{ tool: 'thinking', queued: null }`; null leaves it as it is, a function of `{ state, phase }` decides).
Words from `read` win over thinking, working and queued until the wait's state changes; your own `state()` holds until
then too. When the wait ends, the character goes back to its own guess and finishes what it is saying; a new state (a tool call
between two pieces of text) drops what was not said yet. Each new wait needs its own `follow`. A reply that fails after its
first word has no wait left: `bot.state('error')`, and `bot.state('auto')` when it has been seen. One wait at a time:
a new `follow`, `off()`, `follow(null)` and `destroy()` let go.
