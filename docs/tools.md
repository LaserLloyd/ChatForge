# Tools

## Tools

| Tool | What it does | Data from | Local model |
| --- | --- | --- | --- |
| `web_search` | Search the web for current facts, events and prices | DuckDuckGo (`ddgs`) | yes |
| `news_search` | Search recent news | DuckDuckGo | – |
| `fetch_url` | Fetch a page and return its text; private and local addresses are blocked, DNS rebinding included | the page | yes |
| `weather` | Current conditions and a 1–7 day forecast; uses your home location when no place is named | [Open-Meteo](https://open-meteo.com) (no key) | yes |
| `wikipedia` | Summary of a Wikipedia article | Wikipedia | – |
| `exchange_rate` | Convert between currencies | ECB reference rates via [Frankfurter](https://frankfurter.dev) | – |
| `current_datetime` | Local date, time and time zone | your PC | yes |
| `calculator` | Evaluate a maths expression (a whitelisted evaluator, no `eval`) | your PC | yes |
| `create_document` | Save a file the model wrote: a Word `.docx`, Excel `.xlsx` or PowerPoint `.pptx` built from Markdown, or CSV, Markdown, text, JSON, HTML or code ([details](files.md#documents-the-model-saves)) | your PC, into `Documents\ChatForge` | – |

Tools are switched on or off in Settings > General; all nine are on by default. The small local
model has a 4096-token prompt window and gets confused by long tool lists, so it is offered the
five marked *yes*; StudioForge and cloud models get every tool that is on.

**Figuring things out.** A 1.5B model often answers "I don't have real-time data" even with a
search tool on offer. Two rules in `chat/research.py` (plain pattern matching, no extra model
call) cover that:

- **Look it up first.** On the local model, a question with a clear live-data intent (weather,
  news, "latest", "price of", "right now") runs the matching tool before the model's first round,
  so it answers from the result.
- **Refusal recovery.** On any model, a reply with no tool calls that refuses in the first person
  ("I can't access real-time data", "my knowledge cut-off…") or promises a lookup it never makes
  ("let me search…") is dropped; the engine runs the lookup and the model answers again. The
  popup shows "Looking it up…" meanwhile.

**Home location and units.** Settings > General > *Your location* (a city and country, say) is
used for weather and "near me" questions when no place is named; *Units* switches the weather
between metric and imperial. Leave the location empty and the assistant asks.

---
