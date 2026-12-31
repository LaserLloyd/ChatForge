<p align="center"><img src="docs/images/icon.png" alt="The ChatForge app icon" width="112"></p>

# ChatForge

A chat assistant for the Windows notification area: press a key, ask a question, and a language model running on your own PC answers.

[![CI](https://github.com/LaserLloyd/ChatForge/actions/workflows/ci.yml/badge.svg)](https://github.com/LaserLloyd/ChatForge/actions/workflows/ci.yml)
[![License: MIT-0](https://img.shields.io/badge/License-MIT--0-green.svg)](LICENSE)

<p align="center"><img src="docs/images/chat-reply.png" width="340" alt="The ChatForge popup in its default dark theme. A question about looking after basil on a windowsill is answered with a bold summary, a table, a bulleted list and a tip box. Under the reply are Copy, Copy as Markdown and Regenerate"></p>

<p align="center"><em>The screenshots on this page use demo data: the replies come from a stand-in server with a model named demo-model, not from a real model.</em></p>

**Contents:** [What it is](#what-it-is) · [Highlights](#highlights) · [Quick start](#quick-start) · [Requirements](#requirements) · [Configuration and keys](#configuration-and-keys) · [Other tools](#how-it-fits-with-other-tools) · [Troubleshooting](#troubleshooting) · [Security and privacy](#security-and-privacy) · [Status and limits](#status-and-limits) · [Documentation](#documentation) · [How it compares](#how-it-compares) · [Contributing](#contributing) · [License and contact](#license-and-contact)

## What it is

ChatForge is a small desktop app. It sits next to the clock and opens a chat popup at the lower right of the screen. It is for people who have quick questions and do not want a browser tab, an account or a per-token bill for them.

- The local model is small (Qwen2.5 1.5B). It runs on the Intel NPU when the PC has one, and on the CPU when it does not.
- When a question needs a bigger model, you switch to your own GPU server or a cloud provider from the same menu.
- With the local model, the chat is answered on your PC. The web tools are on by default and send searches and lookups out; see [Security and privacy](#security-and-privacy).

## Highlights

### Ask from any app

`Ctrl+Alt+C` opens and closes the popup, and `Esc` puts it away. You can choose the Copilot key as the hotkey instead (not yet verified on real hardware). Replies stream in as rendered Markdown, with Copy, Copy as Markdown and Regenerate. An empty chat offers examples and one-tap quick actions such as **Proof this**, **Summarize** and **Translate**.

### Ask about your files, and get files back

<table align="center">
  <tr>
    <td align="center" valign="top" width="50%"><img src="docs/images/chat-file.png" width="300" alt="A file called seed-trays.csv is attached to the question Which seed tray germinated best. The reply names tray A and shows a table of germination rates for four trays"><br><sub>Attach a file and ask about it.</sub></td>
    <td align="center" valign="top" width="50%"><img src="docs/images/chat-document.png" width="300" alt="The user asked for a spreadsheet of seed tray counts. A Document chip shows seed-trays.xlsx was saved, and a document card offers Open, Download and Show in folder"><br><sub>A bigger model can save a Word, Excel, PowerPoint or text file for you.</sub></td>
  </tr>
</table>

You can attach text, code, CSV, JSON, PDF, Word, Excel, PowerPoint, email and pictures (20 MB per file, 10 per message). Pick them with the paperclip, drop them on the popup or paste them. Saved documents go to `Documents\ChatForge`. Details: [Files and documents](docs/files.md).

There are nine [tools](docs/tools.md): web search, news search, page fetch, weather, Wikipedia, exchange rates, date and time, calculator and create document. The small local model is offered five of them (search, fetch, weather, date and time, calculator). StudioForge and cloud models get all nine, so only they can save documents.

### Keep and find past chats

<table align="center">
  <tr>
    <td align="center" valign="top" width="50%"><img src="docs/images/past-chats.png" width="300" alt="The Past chats panel searched for the word water, listing three chats about green tea, tomato seedlings and packing for a hiking walk"><br><sub>Search, reopen, rename, save or delete old chats.</sub></td>
    <td align="center" valign="top" width="50%"><img src="docs/images/model-menu.png" width="300" alt="The model menu open over a chat, with models grouped under Local (CPU), StudioForge and Demo server, the current one ticked, and a Manage models entry"><br><sub>Switch model or provider from the header.</sub></td>
  </tr>
</table>

**Clear chat** moves the chat to **Past chats** (`Ctrl+H`). The newest 500 are kept on this PC, up to 500 MB. You can turn this off or delete them all in Settings. A long chat keeps going: the oldest turns are left out and a divider shows where. See [Using ChatForge](docs/usage.md).

### Your model, your choice

- **Local**: the starter model, or another OpenVINO model you download in Settings > Models.
- **StudioForge** (your own GPU server), **MiniMax**, **OpenAI**, **DeepSeek** or any OpenAI-compatible URL. See [Providers](docs/providers.md).
- A **fallback** provider can answer when the local model fails to load or times out.

### Settings, themes and keys

<p align="center"><img src="docs/images/settings-theme.png" width="720" alt="The Appearance section of Settings, with the list of sections and a search box on the left. Eleven theme swatches, dark and light, are shown, with Glacier selected"></p>

The Settings window lists its sections on the left, with a search box above them: General (hotkey, start at login, updates), Appearance, Chat (personality, standing instructions, past chats), Quick actions, Tools, Models, Providers, Keys and Logs. Switches and menus save as soon as you change them; text you type waits for **Save changes**. See [Settings and themes](docs/settings.md).

<p align="center"><img src="docs/images/settings-keys.png" width="720" alt="The Keys section of Settings. It says keys are kept in Windows Credential Manager. Demo server and StudioForge show Works and the last four characters of their keys, with Replace key, Test and Remove buttons. MiniMax shows Not set"></p>

<p align="center"><img src="docs/images/chat-light.png" width="300" alt="The popup in the light Daylight theme, answering a question about water temperature for green tea with a table of three kinds of tea"></p>

<p align="center"><em>One of the light themes.</em></p>

### Also

- Regenerate, edit your last message, and a right-click menu for cut, copy and paste.
- Optional offline voice, installed separately: hold `Ctrl+Alt+Space`, speak, hear the answer ([Voice](docs/voice.md)).
- Add-ons through Python entry points ([Writing an add-on](docs/extensions.md)).

## Quick start

### With the installer (no terminal)

On Windows 11, with no administrator rights:

1. On the GitHub page choose **Code > Download ZIP**. Right-click the zip, choose **Properties**, tick **Unblock** if it is there, then extract it.
2. Double-click **`Install ChatForge`**. The scripts are not signed. If Windows says "Windows protected your PC", choose **More info > Run anyway**.
3. The installer asks whether to start ChatForge when you sign in. **Enter means yes**; type `n` for no. It then opens ChatForge.
4. In the popup, click **Set up local AI**. About 1.1 GB downloads (the runtime and the model). Then type.

<p align="center"><img src="docs/images/first-run.png" width="300" alt="The popup on first start, with a Set up local AI card: it lists a 139 MB runtime and a 0.94 GB model, says no Intel NPU was found so the model runs on the CPU, and offers StudioForge or an API key instead"></p>

The installer puts the app in `%LOCALAPPDATA%\Programs\ChatForge` and adds Start menu and desktop shortcuts. Run it again to upgrade. **Uninstall ChatForge** removes the app and keeps your data. Options and other methods: [docs/install.md](docs/install.md).

### From a clone (developers)

You need git and [uv](https://docs.astral.sh/uv/) first (`winget install --id Git.Git -e` and `winget install --id astral-sh.uv -e`, then a new terminal).

```powershell
git clone https://github.com/LaserLloyd/ChatForge.git
cd ChatForge
uv sync
.\.venv\Scripts\pythonw.exe -m chatforge --show
```

Then click **Set up local AI** in the popup. No shortcuts are made; `launchers\ChatForge.bat` is the double-click.

## Requirements

- Windows 11, 64-bit Intel or AMD. An Intel NPU is optional; without one the model runs on the CPU, more slowly.
- WebView2 (part of Windows 11) for the windows.
- The Microsoft Visual C++ x64 runtime for the local model. If it is missing, ChatForge says so and links to the download.
- Internet for the first download. About 5 GB of free disk space for the app, its libraries, the runtime, the starter model and room to work.
- Linux has an untested port and macOS is not supported; see [docs/install.md](docs/install.md).

## Configuration and keys

You normally change everything in **Settings** (the gear in the popup, `Ctrl+,`, or the tray menu).

| What | Where |
| --- | --- |
| Settings file | `%LOCALAPPDATA%\ChatForge\config.toml` ([annotated example](config.example.toml)) |
| Chats, models, runtime, logs | the same folder; `CHATFORGE_HOME` moves it |
| API keys | Windows Credential Manager, never in a file |
| Saved documents | `Documents\ChatForge` |

**Keys.** The local model needs none. For other providers, open **Settings > Keys** to set, test, replace or remove a key. Only the last four characters are shown. An environment variable (`OPENAI_API_KEY`, `MINIMAX_API_KEY`, `DEEPSEEK_API_KEY`, `STUDIOFORGE_API_KEY`) takes precedence over a saved key.

The same actions work in a terminal. `keys set` asks for the key, or reads it from standard input; it is never a command-line argument.

```powershell
uv run chatforge keys list          # from a clone
uv run chatforge keys set openai

# installed with the installer
& "$env:LOCALAPPDATA\Programs\ChatForge\app\.venv\Scripts\chatforge.exe" keys list
```

## How it fits with other tools

- **StudioForge**, a separate public project, serves bigger models from your own GPU PC. ChatForge talks to it as a provider. It needs no key on the same PC and needs one from another PC.
- Any server with an **OpenAI-compatible** API can be added as a custom provider.
- ChatForge has no API of its own for other programs. To extend it, write an [add-on](docs/extensions.md).

## Troubleshooting

- **Windows blocks the installer with no "Run anyway".** Smart App Control blocks unsigned scripts from the internet. Unblock the zip before extracting it. If it still blocks, ChatForge cannot be installed this way until it is signed.
- **Nothing seems to happen.** Look for the icon next to the clock, behind the **^** arrow. If ChatForge could not start, a message box says why.
- **"Ctrl+Alt+C is in use by another app".** Change the hotkey in Settings > General.
- **The Copilot key opens Windows Search.** Choose **Copilot key** in Settings > General, or use the [PowerToys remap](docs/usage.md#the-copilot-key).
- **The model fails to load after a driver update or sleep.** Settings > Models > **Clear cache**, then **Load**.
- **"Not enough disk space" during set-up.** The runtime and model need about 3.6 GB free. Free some and press **Try again**.
- **StudioForge says no API key was sent.** Run `studioforge keys create` on that machine and paste the key in Settings > Keys.

To check the PC, run `uv run chatforge doctor` in a clone, or `chatforge.exe doctor` with the full path shown above. Before the local AI is set up it reports the runtime and model as FAIL. Logs are in Settings > Logs. More: [docs/troubleshooting.md](docs/troubleshooting.md).

## Security and privacy

**What listens.** Only this PC can connect. ChatForge binds `127.0.0.1` for the pages its windows load (random port, GET only, Host checked), for the second-launch signal (port 47831 or one of the next four) and for the local model server (from port 18611). There is nothing to open in a firewall.

**What goes out.**

- The provider you choose gets your messages and attached files. With the local model, that provider is your own PC.
- Web search, news, weather, Wikipedia and exchange rates send the query, place or currency to public services; page fetch contacts the page. With the local model, a question that clearly needs live data (weather, news, prices) starts the lookup by itself. Switch tools off in Settings > Tools.
- Downloads come from GitHub and Hugging Face. Opening the Settings window also asks Hugging Face for a list of models.
- Model lists of online providers that have a key are refreshed once a day (Settings > Providers turns this off).
- **Check for updates** asks GitHub, only when you press it.

**What is stored.** Keys stay in Windows Credential Manager and are removed from logs. Chats and attached pictures are ordinary files in your data folder; ChatForge does not encrypt them. Add-ons are Python code that runs with your rights: install only ones you trust.

`fetch_url` refuses private and local network addresses. The installer scripts are plain text and not signed.

## Status and limits

- Version 0.2.1, plus unreleased changes listed in the [changelog](CHANGELOG.md). Formerly *AI Chat*.
- Built and tested on Windows 11. The Intel NPU path was verified on one machine (Core Ultra 5 226V); the CPU path on a PC without an NPU.
- The starter model is small. It is quick, and it makes mistakes. On the NPU its prompt window is 4096 tokens. On one CPU-only PC it ran at about 45 tokens per second ([measured here](docs/demo-prompts.md)).
- The Copilot key option has not been verified on real hardware.
- The installer is not code-signed.
- Linux has never been run on a real desktop.
- Voice is push-to-talk only.

## Documentation

| Topic | Document |
| --- | --- |
| Install, ports, upgrade, first run | [docs/install.md](docs/install.md), [the installer](deploy/windows/README.md), [manual setup](docs/SETUP.md), [Linux](docs/SETUP-LINUX.md) |
| What it is and how a question flows | [docs/overview.md](docs/overview.md) |
| More screenshots (some from earlier builds) | [docs/gallery.md](docs/gallery.md) |
| Using the popup, tray and hotkeys | [docs/usage.md](docs/usage.md), [prompts to try](docs/demo-prompts.md) |
| Providers and context windows | [docs/providers.md](docs/providers.md) |
| Tools | [docs/tools.md](docs/tools.md) |
| Files and documents | [docs/files.md](docs/files.md) |
| Settings, themes, local models | [docs/settings.md](docs/settings.md), [docs/local-models.md](docs/local-models.md), [config.example.toml](config.example.toml) |
| Voice add-on | [docs/voice.md](docs/voice.md), [package README](packages/chatforge-voice/README.md) |
| Add-ons | [docs/extensions.md](docs/extensions.md) |
| Development and architecture | [docs/development.md](docs/development.md) |
| Troubleshooting | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Background and history | [RUNTIME-NOTES](docs/RUNTIME-NOTES.md), [PLAN-prosumer](docs/PLAN-prosumer.md), [PLAN](docs/PLAN.md), [research brief](docs/research-brief.md) |
| Changelog | [CHANGELOG.md](CHANGELOG.md) |
| Licences of third-party parts | [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [docs/license-notes.md](docs/license-notes.md) |

## How it compares

As of December 2026, from each product's own documentation.

| | ChatForge | [LM Studio](https://lmstudio.ai/docs/app) | [Intel AI Playground](https://github.com/intel/ai-playground) | [Copilot on Windows](https://support.microsoft.com/en-au/microsoft-copilot/getting-started-with-copilot-on-windows) | [Ollama](https://docs.ollama.com/windows) |
| --- | --- | --- | --- | --- | --- |
| Platforms | Windows 11 | macOS, Windows, Linux | Windows, Linux (experimental) | Windows app | macOS, Windows, Linux |
| Runs models on your own PC | Yes (Intel NPU or CPU) | Yes | Yes, on supported Intel and NVIDIA hardware | Not documented | Yes (NVIDIA and AMD Radeon GPUs on Windows) |
| Opens from a hotkey in any app | Yes; the Copilot key can be chosen instead | Not documented | Not documented | Yes, Copilot key or Windows key + C | Not documented |
| Serves a local OpenAI-style API | No, not for other programs | Yes | Not documented | Not documented | Yes |
| Code licence | MIT-0 | Not stated on its docs page | MIT | Not stated | MIT |

"Not documented" means that product's documentation does not say. ChatForge is the smallest of these: one small local model by default, aimed at quick questions. Pick LM Studio when you want to try many models or serve them to other programs, or when you are not on Windows. Pick Ollama for the same reasons when you also want open source: its Windows and macOS apps have a chat window, and its API serves other programs. [Jan](https://github.com/janhq/jan) is an Apache-2.0 desktop app of the same kind, with a local OpenAI-compatible server. Pick Intel AI Playground for a full application around Intel hardware. Pick Copilot when you want a Microsoft account service built into Windows. OpenAI's ChatGPT Classic app for Windows opens a companion window with Alt+Space ([help article](https://help.openai.com/en/articles/9982051-using-the-chatgpt-windows-app)); pick it when ChatGPT is the assistant you use.

## Contributing

Bug reports and ideas: [open an issue](https://github.com/LaserLloyd/ChatForge/issues). To work on the code:

```powershell
uv sync --locked --extra dev
uv run ruff check .
uv run ruff format --check .
uv run pytest -q
npm ci
node --test "tests/js/**/*.test.mjs"
```

[docs/development.md](docs/development.md) has the architecture and how to run the pages in a browser.

<!-- themeforge:start -->
## Interface

The look, the controls and some of the scripts come from [ThemeForge](https://github.com/LaserLloyd/ThemeForge) and are committed here, so nothing has to be downloaded. How the interface works and how to change it: [docs/UI.md](docs/UI.md).
<!-- themeforge:end -->

## License and contact

[MIT-0](LICENSE): use it, fork it, ship it, no notice needs to be kept. Details on dependencies: [docs/license-notes.md](docs/license-notes.md). Changes: [CHANGELOG.md](CHANGELOG.md).

Built and maintained by Laser Lloyd, [LaserLloyd.com](https://laserlloyd.com). Bugs, questions and ideas: [open an issue](https://github.com/LaserLloyd/ChatForge/issues). Email: [Lloyd@LaserLloyd.com](mailto:Lloyd@LaserLloyd.com) <!-- scrub-ok: the maintainer's published contact address, deliberate -->. More projects: [github.com/LaserLloyd](https://github.com/LaserLloyd).

## Recent updates

- **2026-12-31:** type `/` in the message box to find a quick action; the box is now ThemeForge's `composer` part.
- **2026-12-31:** closing the window no longer hangs when a chat was being saved at that moment.
- **2026-12-31:** the Enter that ends a Japanese, Chinese or Korean word no longer sends the message on Linux and macOS.
- **2026-12-31:** replies are drawn by ThemeForge's `markdown` part, with a reasoning box that shows how long the model
  thought, a role play text style and your own text rules.
