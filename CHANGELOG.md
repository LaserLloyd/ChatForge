# Changelog

All notable changes to ChatForge. Versions follow [Semantic Versioning](https://semver.org/):
0.x while the settings file and the add-on API may still change, with the change listed here.

## [Unreleased]

A review of installing, the first run and everyday use; the findings are in
[`docs/REVIEW-20261222.md`](docs/REVIEW-20261222.md).

### Added
- **Quick actions by typing:** `/` in an empty message box lists them, and the first letters of a word find one. A path such as
  `/etc/hosts` stays text.
- The message box is ThemeForge's `composer` part. What it did stays; besides, it keeps the keyboard in the box after a click on Send or
  Stop, a double click on Send does not stop the reply, long lines wrap again when the window is resized, and Ctrl+Z takes back
  **Attach as text**.
- **Text style** (Settings > Chat): Standard or Role play (speech, actions, thoughts, names and asides apart), and your
  own rules in JSON.
- **Show reasoning: Open**. The reasoning box shows how long the model thought, also in a reopened chat.
- A reply's text is drawn by ThemeForge's `markdown` part: tables sort and resize, long code is folded, footnotes and
  formulas, only what changed is redrawn while it streams. Untagged code blocks are no longer colored by guessing the
  language, JSON is no longer folded away, and a picture in a reply is a link (it was left out).
- **Past chats**, beside Clear chat (`Ctrl+H`): search, open and continue, rename, save as a file, delete. Kept on this PC
  only, the newest 500 (up to 500 MB). Turn it off or delete them all in Settings > Chat.
- **Settings > Keys**: every API key in one place, with what it is for, whether it works, its last four characters, last
  tested and last used; Set, Replace, Test, Remove. **Use an API key** on the first-run card explains what a key is and
  how to get one.
- A right-click menu in both windows: Cut, Copy, Paste, Select all, Copy link (also on the Menu key).
- The empty chat offers examples that suit the model in use, and says which hotkey opens ChatForge and where it waits.
- `Install ChatForge.bat --autostart`.
- Settings > General > **About ChatForge**: the version and **Check for updates** (asks github.com only when pressed).
- **Open documents folder** in Settings > Tools.
- **Search settings** (`Ctrl+F` in the Settings window): finds a setting by name or by what it does, in every section.
- `chatforge keys list|set|test|remove`: the API keys from a terminal, never shown and never taken from the command line.
- **Set up local AI**, **Change key** and **Clear chat, keep my message** on the error row, when they are the way out.
- `Install ChatForge.bat --help`; a mistyped option stops instead of being ignored.

### Fixed
- Closing ChatForge can no longer hang, with one processor core at full load, when a chat was saved at that very moment.
- The Enter that ends a word of an input method (Japanese, Chinese, Korean) no longer sends the message in WebKit windows (Linux,
  macOS), which end the word before the key. The same for Escape, Backspace and arrow up.
- `Install ChatForge.bat --ref dev`, run without the rest of the download, used the installer script of `main`.
- **Start at login** of one copy was deleted when another copy was installed with "no", uninstalled or switched off.
- An upgrade asked about starting at sign-in again after a "no", and `--yes` or Enter switched a task back on that was
  turned off in Task Scheduler. An answer once given is kept.
- The install failed when Python is in a folder with characters outside the console's character set (`C:\Users\Zoë`).
- A message sent while the window was still starting was answered but vanished from the screen.
- Two copies could end up running on one data folder; a chat file another program held at the start was written over.
- The installer overwrote a folder called `app` that was not ChatForge's, stopped when a path had characters outside the
  PC's character set, refused to upgrade a folder with an extra file in it, and failed with an old uv.
- `--purge` deleted everything in a data folder chosen with `CHATFORGE_HOME`, and keys another copy still used.
- When ChatForge could not start it said nothing. It now says why: no WebView2, an unusable data folder, a crash.
- Another program (or another Windows user's ChatForge) on port 47831 made ChatForge exit without a word.
- Closing the app during the set-up threw away the partly downloaded model; a stopped download could pass for a whole one.
- One wrong value in `config.toml` reset every setting; a locked file could be replaced with defaults.
- Downloads, providers and tools work where antivirus programs or work networks inspect HTTPS.
- **Edit** after a failed message deleted the previous question and answer; **Clear chat** then **Undo** lost a partial reply.
- Web search words, keys the app had not loaded itself and the Windows user name were written to the log.
- When a reply finished, its last line could end up just below the edge; the view now stays at the end if it was there.
- The Copy and Wrap words over a code block were too faint in the Purple theme.
- Error messages for the set-up, downloads and providers are plain sentences with a next step.
- Installing from a git worktree copied its `.git` file, which names the developer's repository folder, into the
  installed app. Neither a `.git` folder nor file is copied now, and running the installer again removes one left behind.

### Changed
- **Settings** is a list of sections with one open at a time: General, Appearance, Chat, Quick actions, Tools, Models,
  Providers, Keys, Logs. The old General tab is split over the first five; the local model's device, idle unload, prompt
  window and fallback are in Models. The window opens on General, or on Models while there is no local model yet. In a
  narrow window the list is a page of its own.
- Switches and menus in Settings save as soon as they change and say so. Text you type is saved with **Save changes**,
  from a bar that appears with the first change and counts them. A provider opens from one line that shows its model and
  whether it has a key. No setting was renamed in `config.toml` or removed.
- The popup is quieter. The message, its files, the picked quick action and Send share one box; a longer message gets the
  box's whole width. The pin is a filled icon while on. The empty chat says who answers in plain words, and only one thing
  there asks for attention at a time. A tool chip says **Web search**, not `web_search` (its own name is in the tooltip).
  Copy and Regenerate show under the latest reply, and under older ones when you point at them or Tab to them.
- On a touch screen the popup's buttons are 44 px and its fields use 16 px text.
- **Clear chat** keeps the chat in Past chats; if it cannot be saved, it stays open.
- The local provider is called Local (NPU), Local (CPU) or Local, by what the PC runs it on. Saved settings are unchanged.
- When the local AI set-up finishes, the card says so and suggests something to try. The empty chat shows the first quick
  actions; **All quick actions…** has the rest.
- The doctor no longer warns that start at login is off (it is optional), and no NPU is a warning, not a failure.

### Going back to 0.2.1
It starts on the same data folder and leaves the past chats alone, but does not show them. It forgets that past chats were
switched off, so they are on again after the next upgrade; its uninstaller does not know the `chats` folder in a data
folder chosen with `CHATFORGE_HOME`.

## [0.2.1] - 2026-11-01

### Fixed
- **Voice add-on** (`chatforge-voice` 0.1.0 -> 0.1.1): a spoken reply that failed mid-way left its speech thread
  waiting forever and could be read out a second time; the Voice panel refused to stop the microphone once
  Voice had been switched off, so it kept recording until the time limit; and a hotkey press and a panel tap
  landing together, or a very quick tap, could open two microphone streams or leave one open. `talk_start`
  and `talk_stop` are now serialised and `/api/talk/stop` always stops.
- The 0.2.0 notes said no add-on shipped. `packages/chatforge-voice` 0.1.0 (optional, installed separately) was in
  fact part of 0.2.0, and the notes now say so.
- `THIRD_PARTY_NOTICES.md` now lists the voice add-on's engines and models.
- `packages/chatforge-voice/INTEGRATION.md` is reduced to a current-state note.
- The installer example `--ref` points at an existing release tag (`v0.2.0` was never tagged; the `v0.2.0` and
  `v0.2.1` tags are created with this release).

### Changed
- **Licence: MIT No Attribution (MIT-0)**, together with `packages/chatforge-voice`. You can use,
  copy, change and ship ChatForge with no conditions; no copyright notice has to be kept. You don't
  need to credit this project — but if you do, a link back is appreciated. `LICENSE`, both
  `pyproject.toml` files (`MIT-0`) and the README say so. Releases up to 0.2.0 were MIT.

## [0.2.0] - 2026-10-18

### Added
- **Windows installer without a terminal.** Double-click `Install ChatForge.bat`: it fetches `uv` and Python 3.12 if
  they are missing, installs the app for the current user (no administrator rights), creates Start Menu and Desktop
  shortcuts, asks once whether to start at sign-in, and opens ChatForge. Run it again to upgrade.
  `Uninstall ChatForge.bat` removes the app and keeps your data unless you add `--purge`.
  See [`deploy/windows/README.md`](deploy/windows/README.md). A dormant Inno Setup file
  (`deploy/windows/chatforge-installer.iss`) wraps the same scripts for a future signed installer.
- **"Set up local AI" card** on first run: one button installs the local runtime (139 MB) and downloads the starter
  model `OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov` (0.94 GB, Apache-2.0), with one progress bar, Cancel, a check of the
  files afterwards, and two other ways in ("Use StudioForge", "Use an API key").
- **CPU fallback on Windows PCs without an NPU.** ChatForge now detects the missing NPU and runs the model on the CPU,
  labelled "slower" on the card and in the status line. The `local.device` setting is not rewritten.
- `config.example.toml` and `docs/demo-prompts.md`.
- `chatforge --version`.
- **Add-on seams** and the first add-on: the `chatforge.extensions` entry-point group, `ExtensionAPI`
  (`register_settings_section()`, `on_turn()`, `on_event()`, `on_startup()`/`on_shutdown()`, `chat`, `audio`
  placeholders), an `[extensions.<name>]` table in `config.toml`, and a generic settings card. See
  [`docs/extensions.md`](docs/extensions.md).
- **Voice add-on** `packages/chatforge-voice` 0.1.0 (optional, installed separately with
  `uv pip install ./packages/chatforge-voice`): push-to-talk with local Parakeet speech recognition and
  Chatterbox-Turbo speech on the CPU, through the `chatforge.extensions` entry point. See its README.
- `docs/PLAN-prosumer.md`: the decisions behind this release.

### Changed
- **Autostart is opt-in.** It used to be switched on silently at first run. Now the installer asks, or a one-time
  card in the popup does. `chatforge autostart enable|disable` records the answer in `config.toml`.
- **StudioForge key wording.** A key is required whenever the StudioForge server is not on this PC (StudioForge 2.0).
  A refused request now says so and names the command (`studioforge keys create`). The seed provider no longer
  claims the key is optional.
- Default theme for new installs is Glacier (existing installs keep their choice).
- Python is pinned to 3.12 or 3.13 (`.python-version`, `requires-python = ">=3.12,<3.14"`).
- The README install section is organised by platform, simplest method first.

### Upgrading from 0.1.0
- Your `config.toml` is migrated to schema 5 on the first start: `startup.autostart` keeps the value it had, the
  autostart question is marked answered (you will not be asked), and a saved `key_required = false` on the
  StudioForge row is removed so the new rule (key required off this PC) applies.
- Installed with git and `uv sync`? `git pull && uv sync` (the lock file changed: Python is now capped below 3.14).
- Nothing in your data folder (`%LOCALAPPDATA%\ChatForge`) needs to change. To go back, check out the tag
  `pre-prosumer-2026-10`; a 0.2.0 `config.toml` is read by 0.1.0 with a warning about the new keys, which it ignores.

## [0.1.0]

First tagged baseline: tray + popup assistant, OpenVINO Model Server on the Intel NPU, OpenAI-compatible providers
(StudioForge, MiniMax, OpenAI, DeepSeek, custom), nine tools, eight themes.

[Unreleased]: https://github.com/LaserLloyd/ChatForge/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/LaserLloyd/ChatForge/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/LaserLloyd/ChatForge/compare/pre-prosumer-2026-10...v0.2.0
[0.1.0]: https://github.com/LaserLloyd/ChatForge/releases/tag/pre-prosumer-2026-10
