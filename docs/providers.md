# Providers and models

## Providers

| Provider | Base URL | API key | Default model |
| --- | --- | --- | --- |
| **Local** (shown as *Local (NPU)* or *Local (CPU)*, by what this PC runs it on) | OVMS on `127.0.0.1`, started by the app | none | `OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov` |
| **StudioForge** | `http://localhost:1234/v1` by default; point it at your GPU server (`http://<host>:1234/v1`) in Settings > Providers | **required unless the server is on this PC** (`STUDIOFORGE_API_KEY`, or paste it in Settings; create one with `studioforge keys create` on the StudioForge machine) | any model the server lists |
| **MiniMax** | `api.minimax.io/v1` (International), `api.minimaxi.com/v1` (China) or a custom URL | `MINIMAX_API_KEY` | `MiniMax-M3` |
| **OpenAI** | `api.openai.com/v1` | `OPENAI_API_KEY` | `gpt-4o-mini` |
| **DeepSeek** | `api.deepseek.com/v1` | `DEEPSEEK_API_KEY` | `deepseek-chat` |
| **Custom** | any OpenAI-compatible endpoint you add in Settings | a saved key | the models you list, or fetch with **Test** |

Each provider in **Settings > Providers** opens to its model, its key, **Save & test** (which
connects, reports the latency and offers the server's model list) and **Refresh models**. Its
address (MiniMax: the region) is there too, or under *Advanced* with a custom model name, the
context window and the longest reply in tokens. The OpenAI and DeepSeek cards link to where you get a key.

### Model lists

Providers add models over time. **Refresh models** on a provider, or **Refresh all models**
under *Model lists* on the same page, reads each provider's own `GET /models` with its saved key
(providers that need a key and have none are skipped). Models still offered keep your order, new
ones are added, ones that are gone are dropped (a default that went becomes the first model), and
non-chat models (embeddings, speech, images) are left out. *Refresh once a day* is
on by default (`chat.auto_refresh_models`): a minute after ChatForge starts, then every 24 hours.

### Context windows

The context window is what a model can read at once, prompt and reply together. ChatForge keeps
one per model:

| Provider | Context window |
| --- | --- |
| **Local (NPU)** | `local.max_prompt_len`, 4096 tokens by default (1024 to 8192; the model recompiles when it changes) |
| **StudioForge** | What the server reports for each model on **Refresh models** (the context it is loaded with), capped by the card's *Context window* when you set one |
| **MiniMax** | 1M tokens, set on the card |
| **OpenAI, DeepSeek, custom** | 100k tokens (*Auto*) unless the provider reports one or you set one |

The note under the card's field says which applies, for example "Qwen3.8-27B-Q5_K_S reports 66k
tokens (from Refresh models)". On a remote provider with a known window the prompt may use the
window minus the card's *Longest reply* and a 256-token margin; on *Auto* it may use up to 100k
tokens. On the NPU the 4096 tokens are the prompt limit OVMS enforces, so the prompt may use all
but a 128-token margin and the reply is not counted against it.

### API keys

**Settings > Keys** lists every key: what it is for, whether it works, its last four characters, and when it was last
tested and used. **Set key** (or **Replace key**) shows where to get one, saves it and tests it; **Test** says in plain
words whether it works; **Remove** makes ChatForge forget it (delete it at the service as well if it should stop working
everywhere). MiniMax: pick the region that issued the key on its card in Settings > Providers first.

New to this? **Use an API key** on the first-run card explains what a key is, lets you pick a service and walks you
through it. A provider chosen before its key is saved shows the same steps in the chat, and a message that waited is
sent once the key works. A key that is refused has **Change key** and **Open keys** under the error.

Keys are stored with `keyring`, one Windows Credential Manager entry per provider, never in a file. (The dates are in
`key-status.json` in the data folder; that file holds no key and no part of one.) An environment
variable (`MINIMAX_API_KEY`, `OPENAI_API_KEY`, …) takes precedence over the
saved key, and the list says so. Keys are registered with the log redactor, so they never appear
in logs or config. MiniMax error 1004 or 2049 means the key and the region do not
match.

### Fallback for the local model

Settings > Models > *When the local model fails* > **Answer with**: if the NPU model cannot
load, crashes or times out, the same message is sent to the provider you pick (StudioForge, say),
with its default model or the one you name. The popup says "Local model failed. Asking
StudioForge…", and the reply's footer ends "via StudioForge". The default is *Nothing (show the
error)*.

---
