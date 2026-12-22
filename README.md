<p align="center"><img src="docs/images/icon.png" alt="The ChatForge app icon" width="112"></p>

# ChatForge

A chat assistant for the Windows notification area: press a key, ask a question, and a language model running on your own PC answers.

[![CI](https://github.com/LaserLloyd/ChatForge/actions/workflows/ci.yml/badge.svg)](https://github.com/LaserLloyd/ChatForge/actions/workflows/ci.yml)
[![License: MIT-0](https://img.shields.io/badge/License-MIT--0-green.svg)](LICENSE)

<p align="center"><img src="docs/images/popup-reply.png" width="320" alt="The ChatForge popup in the dark LaserLloyd theme showing a Markdown reply from the local Qwen2.5-1.5B model, with Copy, Copy as Markdown and Regenerate buttons"></p>

## Why ChatForge

- Quick questions need no account, no browser tab and no per-token bill: the model runs on your PC.
- A laptop's Intel NPU, which usually sits idle, does the work when there is one. Without an NPU the CPU does it.
- When a question needs a bigger model, switch to your own GPU server or a cloud provider from the same menu.
- Your chat stays on the machine unless you pick a provider that is not local.

## Features

**One keystroke from any app.** `Ctrl+Alt+C` (or the keyboard's Copilot key) opens a chat popup at the lower right of the screen. Escape puts it away. Answers stream in as rendered Markdown.

**A model on your own hardware.** The first-run card downloads a small local model (Qwen2.5 1.5B, about 1.1 GB with its runtime) and runs it on the Intel NPU or the CPU. Nothing is sent anywhere. Models you add yourself work the same way.

**Files in, documents out, nine tools.** Attach photos, text, code, CSV, JSON, PDF, Word, Excel or PowerPoint and ask about them. The model can search the web and news, fetch a page, look up weather, Wikipedia and exchange rates, tell the date, calculate, and save a new Word, Excel, PowerPoint or text file in `Documents\ChatForge`.

**Additionally:**
- Bigger models in the same menu: StudioForge, MiniMax, OpenAI, DeepSeek or any OpenAI-compatible URL ([Providers](docs/providers.md))
- A fallback provider for when the local model fails to load or times out ([Providers](docs/providers.md))
- Long chats keep going: the oldest turns are left out and a divider shows where ([Using ChatForge](docs/usage.md#long-conversations))
- Regenerate, quick actions, a personality and standing instructions ([Using ChatForge](docs/usage.md))
- Themes and a Settings page ([Settings and themes](docs/settings.md))
- Past chats: search, reopen, rename or export them; kept on your PC only, and easy to switch off ([Using ChatForge](docs/usage.md#past-chats))
- API keys kept in Windows Credential Manager, never in a file. **Settings > Keys** lists, sets, tests and removes them; so does `chatforge keys` ([API keys](docs/providers.md#api-keys))
- Optional offline voice: hold a key, speak, hear the answer ([Voice](docs/voice.md))
- Add-ons through Python entry points ([Writing an add-on](docs/extensions.md))

## Quick start

On Windows 11, no terminal or administrator rights needed:

1. On the GitHub page choose **Code > Download ZIP** and extract it.
2. Double-click **`Install ChatForge`**. If Windows says "Windows protected your PC" (the file is not signed), choose **More info > Run anyway**.
3. In the window that opens, click **Set up local AI**. About 1.1 GB downloads, then type.

You should now see the popup answering from the local model. `Ctrl+Alt+C` brings it back from any app. Other install paths (a clone with uv, upgrade, uninstall): [docs/install.md](docs/install.md).

## Requirements

- Windows 11, 64-bit. An Intel NPU is optional; without one the model runs on the CPU, more slowly.
- Internet for the first download. Free disk space of about 5 GB (the app and its libraries, the starter model, and room to work).
- Linux has an untested port and macOS is not supported; see [docs/install.md](docs/install.md).

## Documentation

| Topic | Document |
| --- | --- |
| Install, ports, upgrade, first run | [docs/install.md](docs/install.md), [the installer](deploy/windows/README.md), [manual setup](docs/SETUP.md), [Linux](docs/SETUP-LINUX.md) |
| What it is and how a question flows | [docs/overview.md](docs/overview.md) |
| Screenshots | [docs/gallery.md](docs/gallery.md) |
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
| Changelog (current version 0.2.1) | [CHANGELOG.md](CHANGELOG.md) |
| Licences of third-party parts | [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [docs/license-notes.md](docs/license-notes.md) |

## How it compares

As of December 2026, from each product's own documentation.

| | ChatForge | [LM Studio](https://lmstudio.ai/docs/app) | [Intel AI Playground](https://github.com/intel/ai-playground) | [Copilot on Windows](https://support.microsoft.com/en-au/microsoft-copilot/getting-started-with-copilot-on-windows) | [Ollama](https://docs.ollama.com/windows) |
| --- | --- | --- | --- | --- | --- |
| Platforms | Windows 11 | macOS, Windows, Linux | Windows, Linux (experimental) | Windows app | macOS, Windows, Linux |
| Runs models on your own PC | Yes (Intel NPU or CPU) | Yes | Yes, on supported Intel and NVIDIA hardware | Not documented | Yes (NVIDIA and AMD Radeon GPUs on Windows) |
| Opens from a hotkey in any app | Yes, and the Copilot key | Not documented | Not documented | Yes, Copilot key or Windows key + C | Not documented |
| Serves a local OpenAI-style API | No, outgoing connections only | Yes | Not documented | Not documented | Yes |
| Code licence | MIT-0 | Not stated on its docs page | MIT | Not stated | MIT |

"Not documented" means that product's documentation does not say. ChatForge is the smallest of these: one small local model by default, aimed at quick questions. Pick LM Studio when you want to try many models or serve them to other programs, or when you are not on Windows. Pick Ollama for the same reasons when you also want open source: its Windows and macOS apps have a chat window, and its API serves other programs. [Jan](https://github.com/janhq/jan) is an Apache-2.0 desktop app of the same kind, with a local OpenAI-compatible server. Pick Intel AI Playground for a full application around Intel hardware. Pick Copilot when you want a Microsoft account service built into Windows. OpenAI's ChatGPT Classic app for Windows opens a companion window with Alt+Space ([help article](https://help.openai.com/en/articles/9982051-using-the-chatgpt-windows-app)); pick it when ChatGPT is the assistant you use.

## License and contact

[MIT-0](LICENSE): use it, fork it, ship it, no notice needs to be kept. Details on dependencies: [docs/license-notes.md](docs/license-notes.md). Changes: [CHANGELOG.md](CHANGELOG.md).

Built and maintained by Laser Lloyd, [LaserLloyd.com](https://laserlloyd.com). Bugs, questions and ideas: [open an issue](https://github.com/LaserLloyd/ChatForge/issues). Email: [Lloyd@LaserLloyd.com](mailto:Lloyd@LaserLloyd.com) <!-- scrub-ok: the maintainer's published contact address, deliberate -->. More projects: [github.com/LaserLloyd](https://github.com/LaserLloyd).
