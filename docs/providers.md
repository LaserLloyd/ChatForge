# Providers and models

## Providers

| Provider | Base URL | API key | Default model |
| --- | --- | --- | --- |
| **Local (NPU)** | OVMS on `127.0.0.1`, started by the app | none | `OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov` |
| **StudioForge** | `http://localhost:1234/v1` by default; point it at your GPU server (`http://<host>:1234/v1`) in Settings > Providers | **required unless the server is on this PC** (`STUDIOFORGE_API_KEY`, or paste it in Settings; create one with `studioforge keys create` on the StudioForge machine) | any model the server lists |
| **MiniMax** | `api.minimax.io/v1` (International), `api.minimaxi.com/v1` (China) or a custom URL | `MINIMAX_API_KEY` | `MiniMax-M3` |
| **OpenAI** | `api.openai.com/v1` | `OPENAI_API_KEY` | `gpt-4o-mini` |
| **DeepSeek** | `api.deepseek.com/v1` | `DEEPSEEK_API_KEY` | `deepseek-chat` |
| **Custom** | any OpenAI-compatible endpoint you add in Settings | an environment variable you name, or a saved key | the models you list, or fetch with **Test** |

Each provider card in **Settings > Providers** has the base URL (MiniMax: the region), a model
picker with a custom-name field, the context window and the longest reply in tokens, the key,
**Test** (which connects, reports the latency and offers the server's model list) and **Refresh
models**. The OpenAI and DeepSeek cards link to where you get a key.

### Model lists

Providers add models over time. **Refresh models** on a card, or **Refresh all model lists** at
the top of the Providers tab, reads each provider's own `GET /models` with its saved key
(providers that need a key and have none are skipped). Models still offered keep your order, new
ones are added, ones that are gone are dropped (a default that went becomes the first model), and
non-chat models (embeddings, speech, images) are left out. *Refresh automatically once a day* is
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

1. Open Settings > Providers and the provider's card (MiniMax: pick the region that issued the
   key first).
2. Paste the key, click **Test**, then **Save key**. The status line reads "Saved in Windows
   Credential Manager".
3. Choosing a provider in the popup before its key is saved shows an inline "Add your key" card;
   after **Save & test** the pending message is sent.

Keys are stored with `keyring`, one Credential Manager entry per provider. An environment
variable named on the card (`MINIMAX_API_KEY`, `OPENAI_API_KEY`, …) takes precedence over the
saved key, and the card says so. Keys are registered with the log redactor, so they never appear
in logs, config or the JS side. MiniMax error 1004 or 2049 means the key and the region do not
match.

### Fallback for the local model

Settings > General > *When the local model fails* > **Answer with**: if the NPU model cannot
load, crashes or times out, the same message is sent to the provider you pick (StudioForge, say),
with its default model or the one you name. The popup says "Local model failed. Asking
StudioForge…", and the reply's footer ends "via StudioForge". The default is *Nothing (show the
error)*.

---
