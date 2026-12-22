# Troubleshooting

## Troubleshooting

- `uv run chatforge doctor` prints a pass/warn/fail table: Python, WebView2, VC++,
  the NPU device, OVMS, the config, model completeness, the compile cache, the keyring backend,
  whether a MiniMax key exists (true/false only), the hotkey, autostart, free disk and whether
  the app is running. It exits 1 on any FAIL and names the fix.
  Installed with the double-click installer? The same check is
  `%LOCALAPPDATA%\Programs\ChatForge\app\.venv\Scripts\chatforge.exe doctor`.
- Nothing happens when you open ChatForge: look next to the clock (behind the **^** arrow) for its icon. If it could
  not start, a message box says why. Running `Install ChatForge` again repairs the app and keeps your data.
- "Windows protected your PC" on `Install ChatForge`: **More info > Run anyway**. If there is no *Run anyway* (Smart App
  Control, on many new PCs, blocks every unsigned script from the internet): right-click the zip, **Properties**, tick
  **Unblock**, OK, then extract it again. If Smart App Control still blocks it, ChatForge cannot be installed this way
  until it is signed; turning Smart App Control off is your decision, and Windows may not let you turn it back on.
- "Another copy of ChatForge already has the start-at-login entry": there are two copies on this PC (an installed one and
  a clone, for example). Turn off **Start at login** in the other one first.
- Some settings went back to their standard values: `config.toml` held values that are not valid. Only those were reset,
  and the old file is kept next to it as `config.toml.<time>.bad`.
- Logs: `%LOCALAPPDATA%\ChatForge\logs\`, or Settings > Logs. Keys, web searches and your Windows user name are left out.
- "Ctrl+Alt+C is in use by another app": change the hotkey in Settings > General.
- The Copilot key opens Windows Search or Copilot instead of the popup: the hotkey is not set to
  `Copilot` (Settings > General > **Copilot key**), or, with the PowerToys remap, PowerToys is not
  running. The `Copilot` hook is unverified on real hardware; the PowerToys remap is the fallback
  (see [The Copilot key](usage.md#the-copilot-key)).
- The model fails to load after a driver update or a sleep/resume: Settings > Models > Clear
  cache, then Load. Setting a fallback provider keeps you answered meanwhile.
- The local model stops using tools, loops or answers badly in a long chat: that is the small
  1.5B model losing track of a long context. Press **Clear chat** (at the bottom of the popup), or switch
  to StudioForge or a cloud model for harder questions. To read a page, say "Fetch <url> and
  summarise it" rather than just "Summarise <url>".
- A divider says older messages are past the context window: the chat has outgrown the model's
  window, so its oldest turns are no longer sent. Press **Clear chat** to start fresh, or switch
  to a model with a bigger window ([Long conversations](usage.md#long-conversations)).
- A HEIC photo will not attach: export it as JPEG (or add `pillow-heif`). An old `.xls` or
  `.ppt` will not attach on a PC without Microsoft Office (and `uv sync --extra office`), or on
  Linux: save it as `.xlsx` or `.pptx` first.
- A model you know a provider offers is missing from the menu: **Refresh models** on its card in
  Settings > Providers (a provider that needs a key is skipped until one is saved).
- The popup comes back by itself when a reply finishes: that is Settings > General > *Show the
  popup when a reply finishes*.
- A stray `ovms.exe` after a crash: end it in Task Manager; the doctor reports it.
- `python` opens the Microsoft Store: use the Start menu shortcut, `launchers\ChatForge.bat`, or `uv run`.
- The first-run card says "Not enough disk space": the runtime (139 MB, 357 MB unpacked) and the model (0.94 GB)
  need about 3.6 GB free on the drive that holds `%LOCALAPPDATA%`; free some space and press **Try again** (a
  download resumes where it stopped).
- The first-run card or Settings says the runtime is damaged or not installed after it had worked: an antivirus program
  removed one of its files. Allow `%LOCALAPPDATA%\ChatForge\runtime` there, then press **Set up local AI** (or **Install
  OVMS**) again: it repairs the runtime.
- "This PC is missing a free Microsoft component, the Visual C++ Runtime": press **Download from Microsoft** in
  Settings > Models, run the file, then try again.
- StudioForge answers "No API key was sent to StudioForge, and it requires one": StudioForge 2.0 needs a key when the
  server is another machine. On the StudioForge machine run `studioforge keys create`, then paste the key in the card that
  appears or in Settings > Providers > StudioForge.
- The installer stopped: its log is `%LOCALAPPDATA%\Programs\ChatForge\logs\install-<time>.log`; running
  `Install ChatForge` again resumes. A proxy or firewall that blocks `github.com`, `pypi.org` or
  `files.pythonhosted.org` is the usual cause; see
  [`deploy/windows/README.md`](../deploy/windows/README.md).
