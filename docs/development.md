# Development and architecture

## Development

```powershell
uv run ruff check .
uv run ruff format --check .
uv run pytest -q                 # unit tests (live and UI markers deselected)
npm ci; npm run -s test:js                   # Markdown, bridge, settings and chat tests in jsdom

$env:CHATFORGE_LIVE_NPU = "1"; uv run pytest -m live_npu -s   # real OVMS + NPU
uv run pytest -m live_minimax -s                              # needs a MiniMax key
uv run pytest -m ui -s                                        # launches the app, temp home
```

Use `uv run ...` throughout: on a stock Windows install bare `python` can be the Microsoft Store stub.
The first-run cards can be tried in a browser with `?firstrun=1` on the mock's URL. The UI can be developed in a normal
browser against `dev-mock.js` with `uv run python -m chatforge.desktop.webserver --port 8765`, which serves the pages
the way the app does; the magic words that drive it ("search",
"document", "overflow", "fallback", attached files and more) are listed at the top of
`dev-mock.js`. CI (GitHub Actions) runs ruff, the unit tests on Ubuntu and Windows, and the JS
tests on Node 24.

## Architecture

One process, several threads:

| Thread or process | What runs there |
| --- | --- |
| Main thread | `webview.start()`: the popup window (`index.html`) and the Settings window (`settings.html`) |
| Core thread | One asyncio loop: `chat.engine` → `llm.providers` → `runtime.manager` → `ovms_supervisor` → `ovms.exe`; the tools, `models.*` and the downloader |
| Events thread | `EventSink` → `window.run_js`, with 50 ms coalescing (Python → JS) |
| Tray, hotkey and single-instance threads | The notification-area icon and menu, the global hotkey, "bring the running copy up" |
| Static server | `127.0.0.1:<random port>` serving `src/chatforge/web` with a CSP and `no-cache` |
| `ovms.exe` | A child process under a kill-on-close job object, so it cannot outlive the app |

- `setup_local.py` is the first-run "Set up local AI" state machine (runtime, model, check, ready), `runtime/npu_detect.py`
  finds out whether an NPU exists so the model runs on the CPU when it does not, and `extensions.py` is the add-on socket
  ([`docs/extensions.md`](extensions.md)).
- `src/chatforge/app.py` wires it; `desktop/bridge.py` is the `js_api` contract (every call
  returns `{ok, ...}` or `{ok: false, error}`), `desktop/events.py` the event stream.
- `runtime/ovms_supervisor.py` spawns `ovms.exe`, polls readiness and records the per-model
  compile cache (`runtime/compile_cache.py`). `runtime/manager.py` serialises load, lease and
  unload; `runtime/idle.py` is the idle reaper.
- `llm/client.py` is one OpenAI-compatible SSE client for local and remote providers alike, with
  per-provider quirks for body shaping, error mapping and reasoning fields;
  `llm/model_refresh.py` reads and merges the providers' model lists.
- `chat/engine.py` is the agent loop (events `chat.start` … `chat.done`, with `chat.context` when
  the conversation is fitted, and Regenerate), `chat/history.py` fits a conversation into a
  model's window, `chat/conversation.py` keeps and saves it, `chat/history_store.py` keeps the past chats,
  `chat/research.py` holds the
  look-it-up-first and refusal rules, and `chat/prompts.py` builds the system prompt
  (personality, date, tool guidance, home location, your instructions).
- `attachments.py` reads attached files as text and holds them until the message is sent;
  `images.py` checks, cleans and stores attached pictures, and `ocr.py` reads the text in them
  with Windows OCR for models that cannot see pictures.
- `models/` holds the scan-based registry, the resumable Hugging Face downloader, search and the
  badge catalog (`catalog.toml`); `tools/` the nine tools and their registry, with
  `tools/documents.py` saving documents, and `tools/doc_*.py` building `.docx`, `.xlsx`, `.pptx`
  and `.html` files from Markdown with the standard library only.
- `autostart.py` registers the start-at-login task; `desktop/icon.py` draws the app and tray
  icons.
- `web/` is the UI: `chat.js` (the popup, attachments, document cards and the context divider),
  `keycard.js`, `history.js` (past chats), `welcome.js` (the empty chat's examples), `settings.js`, `markdown.js` (the options of the reply's text) and the `ui-theme` bundle, whose
  `markdown` and `thinking` parts draw a reply with marked, DOMPurify and highlight.js (`ui-theme/vendor/`).

### Data folder

Everything the app writes lives outside the repo, in `%LOCALAPPDATA%\ChatForge` (or
`CHATFORGE_HOME`). The repo's `.gitignore` also blocks stray copies of `config.toml`,
`conversation.json`, `chats/`, `state.json`, logs and models, so personal settings never get committed.

| Path | What lives there |
| --- | --- |
| `config.toml` | Settings, including the recently used models (no secrets) |
| `state.json` | Last-used times, compile records, launch hashes |
| `conversation.json` | The current conversation, with the text of attached files and where the model's view of it starts |
| `chats\` | Past chats, one JSON file each: a first line with title, dates and pictures, then the conversation ([`chat/history_store.py`](../src/chatforge/chat/history_store.py)) |
| `chats\pictures\` | Copies of the pictures past chats use; one that none of them uses is deleted |
| `attachments\` | Pictures attached to the chat on screen (a version before past chats empties it of all others) |
| `key-status.json` | When each API key was last tested and used (never the key) |
| `running.lock` | Held by the running copy, so two never write in one data folder |
| `downloads.json` | Model downloads in progress, so they resume after a restart |
| `models\` | Models and their JSON sidecars |
| `runtime\` | OVMS and its downloaded zip |
| `cache\ov\` | NPU compile blobs (about 306 MiB per model) |
| `logs\` | The app's log and `ovms.log` (the model server), rotated |
| `webview\` | The WebView2 profile |
| `ChatForge.vbs` | The script the start-at-login task runs |
| `app-icon-v2.ico` | The window and taskbar icon, drawn on first start |

Documents the model saves go to `Documents\ChatForge`, outside this folder.

Start at login is the "ChatForge" logon task in Task Scheduler (per user, no admin), in
[`autostart.py`](../src/chatforge/autostart.py). Ten seconds after you sign in, on battery too, it
runs `wscript.exe` on `%LOCALAPPDATA%\ChatForge\ChatForge.vbs`, which starts the app hidden in
the tray. If Task Scheduler refuses the task, a copy goes in your Startup folder
(`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`) instead; `chatforge autostart
enable` (or turning start at login off and on) replaces a Startup-folder copy with the task.

The task has the same name for every copy of ChatForge on the account. Whose it is, is read from the script it runs:
a copy never replaces or deletes an entry that starts one with another data folder, and the uninstaller also leaves an
entry that starts another install with the same data folder.
