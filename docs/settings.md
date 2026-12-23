# Settings and themes

## Settings

Settings are stored in `%LOCALAPPDATA%\ChatForge\config.toml` (set `CHATFORGE_HOME` to move the
whole data folder; `CHATFORGE_<SECTION>__<KEY>` environment variables override single values).
Secrets are never written there.

| Tab | What you can change |
| --- | --- |
| **Models** | Installed models (set active, load, unload, delete, clear compile cache), disk usage, the OVMS runtime card (install, re-check), Hugging Face search with badges (*Recommended*, *Supported*, *Untested*, *Avoid*), downloads with progress, cancel (after a confirmation) and resume |
| **Providers** | Local: device (NPU, GPU, CPU) and `max_prompt_len` (reload required). Model lists: refresh all, refresh once a day. One card per provider: base URL (MiniMax: region), model, context window (with what the provider reported for the selected model), longest reply, API key (its last four characters are shown) with Save key, Test, Refresh models and Remove key. Add a custom OpenAI-compatible provider; custom ones can be removed |
| **Keys** | Every API key in one list: what it is for, whether it works, its last four characters, last tested and last used; Set, Replace, Test, Remove; where keys are kept, with a button to open Windows Credential Manager |
| **General** | Idle unload minutes (0 = never), max prompt characters (200 to 4,000,000, the typed text), hotkey (text such as `Ctrl+Alt+C`, or press **Record** and then the keys; the **Copilot key** button fills in the `Copilot` preset, Windows only; conflicts are reported), theme (a grid of swatch cards: Glacier by default for new installs, LaserLloyd and its light partner, and the nine core ThemeForge themes; see [Themes](#themes)), show reasoning, **Personality** and **Instructions**, start at login (off until you turn it on), sticky popup (stays open until closed or the hotkey is pressed again), show the popup when a reply finishes, the nine tools, home location and units, the local-model fallback, whether [past chats](usage.md#past-chats) are kept (on; with **Delete all past chats**), and the quick actions (reorder, **Restore defaults**). **Open documents folder** shows the files the model made. **About ChatForge** has the version and **Check for updates** (asks github.com, only when you press it). Unsaved changes are flagged beside **Save**, and **Revert** puts the saved values back; the theme and start at login apply at once and are not part of Save |
| **Logs** | The last 500 redacted lines with a level filter and a text filter, auto-refresh, Copy, Open folder, **Copy diagnostics** (a redacted report for bug reports: versions, the runtime state, the active provider and model, `config.toml` with key-like values removed, and the last 50 log lines) and **Open config folder** |

**Personality and instructions.** The *Personality* box is the system prompt: who the assistant
is and how it sounds (leave it empty for the default, a concise desktop assistant). The
*Instructions* box holds standing directions sent with every message, such as facts about you and
how you like answers; they go last in the system prompt, under "The user's instructions (follow
them in every reply)". Each box takes up to 20,000 characters, and both count against the model's
context window, which matters most on the 4096-token local model.

**API keys** live in Windows Credential Manager (Windows Credentials, the entries with `ChatForge` in the name), never
in a file. Set, test and remove them in Settings > Keys, or in a terminal with `chatforge keys list`,
`chatforge keys set openai` (asks for the key, or reads it from stdin), `chatforge keys test openai` and
`chatforge keys remove openai`. All copies of ChatForge on your Windows account share these keys.

[`config.example.toml`](../config.example.toml) is an annotated example of the whole file (it is TOML, and the
only settings file ChatForge reads). Three settings are only in `config.toml`: `tools.attachment_max_chars` (the most text one attached
file contributes, 200,000 characters by default), `tools.documents_dir` (where documents are
saved; empty means `Documents\ChatForge`) and `tools.block_private_addresses` (the guard that
keeps `fetch_url` away from private and local addresses). The Settings page shows the last two
but refuses to change them.

---

### Themes

The look comes from **ThemeForge**, the shared theme system of the LaserLloyd apps: a public MIT-0
repo, [github.com/LaserLloyd/ThemeForge](https://github.com/LaserLloyd/ThemeForge).
`src/chatforge/web/static/ui-theme/` is its drop-in bundle (ThemeForge 2.1.0), copied verbatim
and never edited; both pages load its `ui-theme.js`, `ui-theme-base.css`, `ui-components.css`,
`ui-components.js` and `ui-theme.css`. `tests/unit/test_theme.py` checks every file against the
checksums in the bundle's own `files.json`. To update the themes, run

```powershell
python src/chatforge/web/static/ui-theme/update.py            # latest release
python src/chatforge/web/static/ui-theme/update.py --check    # only report whether there is one
python src/chatforge/web/static/ui-theme/update.py --ref vX.Y.Z  # pin a release
```

It replaces the files the bundle owns, verifies each one against the release's `files.json`
and refuses a copy that was edited by hand. Nothing else changes: ChatForge's own settings are
`THEME_SETTINGS` in `src/chatforge/desktop/theme.py` (the default theme, the opt-in themes it
offers, the storage key), and the app's server writes them onto each page, listing every core
theme in the bundle's `themes.json`. So a new core theme is in the picker on the next page
load; an opt-in one appears once it is added to `opt_in` there. Code blocks are coloured by the
theme as well, and the windows open in the theme's colour.

The picker offers LaserLloyd, LaserLloyd Light and the nine core themes; new installs start on Glacier (an existing install keeps its choice). Electric
Yellow and Night Red are opt-in themes in the bundle that ChatForge does not offer by default.

<p align="center"><img src="images/themes/gallery.png" alt="A grid of ten theme cards, two per row. Each card is titled with the theme's name, has its one-line description and a few sample components in that theme's colours (tabs, a toggle, a button, tags, a code block, a table, form fields or an alert): Purple, Midnight Gold, Glacier, Forest, Paper, Daylight, Electric Yellow, LaserLloyd, LaserLloyd Light and Night Red" width="600"></p>

| Theme | Kind | What it looks like |
| --- | --- | --- |
| [Purple](images/themes/purple.png) | core, dark | Violet accent and soft lavender text on deep indigo. The base theme |
| [Midnight Gold](images/themes/midnight-gold.png) | core, OLED | Warm gold on true black, for OLED screens |
| [Glacier](images/themes/glacier.png) | core, OLED | Ice-blue text and signature on true black, with a deep teal accent. Calm. The default for new installs |
| [Forest](images/themes/forest.png) | core, OLED | Pale sage and lichen with bark browns on true black. Earthy |
| [Paper](images/themes/paper.png) | core, light | Warm parchment with ink-brown text, a serif for prose and a blue-black ink accent |
| [Daylight](images/themes/daylight.png) | core, light | Clean white with a blue accent |
| Slate | core, dark | Cool grey-blue ground with a steel-blue accent and compact geometry |
| High Contrast | core, dark | White on black with yellow actions, solid colours and strong edges |
| High Contrast Light | core, light | Black on white with blue actions: the light partner of High Contrast |
| [LaserLloyd](images/themes/laserlloyd.png) | opt-in, dark | Laser blue on near-black graphite, from the author's site. Offered by ChatForge; the default before 0.2.0 |
| [LaserLloyd Light](images/themes/laserlloyd-light.png) | opt-in, light | The light partner of LaserLloyd: laser blue on cool off-white. Offered by ChatForge |
| [Electric Yellow](images/themes/electric-yellow.png) | opt-in, dark | Acid yellow on graphite with tight radii and crisp strokes. Not offered by default |
| [Night Red](images/themes/night-red.png) | opt-in, OLED | Low-blue-light night theme: ember text on true black, no blue in any colour. Not offered by default |
