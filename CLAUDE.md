# ChatForge — notes for coding agents

ChatForge 0.2.1 is a Windows tray app (Python 3.12 or 3.13, pywebview on WebView2) with a web popup and a
Settings page in `src/chatforge/web/`. It also has a Linux port (see Platforms). README.md describes the current state; docs/PLAN.md and
docs/research-brief.md are the original plan and brief, kept for reference.

## Commands

```
uv sync --locked --extra dev          # once (add --extra office on Windows for legacy .xls/.ppt conversion)
uv run ruff check . && uv run ruff format --check .
uv run pytest -q                      # ~1 min; live NPU/MiniMax/UI tests are deselected by default
npm ci && node --test "tests/js/**/*.test.mjs"
uv run python -m chatforge.desktop.webserver --port 8765   # serve the pages in a browser (dev-mock.js; ?firstrun=1 shows the first-run cards)
powershell -File deploy/windows/build-release-zip.ps1     # the Windows release zip (dist/)
node scripts/theme_showcase.mjs        # re-render docs/images/themes/ after a theme update
```

CI (.github/workflows/ci.yml) runs exactly the ruff, pytest and node steps above on Ubuntu and
Windows, so run them before pushing.

## Platforms

Windows 11 is the verified platform. Linux (X11, or Wayland through XWayland) was ported headless
and has not been run on a real desktop; docs/SETUP-LINUX.md is the user guide. The code branches
on `sys.platform` / `os.name`, and the seams are few:

- `desktop/popup.py` (and `settings_window.py`): window placement, sticky/blur and resizing use
  `desktop/win32util.py` on Windows and `desktop/xutil.py` (pywebview's GTK backend, python-xlib;
  `app.py` sets `GDK_BACKEND=x11` so Wayland runs through XWayland) on Linux. The pure placement
  maths (`win32util.place`) is shared. `tray.py` is pystray on both.
- `desktop/hotkey.py`: `RegisterHotKey` on Windows; an X11 grab (python-xlib, `_X11Grabber`) on
  Linux. With no `DISPLAY` (Wayland-only) there is no global hotkey: the user binds a desktop
  shortcut to `chatforge --show`. The hotkey value `Copilot` (`config.parse_hotkey` returns
  `((), "Copilot")`) is Windows only: `_CopilotHook`, a `WH_KEYBOARD_LL` hook that catches
  Win+Shift+F23, swallows F23 and masks the Win key-up so Start stays closed. It is unit-tested
  with simulated events but unverified on real hardware; `chatforge doctor` probes it
  (`doctor._probe_copilot`). The PowerToys remap stays the documented fallback.
- `autostart.py`: the Task Scheduler task on Windows; an XDG `.desktop` file in
  `~/.config/autostart` on Linux (`launchers/chatforge.desktop` is the template).
- `runtime/ovms_install.py` (`host_platform()`, `PLATFORM_ASSETS`: Windows zip, Ubuntu 22 and 24
  tar.gz), `runtime/ovms_supervisor.py` (`ovms_env`, the NPU driver node) and
  `runtime/jobobject.py` (job object on Windows, parent-death signal on Linux).
- Data lives in `~/.local/share/ChatForge` on Linux (`paths.app_home`). Keys go through `keyring`
  (GNOME Keyring or KWallet) on Linux.

Windows only, by design: OCR of pictures (`ocr.py`, Windows.Media.Ocr), legacy `.xls`/`.ppt`
(and the rare `.doc`) conversion through Microsoft Office COM. `pywin32` is the optional `office`
extra, imported lazily in `attachments.py`; never import it at module level. Code that touches
Windows APIs must stay behind a platform check so the Ubuntu CI job still imports it.

## Install, first run, add-ons (0.2.0)

- `Install ChatForge.bat` + `deploy/windows/*.ps1` are the no-terminal installer (PowerShell 5.1, plain ASCII, per user,
  `uv sync --locked --no-dev --inexact`); `deploy/windows/README.md` documents it, `docs/PLAN-prosumer.md` records why. Both
  `.ps1` files are parsed by `tests/unit/test_windows_installer.py`; keep them ASCII. `chatforge-installer.iss` is dormant
  (no certificate): do not advertise it.
- `setup_local.py` is the first-run card's state machine (runtime, model, check); `runtime/npu_detect.py` decides NPU or CPU
  (a failed probe means "unknown", never "absent"; the first load waits for it, `LocalModelManager._settle_device`).
- Autostart is opt-in: `startup.autostart` defaults to false and `autostart_asked` records the answer; never call
  `autostart.enable` without a user action. `chatforge autostart enable|disable` records the answer in `config.toml`
  (`--no-record` for the uninstaller, `--record-only` for the installer's "no"). The task name is shared by every copy on
  the PC: never delete or replace one without the ownership check (`_is_foreign_task`). Before running the installer,
  the uninstaller or the app on a PC with a real install, set `CHATFORGE_HOME`, `-InstallDir`, `-ShortcutDir`, `-DataHome`
  and `-UninstallKeyName`; never `-Purge` there.
- Chats: `chat/engine.py` puts chats on and off the screen, `chat/history_store.py` keeps the past ones. A chat is written to
  its new place before its old one is touched, and a save that failed must be seen to have failed (`_write` returns it).
  Never log a title or text. A new file or folder in the data folder goes in `paths.py`, in the uninstaller's `$DataItems` /
  `$DataFiles` and in the table in `docs/development.md`.
- Failures a user sees are a plain sentence plus the next step: `runtime/trouble.py` for downloads and installs,
  `llm/errors.py` for providers, `app.tell_start_failure` when there is no window yet.
- `extensions.py` is the add-on socket (`chatforge.extensions` entry points); its API is documented in
  `docs/extensions.md` and is version 1: change it with the CHANGELOG.
- Settings file is TOML (`config.example.toml` is validated by a test); schema version is in `config.SCHEMA_VERSION` with
  a `migrate_raw` step per bump.

## UI styling: ThemeForge

UI styling uses ThemeForge 2.5.0 (default theme for new installs: Glacier) in `src/chatforge/web/static/ui-theme/` (read
`src/chatforge/web/static/ui-theme/README.md` before writing CSS). Both page heads carry the
theme block: `ui-theme.js` first and blocking, `ui-theme-base.css` + `ui-components.css` before
the app's CSS, `ui-theme.css` after it, `ui-components.js` deferred. Build from its tokens and
`ui-*` classes, never write colour literals, never edit that folder; update it from a ThemeForge checkout with
`python -m forgeui refresh <this folder> --branch <branch>` (parts in `forgeui.json`; `python scripts/themeforge/check.py`
verifies the copy). The text of a reply and its reasoning box are the kit's `markdown` and `thinking` parts, with marked,
DOMPurify and highlight.js in `ui-theme/vendor/`; `js/markdown.js` only sets their options. The app's own
theme settings (default theme, opt-in themes, storage key) live in
`src/chatforge/desktop/theme.py`; the static server writes them onto each page.
`tests/unit/test_theme.py` fails if a bundle file was edited by hand.

## Conventions

- Python: ruff (line length 100, rules E F W I UP B SIM), `from __future__ import annotations`,
  structlog logging, no new dependencies without a reason in the commit message.
- JS: ES modules, no build step, no inline scripts (the CSP forbids them), vendored libraries in
  `web/static/ui-theme/vendor/` are never edited.
- Personal data never goes in the repo (see .gitignore): settings, keys, conversations, logs and
  models live under `%LOCALAPPDATA%\ChatForge`.
- Element ids in the pages are an API: chat.js, settings.js, the Python bridge and the JS tests
  all look them up. Keep them when moving things around.

## Working in parallel

The file sets are disjoint enough for several agents at once: popup (index.html body, app.css,
chat.js, chat.test.mjs), settings (settings.html body, settings.css, settings.js,
settings.test.mjs), rendering (markdown.js, util.js, their tests), Python packages, docs. Keep
the page `<head>` blocks and `desktop/theme.py` with whoever owns the theme bundle.
