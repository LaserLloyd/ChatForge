# What it looks like

<table align="center">
  <tr>
    <td align="center" width="33%"><img src="screenshots/readme/first-run-card.png" width="280" alt="The ChatForge popup on its first start in the Glacier theme: a Set up local AI card says it downloads the local runtime (139 MB) and Qwen2.5 1.5B Instruct INT4 (0.94 GB, Apache-2.0), 1.08 GB in all, that no Intel NPU was found so the model runs on the CPU (slower), and offers a Set up local AI button, Use StudioForge, Use an API key and Not now"><br><sub><b>1.</b> First start: one card, one button. On a PC without an NPU it says the model will run on the CPU.</sub></td>
    <td align="center" width="33%"><img src="screenshots/readme/first-run-download.png" width="280" alt="The same card while it works: a progress bar at 57 percent, the line Downloading Qwen2.5 1.5B Instruct INT4 at 57 percent, 82 MB per second, about 10 seconds left, and a Cancel button"><br><sub><b>2.</b> It downloads the runtime and the model with a progress bar and a Cancel button, then checks the files.</sub></td>
    <td align="center" width="33%"><img src="screenshots/readme/first-chat.png" width="280" alt="A first conversation: the user asked for a two-sentence reply politely declining a meeting invitation for Thursday, and the starter model answered in two polite sentences, signed Qwen2.5-1.5B-Instruct-int4-ov at 45 tokens per second, with Copy, Copy as Markdown and Regenerate buttons"><br><sub><b>3.</b> A first answer, on the CPU, about 45 tokens per second.</sub></td>
  </tr>
</table>

<p align="center"><em>Real captures of the running window on Windows 11 (Glacier theme, the default), taken on a PC with no NPU. The tray menu is not pictured: capturing it needs a desktop session this capture could not drive.</em></p>

## What it looks like

<table align="center">
  <tr>
    <td align="center"><img src="images/popup-reply.png" width="300" alt="The ChatForge popup in the dark LaserLloyd theme. The header chip reads Qwen2.5-1.5B with a green ready dot, beside the pin, Settings and Close buttons. A reply shows rendered Markdown: a Python code line, inline code, bold, italic and a link, a blue Note callout saying compiled NPU graphs are cached per model, a nested bullet list, a task list with one finished and one open item, and a footnote. Under it the reply is signed Qwen2.5-1.5B-Instruct-int4-ov at 14.2 tok/s with Copy, Copy as Markdown and Regenerate. At the bottom are the paperclip and quick-action buttons, the message box, Send, and a Clear chat button"></td>
    <td align="center"><img src="images/popup-light.png" width="300" alt="The same Markdown reply in the light Daylight theme: white background, dark text, a blue Note callout, the same lists, footnote, signature line and Copy, Copy as Markdown and Regenerate buttons"></td>
    <td align="center"><img src="images/popup-files.png" width="300" alt="The popup after the user asked for a document with a meeting summary. A create_document tool chip shows the file was saved, the reply says it saved Meeting summary.md in the ChatForge documents folder, and a document card for Meeting summary.md offers Open, Download and Show in folder buttons, with Copy, Copy as Markdown and Regenerate under the reply"></td>
  </tr>
  <tr>
    <td align="center"><img src="images/popup-search.png" width="300" alt="A web search answered by the small model: the user asked to search the web for running LLMs on an NPU with OpenVINO, a web_search tool chip shows the query and 5 results, and a two-line answer names the OpenVINO Model Server documentation with a numbered source below"></td>
    <td align="center"><img src="images/popup-model-menu.png" width="300" alt="The popup with the model menu open over the empty chat. Under the Local (NPU) heading are Qwen2.5-1.5B-Instruct-int4-ov (checked) and Qwen3-4B-int4-ov; under StudioForge is Qwen3.8-27B-Q5_K_S. A separator leads to Load model and Manage models"></td>
    <td align="center"><img src="images/settings-general.png" width="300" alt="Settings, General tab: the Window and shortcut card with the Ctrl+Alt+C hotkey field, a Record button and a Copilot key preset, a theme swatch grid with LaserLloyd selected among eight themes, and switches for Start at login, Sticky popup and Show the popup when a reply finishes"></td>
  </tr>
</table>

<p align="center"><em>Rendered Markdown in the dark and light themes, a document the model saved for you, a live web search, the model menu, and Settings. Rendered from the real pages against their development mock, so the content is example data.</em></p>

The popup opens at the lower right of the screen, above the taskbar: 420 × 620 until you
resize it (see [Usage](usage.md#usage)). Every answer says which model wrote it and how fast; the top of
this page shows two. An empty chat offers one-tap quick actions, and the header chip opens the
model menu:

| An empty chat: quick actions | The model menu |
| --- | --- |
| ![The popup with no messages. The header chip reads Qwen2.5-1.5B with a grey unloaded dot. The centre says "Ask anything" and "Chatting with Local (NPU) · Qwen2.5-1.5B-Instruct-int4-ov", then offers twelve quick actions in two columns: Proof this, Improve this, Check me on this, News insight, Summarize, Reply to this, Explain this, Fact-check, Make it shorter, Make it professional, Action items and Translate. The message box has the focus](images/popup-empty.png) | ![The popup with the model menu open over the empty chat. Under the Local (NPU) heading are Qwen2.5-1.5B-Instruct-int4-ov (ticked) and Qwen3-4B-int4-ov; under StudioForge is Qwen3.8-27B-Q5_K_S. A separator leads to Load model and Manage models…](images/popup-model-menu.png) |

<p align="center"><img src="images/popup-markdown.png" width="420" alt="The same Markdown reply scrolled to its start: an \"A small table\" heading over a three-column table, then a Python code block with a PYTHON label and a Copy button; a scroll-to-latest button sits at the lower right"></p>

The model menu lists only the providers that are set up, with the models you used last on top
once there are some.

Settings lists its sections on the left: General, Appearance, Chat, Quick actions, Tools, Models, Providers, Keys and
Logs.

![Settings, Models tab: the installed Qwen2.5 1.5B Instruct INT4 model with Recommended, Active and Loaded badges, 930 MB, "Compiled for NPU", its catalog note and Unload, Clear cache and Delete model buttons; a second model, Qwen3-4B-int4-ov, marked Untested with a "Use this model" button; a disk-usage bar for models, compile cache, runtime and logs; and the Local runtime card showing OpenVINO Model Server 2026.4.0 and the Visual C++ runtime installed, with a Check again button](images/settings-models.png)

| Providers — StudioForge on your own server | General — personality, instructions, tools and fallback |
| --- | --- |
| ![Settings, Providers tab, scrolled to the Cloud providers heading with the MiniMax and StudioForge cards: each has a base URL, a model picker, context window and longest reply fields, a key status line and Save & test, Refresh models and Remove key buttons](images/settings-providers.png) | ![Settings, General tab: the hotkey field with Record and a Copilot key preset, the theme swatch grid, the Start at login, Sticky popup and Show the popup when a reply finishes switches, then the Chat card with the personality and instructions boxes, the quick actions list with reorder buttons, the tools list with a Local badge on the five the small model gets and a line per tool saying what leaves the PC, location and units, and the "When the local model fails" card](images/settings-general.png) |

The screenshots are of the real pages rendered in Chromium (the engine behind WebView2) by
`node scripts/screenshots.mjs`, served from `src/chatforge/web` against the development mock
(`static/js/dev-mock.js`) with example data: the conversation, the document, the location and
the server name are made up. Re-run the script after a UI change.

---
