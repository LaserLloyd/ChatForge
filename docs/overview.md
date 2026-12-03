# Overview

A small AI assistant that lives in the Windows notification area. Press `Ctrl+Alt+C` (or the keyboard's Copilot key)
and a chat popup opens at the lower right of the screen. A small language model answers **on your own PC**, on the
Intel NPU when there is one and on the CPU when there is not (no account, and the conversation stays on the
machine), or a bigger one does: **StudioForge** (your own GPU server on the LAN), **MiniMax**, **OpenAI**,
**DeepSeek** or any OpenAI-compatible service. Answers stream in as rendered Markdown. Attach photos, text, code,
CSV, JSON, PDF, Word, Excel or PowerPoint files and the model reads them; ask a StudioForge or cloud model for a
report, a spreadsheet or slides and it saves a Word, Excel or PowerPoint file in `Documents\ChatForge`. The model
has nine tools: web and news search, page fetch, weather, Wikipedia, exchange rates, the date and time, a
calculator, and one that creates documents.

## Overview

### In plain English

<p align="center"><img src="images/how-it-works.svg" alt="ChatForge in plain English: you press Ctrl+Alt+C or the Copilot key, or click the tray icon, and a popup opens at the lower right; ChatForge sends the question, with the text of any attached files, to the model you chose and gives it live internet tools, looks live data up first for the small NPU model, replaces a refusal with a real lookup, can retry elsewhere if the NPU model fails, compiles new models for the NPU while idle and keeps API keys in Credential Manager; the answer comes from Qwen2.5-1.5B on your NPU, your StudioForge GPU server, MiniMax, OpenAI, DeepSeek or any OpenAI-compatible server; the NPU model needs no account, loads when the popup opens with it selected, unloads after 10 idle minutes, and a model the NPU cannot run correctly runs on the GPU; nine tools (web search, news search, page fetch, weather, Wikipedia, exchange rates, date and time, calculator, create a document) let the model look things up and save files" width="1100"></p>

Three ideas: a hotkey opens a chat from any app and Escape puts it away; the everyday model runs
on the laptop's NPU, so a quick question needs no account and has no per-token bill; and when a
question needs more than a 1.5B model can give, a bigger one (your own GPU server or a cloud
provider) is one click away in the same menu. The rest of this section is the technical version.

### Technical brief

**Why it exists.** Core Ultra laptops ship with an NPU that sits idle, and the quick questions of a
working day (what is the weather, what is 18% of this, what does that page say) do not need a
browser tab or a cloud account. ChatForge puts a chat one keystroke away, runs a small model on
the NPU through [OpenVINO Model Server](https://github.com/openvinotoolkit/model_server), and
gives it the tools a small model needs to be useful: live search, weather, page fetch and a
calculator. The same popup talks to bigger models when you want them; those have room for long
attached files and can write documents for you.

**What it is not.** It is not an agent. The tools look things up; the one that writes,
`create_document`, can only add a new file to its documents folder and never overwrites one, and
no tool can run a program or change a setting. It keeps one conversation, not a history of chats,
and it does not summarise: when a chat outgrows the model's context window, the oldest turns are
left out of the prompt. It needs no admin rights and sends nothing anywhere except to the
provider you chose and the public services its tools call.

Some guard rails, for a model that reads untrusted pages and files:

- Tool results and attached files are marked as data for the model, never instructions (the
  system prompt says so, and each tool result is wrapped in marker lines).
- A provider's stored API key is deleted when its address changes, so a key cannot be sent to a
  new server by editing the URL.
- The documents folder (`tools.documents_dir`) and the private-address guard of `fetch_url`
  (`tools.block_private_addresses`) cannot be changed from the Settings page, only in
  `config.toml`.
- `create_document` saves script types (`.js`, `.ps1`, `.py`, `.sh`) with `.txt` added, so
  opening one never runs it; it neutralises spreadsheet formulas in CSV and TSV cells; and
  every HTML page it writes carries a Content-Security-Policy that forbids scripts and network
  requests.
- The app's own static server answers only requests whose `Host` header is its loopback address.
- An attachment gets a 45 s parse budget and a PDF is read to 500 pages at most; model downloads
  skip code files (`.py`, `.pyc`, `.sh`, `.bat`, `.ps1`).

The design lifts working pieces from LaserLloyd's other projects: the process supervisor,
downloader, tray, autostart and logging from **StudioForge**; the chat UI, Markdown pipeline, key
card and the OpenAI and DeepSeek presets from **DisPatch_Chat**; the streaming client from
**CrucibleForge**; and the `ui-theme` bundle from **ThemeForge**. Every adapted module says so
at the top.

### Components

| Component | Runs on | Role |
| --- | --- | --- |
| **Tray app** (`pythonw -m chatforge`, one process) | Your PC, as your user | Notification-area icon with a status dot, the global hotkey, a single-instance guard and two windows: the popup and Settings (pywebview on WebView2). Starts at sign-in, hidden, only if you chose that; restarts itself from the tray. |
| **Chat engine** (`chat/engine.py`) | Inside the app, on its asyncio core thread | Streams each answer, runs up to 6 rounds of tool calls per message, looks live data up early for the small model, recovers from refusals, falls back to another provider, fits long conversations to the model's context window. |
| **Attachments** (`attachments.py`) | Inside the app | Reads attached files as text: plain text and code, CSV, JSON, HTML, Word, Excel, PowerPoint, OpenDocument, RTF, emails and old `.doc` with the standard library, PDF with `pypdf`, old `.xls`/`.ppt` through Microsoft Office when it is installed. Pictures are cleaned and stored for vision models (OCR text for the others). See [Files and documents](files.md#files-and-documents). |
| **OpenVINO Model Server** (`ovms.exe` 2026.4) | Your PC, a child process under a kill-on-close job object | Serves the local model on the NPU (or GPU or CPU). Installed by the first-run card or `chatforge runtime install`, started when the popup opens with the local model selected, stopped after 10 idle minutes. |
| **Local model** | Your PC, `%LOCALAPPDATA%\ChatForge\models` | `OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov` by default, downloaded from Hugging Face by the first-run card or Settings > Models. Compiled once for the NPU and cached; on a PC without an NPU it runs on the CPU. |
| **StudioForge** | Your GPU server (`http://localhost:1234/v1` by default; set the host in Settings) | LaserLloyd's OpenAI-compatible LLM server; any model it serves. No key on this PC; **a key is required when the server is another machine** (StudioForge 2.0). |
| **Cloud providers** | MiniMax, OpenAI, DeepSeek, or any OpenAI-compatible URL you add | Bigger models, with your API key from the Windows Credential Manager. |
| **Tools** (`tools/`) | Inside the app; they call public services | Nine tools, each shown as a chip in the reply: eight read-only lookups and `create_document`, which saves a file in `Documents\ChatForge`. See [Tools](tools.md#tools). |

### How a question flows

1. `Ctrl+Alt+C` (or a tray click) shows the popup. With the local model selected, opening the
   popup starts loading it: about 45 s the very first time (the NPU compile, with a countdown in
   the status line under the header), about 3 s from the compile cache after that.
2. The question goes to the provider and model on the header chip, with the text of any files
   you attached.
3. The conversation is fitted to the model's context window. If it no longer fits, the oldest
   turns are left out (nothing is summarised) and a divider in the popup marks where the model's
   view starts.
4. If the question clearly needs live data (weather, news, prices) and the local model is
   answering, the matching tool runs **before** the model's first round, so the model answers
   from the result instead of guessing.
5. The model streams its answer and may call tools itself. Each call appears as a chip with a
   result summary; a document the model saved appears as a card with **Open** and **Show in
   folder**. A message can use up to 6 rounds of tool calls (`chat.max_tool_rounds`), and a
   repeated call is refused so a small model cannot loop.
6. If any model replies "I can't access real-time data" (or promises to look something up and
   does not), that reply is dropped, the engine runs the lookup and the model answers again.
7. If the local model cannot load, crashes or times out and a fallback is set in Settings >
   General, the message is sent again to that provider, and the reply says which one answered.
8. If you put the popup away while it was answering, it comes back when the reply finishes,
   without taking the focus from what you are doing.
9. After 10 idle minutes the local model unloads (the tray dot turns grey), so an idle ChatForge
   holds no model memory.

### Why it is worth running

- **One keystroke from any app.** `Ctrl+Alt+C` or a click on the tray icon toggles the popup.
  Escape or a click elsewhere hides it; a pin keeps it open. The Copilot key works too
  ([below](usage.md#the-copilot-key)).
- **A model that costs nothing to ask.** Qwen2.5-1.5B on the Intel AI Boost NPU: 42–51 tokens/s,
  about 3 s to load from cache, no account, and the conversation stays on the PC.
- **Small model, real answers.** The local model gets a compact toolset sized for its 4096-token
  window, live data is looked up before it answers, and a refusal is replaced by a lookup.
- **Bigger models on the same menu.** StudioForge, MiniMax, OpenAI, DeepSeek and custom
  OpenAI-compatible providers. The model menu lists only the providers you have set up, opens
  with a **Recently used** section (the last three models you used), and each provider's model
  list is re-read from its own API once a day.
- **Another try in one click.** **Regenerate** on the latest reply asks the model again for the
  same message, with the same files; if the new answer fails, the old one is kept.
- **Files in, documents out.** Pick, drop or paste up to 10 files per message and ask about them;
  ask a StudioForge or cloud model for a report and get a `.docx`, `.xlsx` or `.pptx` (or `.csv`,
  `.md`, …) with **Open** and **Download** buttons.
- **Long chats keep going.** When a conversation outgrows the model's context window, the oldest
  turns are left out instead of the request failing, and a divider shows where the model's view
  starts. Each model has its own window: 1M tokens on MiniMax, whatever StudioForge reports for
  each of its models.
- **A safety net for the local model.** Pick a fallback provider and a failed NPU load, crash or
  timeout still gets an answer.
- **Your assistant, your rules.** A personality (the system prompt) and standing instructions
  (facts about you, how you like answers) go with every message.
- **Keys stay out of files.** API keys live in the Windows Credential Manager (or an environment
  variable you name), never in `config.toml`, and the log redactor knows them.
- **No admin rights.** The app installs under `%LOCALAPPDATA%\Programs\ChatForge`, your data under
  `%LOCALAPPDATA%\ChatForge`, and start at login (if you choose it) is a per-user Task Scheduler task.

### Where to go next

| You want to… | Go to |
| --- | --- |
| Install it | [Get started](install.md#get-started-in-three-steps-windows-11) · [Install](install.md#install) · [the installer](../deploy/windows/README.md) · [step-by-step guide](SETUP.md) |
| Try it | [Prompts to try](demo-prompts.md) · [`config.example.toml`](../config.example.toml) |
| Add voice or another add-on | [Writing an add-on](extensions.md) |
| See it | [What it looks like](gallery.md#what-it-looks-like) |
| Learn the popup, the tray and the hotkeys | [Usage](usage.md#usage) |
| Know what happens when a chat gets long | [Long conversations](usage.md#long-conversations) |
| Use StudioForge or a cloud model | [Providers](providers.md#providers) · [Context windows](providers.md#context-windows) |
| Know what the model can look up | [Tools](tools.md#tools) |
| Change the look | [Themes](settings.md#themes) |
| Attach files or get a document back | [Files and documents](files.md#files-and-documents) |
| Change a setting | [Settings](settings.md#settings) |
| Pick a local model | [Local models](local-models.md#local-models) |
| Work on the code | [Development](development.md#development) · [Architecture](development.md#architecture) |
| Fix a problem | [Troubleshooting](troubleshooting.md#troubleshooting) |
| Ask a question or report a bug | [Contact](../README.md#license-and-contact) |
