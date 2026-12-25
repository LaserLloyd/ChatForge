# Install ChatForge

## Get started in three steps (Windows 11)

1. **Get it.** On the project's GitHub page choose **Code > Download ZIP** and extract it (a release zip,
   `ChatForge-<version>-windows.zip`, is the same thing without the developer files).
2. **Double-click `Install ChatForge`.** It needs no terminal and no administrator rights: it sets up Python and
   the app for your user, adds Start menu and desktop shortcuts, asks once whether to start with Windows, and
   opens ChatForge. (Windows may say "Windows protected your PC" because the file is not signed: **More info >
   Run anyway**.)
3. **Click "Set up local AI"** in the window. About 1.1 GB downloads (a minute on a fast connection), then type.
   Prefer a bigger model? Click **Use StudioForge** or **Use an API key** on the same card instead.

Then try the prompts in [`docs/demo-prompts.md`](demo-prompts.md). If something stops you, see [Troubleshooting](troubleshooting.md). Every method, with pros and cons, is under
[Install](#install); the installer in detail is [`deploy/windows/README.md`](../deploy/windows/README.md).

**Status:** v0.2.1, formerly *AI Chat* (existing AI Chat settings, keys and models migrate automatically).
Built and tested on Windows 11. The Intel NPU path is verified on one machine, an Intel Core Ultra 5 226V
(Lunar Lake); the CPU path was verified on a PC without an NPU. CI runs ruff and the Python unit tests on
Windows and Ubuntu, and the JS tests on Node 24. Questions and bug reports: [Contact](../README.md#license-and-contact).
See [`CHANGELOG.md`](../CHANGELOG.md) for what changed.

---

## Install

Pick your platform; the simplest method is listed first. ChatForge is a Windows desktop app.

**Ports:** none that another computer can reach. ChatForge listens only on this PC's loopback address
(`127.0.0.1`): a random port for its own window's pages, `47831` so a second launch can wake the first, and a
random port for the local model's runtime. It starts no server, so there is nothing to open in a firewall.
See [Ports](#ports) below.

### Windows

#### 1. Double-click installer (simplest)

Choose this if you want ChatForge and do not use git or Python. Download the project zip (**Code > Download ZIP**
on GitHub), extract it, double-click **`Install ChatForge`**. Or paste this into PowerShell, which does the same:

```powershell
# Download, extract and run the installer (needs only Windows 11 and an internet connection)
$zip = "$env:TEMP\ChatForge.zip"
Invoke-WebRequest https://github.com/LaserLloyd/ChatForge/archive/refs/heads/main.zip -OutFile $zip
Expand-Archive $zip "$env:TEMP\ChatForge-install" -Force
& "$env:TEMP\ChatForge-install\ChatForge-main\Install ChatForge.bat"

# Verify: prints the version, then checks the machine
& "$env:LOCALAPPDATA\Programs\ChatForge\app\.venv\Scripts\chatforge.exe" --version
& "$env:LOCALAPPDATA\Programs\ChatForge\app\.venv\Scripts\chatforge.exe" doctor
```

To try the newest changes before a release, use the `dev` branch: put `dev` in place of `main` (twice) above, or pick `dev`
in GitHub's branch menu before **Code > Download ZIP**. It upgrades the same install and keeps your data.

The installer asks once whether to start ChatForge at sign-in (`--yes` answers yes without asking, `--no-autostart`
answers no). It puts the app in `%LOCALAPPDATA%\Programs\ChatForge`; your settings, chats and models stay in `%LOCALAPPDATA%\ChatForge`.

| Pros | Cons |
| --- | --- |
| No terminal, no Python, uv or git to install first; Python 3.12 and uv are fetched if missing (uv is hash-checked) | Not signed: Windows shows a "protected your PC" warning once |
| Per user, no administrator rights; Start menu and desktop shortcuts; optional start at sign-in (asked, never silent) | Needs internet and about 200 MB of downloads the first time (plus 1.1 GB for the local model) |
| Run it again to upgrade; `Uninstall ChatForge` removes the app and keeps your data | Windows 11, 64-bit Intel or AMD only |
| Plain-text scripts you can read before running; the install log is kept | Installs a private Python environment per user, not a single `.exe` |

#### 2. From a clone with uv (developers)

Choose this to read the code, change it or run the tests.

```powershell
winget install --id Git.Git -e
winget install --id astral-sh.uv -e
# Open a new terminal window now so git and uv are on PATH, then:
git clone https://github.com/LaserLloyd/ChatForge.git
cd ChatForge
uv sync --extra dev                          # Python 3.12 is picked (and fetched if missing); about 150 MB
uv run chatforge runtime install             # the local runtime, 139 MB, SHA-256 pinned (or use the first-run card)
uv run chatforge doctor                      # checks Python, WebView2, VC++, NPU, runtime, config
.\.venv\Scripts\pythonw.exe -m chatforge --show

# Verify
uv run chatforge --version
```

Then click **Set up local AI** in the window (it skips the runtime if you already installed it).

| Pros | Cons |
| --- | --- |
| Smallest and most transparent; edit the code and run it straight away | You need git and uv first (two `winget` lines above) |
| Same `uv.lock` as the installer; `uv run pytest` runs the tests | No shortcuts or Installed-apps entry; `launchers\ChatForge.bat` is the double-click |
| Update with `git pull; uv sync` | You manage updates yourself; no uninstaller (delete the folder, see below) |

Add `--extra office` to `uv sync` if you want old `.xls`/`.ppt` attachments converted through Microsoft Office.

### Linux

**Not supported.** The code has a Linux port (X11 or Wayland through XWayland, GTK or Qt, XDG autostart) that was
written and tested headless and has **never been run on a real desktop**, there is no Linux installer, and the Intel
NPU needs a driver and device node that were not verified. If you want to try it anyway, it is `uv sync` in a clone
plus the GTK packages listed in [`docs/SETUP-LINUX.md`](SETUP-LINUX.md); expect rough edges and do not report
them as supported behaviour. Want a chat server for Linux instead? Use DisPatch (it has a Docker image) and point it
at StudioForge.

### macOS

**Not supported and untested.** There is no macOS code path (the tray, the WebView window, the Credential Manager
key store and the OpenVINO Model Server archive the app downloads are Windows and Linux only).

### Docker

**Not applicable, on purpose: there is no Dockerfile and no compose file.** ChatForge is a tray icon, a WebView2 window,
a global hotkey and Windows Credential Manager, driving an Intel NPU: none of those exist inside a container
(Docker Desktop does not expose the NPU either), and the app has no headless or HTTP mode to put behind a port. A
container with the web pages in it would only be the interface with fake data, and could be mistaken for the app. If
you want a chat server in a container, use DisPatch and point it at StudioForge.

### Ports

| Listener | Address | Why | Reachable from another PC |
| --- | --- | --- | --- |
| Pages for the popup and Settings | `127.0.0.1`, a random free port each start | The windows load their HTML from it; GET only, Host-checked | no |
| Second-launch signal | `127.0.0.1:47831` (the next free one up to `47835` when another program has it) | A second start tells the first to show the popup (it accepts the text `SHOW`) | no |
| Local model runtime (OpenVINO Model Server) | `127.0.0.1`, the first free port from `18611` | Serves the model to the app; stopped after 10 idle minutes | no |
| Everything else | none | ChatForge only makes outgoing connections: Hugging Face and GitHub for downloads, the provider you choose, the tools' public services, and GitHub when you press **Check for updates** | n/a |

### Upgrade and uninstall

| If you installed with | Upgrade | Uninstall |
| --- | --- | --- |
| The double-click installer | Settings > General > **Check for updates** says whether there is one. Run `Install ChatForge` again (a newer zip, or `git pull` in the folder you ran it from); settings and data stay | `Uninstall ChatForge` (or Settings > Apps > ChatForge): the app goes, your data stays; `--purge` also deletes `%LOCALAPPDATA%\ChatForge` and the saved API keys (kept when another copy with its own data folder still uses them) |
| A clone and uv | `git pull; uv sync` | `uv run chatforge autostart disable`, delete the clone, and delete `%LOCALAPPDATA%\ChatForge` if you want your data gone |

A first start on 0.2.0 migrates your `config.toml` in place; what changes is listed in
[`CHANGELOG.md`](../CHANGELOG.md#upgrading-from-010).

### First run

The first start writes `%LOCALAPPDATA%\ChatForge\config.toml` with the defaults (if you used AI Chat before the
rename, it migrates that instead), registers the hotkey and shows the popup. **Nothing is registered to start with
Windows unless you say yes**: the installer asks, and a source install gets the same question as a card in the popup.

With no model yet, the popup shows the **Set up local AI** card: **Set up local AI** installs the runtime and
downloads the catalog's starter model (`OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov`, 0.94 GB, Apache-2.0) with one
progress bar and a Cancel button, checks every file's SHA-256 against Hugging Face's, and points the chat at it.
**Use StudioForge** and **Use an API key** are on the same card; **Not now** hides it (Settings > Models still
downloads models). The model loads in a few seconds on a CPU and about 45 s the very first time on an NPU, which
compiles it once and caches the result. Which device it uses is said on the card and in the status line: with no
NPU it says "No Intel NPU found: runs on the CPU (slower)", and `local.device` in `config.toml` is left alone, so
a later NPU is used by itself.
