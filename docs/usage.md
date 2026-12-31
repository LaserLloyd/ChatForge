# Using ChatForge

## Usage

Installed with the double-click installer: use the Start menu or desktop **ChatForge** shortcut. From a clone:

```powershell
.\.venv\Scripts\pythonw.exe -m chatforge --show     # start and show the popup
.\.venv\Scripts\pythonw.exe -m chatforge --hidden   # start in the tray (what autostart runs)
.\.venv\Scripts\pythonw.exe -m chatforge --settings # start and open Settings
```

`chatforge --version` prints the version. `launchers\ChatForge.bat` does the first one;
`launchers\ChatForge Autostart.bat` turns start at login on or off. Starting a second copy just brings the running popup up.

- **Popup.** `Ctrl+Alt+C` or a tray click. The header chip shows the provider and model with a
  status dot (grey unloaded, amber loading or compiling, green ready, red error). The chip
  shows the model's name only; the provider, the full model id and, for the local model, when it
  unloads and which device it runs on are in its tooltip. The status line under the header shows
  only while the model is loading or compiling (a countdown: "Compiling for NPU 0:12 / ~0:45"
  the first time, "Loading… ~3 s" after), when it failed, or in the last minute before the idle
  unload ("Unloads in 40 s"); the rest of the time it is hidden. The header also holds the pin,
  Settings and Close.
  Enter sends, Shift+Enter adds a line, Stop cancels, and a counter appears near the
  4000-character limit on the typed text (`chat.max_prompt_chars`; attached files have their own
  limit). The **Clear chat** button at the bottom of the popup, in the composer's footer row
  beside that counter, starts over with an empty conversation and puts the popup back at its
  default size; the old chat goes to [Past chats](#past-chats), and a toast offers **Undo** for 6 seconds (not once you have sent a new message).
  A paste that takes the box past the limit is kept, with a toast offering **Attach as text**
  to move the pasted part into a `pasted-text.txt` attachment instead. With the local
  model selected, opening the popup starts loading it in the background.
- **Sticky.** The popup stays up while you work in other windows, until you close it (Escape or
  ×) or press the hotkey (or the Copilot key) again. The pin in the header shows it and turns
  it off: then the popup also hides when you click away. Settings > General has the same
  switch (`ui.sticky`, on by default).
- **Resizing.** Drag the dotted grip in the popup's top-left corner, or its top or left edge;
  the bottom-right corner stays in place. The popup keeps that size (`ui.width` and
  `ui.height` in the config) every time it opens, also after a restart. Double-click the grip,
  or press **Clear chat**, for the default 420 × 620. Dragging the header still moves the
  popup until it is put away; it always opens in its corner.
- **Attaching files.** The paperclip opens the Windows file dialog; you can also drop files
  anywhere on the popup or paste them. Each file becomes a chip above the message. See
  [Files and documents](files.md#files-and-documents).
- **Model menu.** Click the header chip. A **Recently used** section at the top lists the last
  three models you used. Below it are the local models and every provider that can answer now:
  StudioForge (on this PC it needs no key; on another PC it appears once its key is saved) and each provider with a saved or environment key; the provider in
  use stays listed even without a key. With more than 8 models the menu gets a **Filter models**
  box at the top. At the bottom: Load or Unload model (when the local model
  is selected) and Manage models…, which opens Settings.
- **Replies.** Tables, fenced code with copy buttons and syntax highlighting, footnotes and
  callouts, sanitised with DOMPurify. **Text style** in Settings > Chat: Standard (quotations and asides in colour) or
  Role play, plus your own rules in JSON. Tool calls appear as chips with a result summary; a
  reasoning box (for models that send their reasoning) sits over the answer, folded unless **Show reasoning** says
  otherwise; a document the
  model saved appears as a card. **Regenerate** on the latest reply asks again for the same
  message and files, in place of that reply; if the new answer fails, or you stop it before it
  says anything, the old reply comes back. Links open in your default app (web links in the
  browser, `mailto:` links in the mail app), never in the popup.
- **Copy and Edit.** Every reply has **Copy**, which puts rich text (formatted, for Word or an
  email) and plain Markdown text on the clipboard, and **Copy as Markdown**, which puts the
  Markdown only. Your own messages have **Copy** too, and the last one has **Edit**: it takes
  that message and everything after it out of the conversation and puts the text (and its quick
  action) back in the box to change and send again. Attached files are not brought back; add
  them again.
- **When something goes wrong.** The error row under a failed message has **Retry**, **Open
  logs** (the log folder) and **Copy details** (the error, the model and the time, for a bug
  report), plus the button that fixes it when there is one: **Set up local AI** (your message is
  sent when the setup finishes), **Change key**, or **Clear chat, keep my message**.
- **When a reply finishes.** If the popup was put away while the model was answering, it comes
  back in its corner when the reply finishes or fails, without taking the focus, and stays up
  until you click into it. A reply you stopped does not bring it back. Turn this off with
  Settings > General > *Show the popup when a reply finishes*.
- **Tray menu.** A status line, then Open chat (also a left click on the icon), Settings, **Load
  model** (while the local model is neither loaded nor loading), **Unload models** (frees the
  local model or cancels its load, whichever provider is selected), Open logs folder, Start at
  login, **Restart** and Quit. Restart starts a new copy hidden in the tray and quits this one
  the normal way; if the new copy cannot start, a tray message says why and this one keeps
  running. Quit unloads the model and ends `ovms.exe`.

### Keyboard

| Keys | In the popup |
| --- | --- |
| `Enter` / `Shift+Enter` | Send / new line |
| `Esc` | Close an open menu or Past chats; else stop a running reply; else hide the popup (so a second press hides it after a stop) |
| `Ctrl+N` | Clear chat (with Undo) |
| `Ctrl+H` | Open Past chats; `Up` and `Down` go through the list |
| `Ctrl+L`, or `/` outside a text box | Focus the message box |
| `Ctrl+Shift+C` | Copy the latest reply, formatted |
| `Ctrl+,` | Open Settings |
| `Ctrl+M` | Open the model menu |
| `Up` in an empty box | Bring back your last message to edit and send again |

Right-click (or the Menu key, or `Shift+F10`) has Cut, Copy, Paste and Select all in text boxes, Copy and Select all in
replies, and Copy link on a link, in both windows. For a picture on the clipboard press `Ctrl+V`.

### Past chats

**Past chats**, beside **Clear chat**, lists the chats you put away, newest first. A chat goes there when you press
**Clear chat** or open another one; a reply that is still being written is stopped, and what it said so far is kept.

- **Open** one by clicking it: it is the chat on screen again, and you can go on with it. It stays in the list, marked
  *Open now*.
- **Search** looks for every word you type in the titles and the messages (and in the names of attached files, not in
  their text).
- The **⋯** button has **Rename** (an empty name goes back to the first words of the chat), **Save as file** (a Markdown
  file in your documents folder, with the usual **Open** and **Show in folder**) and **Delete** (it asks first, and
  there is no undo).
- **Undo** after **Clear chat** puts the chat back on screen and takes it out of the list.

They are kept on this PC only, one file per chat, with their pictures: the newest 500 chats and at most 500 MB, and the
oldest go first. A file that is damaged is counted at the bottom of the list and left alone; the others are not
affected. If a chat cannot be saved (a full disk), **Clear chat** says so and leaves it on screen.

Settings > Chat > *Past chats* turns this off and has **Delete all past chats**. Off, a chat you clear is gone once
**Undo** is; the chats kept so far stay, and stay as they are, until you delete them (ChatForge offers that when you turn it off).

### The empty chat

An empty chat offers three or four examples that suit the model in use: writing, explaining and a sum for a small local
model; also a document, a web search and a file for a cloud or larger one, as far as those tools are on. A click puts the
example in the message box, to change or send. A line under it names your hotkey and says where ChatForge waits: next
to the clock, behind the **^** arrow.

### Quick actions

An empty chat (at start and after every **Clear chat**) shows the first few one-tap prompts; the lightning button
next to the paperclip opens the whole list at any time, and so does typing `/` in an empty box. Pick one, paste your text (or a link for
the news and fact-check actions) and press Enter. Your message shows only what you pasted, under
the action's name; the model gets the action's instructions with it.

| Action | What comes back |
| --- | --- |
| **Proof this** | The corrected text in a copyable block, then a list of the changes |
| **Improve this** | A clearer, tighter version in a copyable block, then what changed |
| **Check me on this** | A 1–5 score for each of Specific, Measurable, Achievable, Relevant, Time-bound and Actionable, a blunt cynical review with the three fixes that matter most, and a stronger rewrite to copy |
| **News insight** | Summary, context, who benefits and who loses, claims against evidence and spin, a credibility read and what to watch next |
| Summarize, Reply to this, Explain this, Fact-check, Make it shorter, Make it professional, Action items, Translate | What the name says; rewrites come back in a copyable block |

Rewrites keep the form of your text: plain text stays plain, the same paragraphs and list markers,
quotes, dashes, spelling and tone, and no emojis unless yours had them. After a reply finishes,
ChatForge also corrects those surface conventions inside the copyable block itself, for models
that ignore the instructions. Actions that don't need the internet run without tools. Edit, add
or hide actions, and put them in order with the up and down buttons, in Settings >
*Quick actions*; **Restore defaults** brings the built-in ones back (it asks first).

### The Copilot key

The Copilot key sends `Win+Shift+F23`, which Windows registers for itself, so `RegisterHotKey`
cannot take it, and the Settings picker for that key only lists packaged, signed apps. ChatForge
has two ways round that:

- **The `Copilot` hotkey (no extra software).** In Settings > General, press **Copilot key**
  beside the hotkey field (or put `Copilot` in `ui.hotkey`) and Save. ChatForge installs a
  low-level keyboard hook (`desktop/hotkey.py`) that catches `Win+Shift+F23`, opens the popup
  and keeps the Start menu from opening. It swallows only the F23 key, never a modifier.
  **Windows only, and not yet verified on real hardware in this release**: if the key still
  opens Windows Copilot or Search, or the Start menu appears, use the PowerToys remap below.
  `chatforge doctor` reports it on its Hotkey line (it installs and removes a throwaway hook),
  and the log says "Copilot key hooked", or why it could not be.
- **PowerToys, the fallback.** PowerToys Keyboard Manager catches the key first: remap the
  shortcut `Win (Left) + Shift (Left) + F23` to `Ctrl+Alt+C` and turn on PowerToys *Run at
  startup*. Keep the hotkey at `Ctrl+Alt+C` for this. The steps are in
  [`docs/SETUP.md` §8](SETUP.md#8-open-chatforge-with-the-copilot-key-optional).

### Long conversations

Every model has a context window, the most it can read at once (see
[Context windows](providers.md#context-windows)). Before each request ChatForge fits the conversation into
it. Nothing is summarised, so fitting costs no extra model call, only a size estimate:

- **Always sent:** the personality and instructions, your new message, and this turn's tool
  calls and results (long results are shortened to share the room).
- **Left out first:** old tool results are cut to 300 characters, then the oldest whole turns are
  left out. The most recent turn with attached files goes last, so follow-up questions about a
  file still work.
- **What you see:** a divider above the first message the model still sees, reading "Older
  messages are past the context window (too long for context)". The model is told that earlier
  messages were cut, so it asks rather than guesses. The divider survives a restart and goes
  away with Clear chat.
- **A message too long on its own:** its attached files are shortened first, each with a note,
  then the end of the message is cut. The model sees "… (Too long for context: the rest of this
  message was cut.)" and the message's time line in the popup shows *(Too long for context)*.
- **Errors:** a message is refused when the personality, instructions and tool list fill the
  whole window (the hint says to shorten them or switch to a model with a bigger window), or,
  more rarely, when this turn's own tool calls and results do not fit even with each result cut
  to 120 characters (the hint says to start a new chat, ask for less or switch to a cloud
  model). If a server still says the prompt is too long, ChatForge leaves out the older half of
  the remaining turns and tries once more.

---
