# Local models

## Local models

| Model | NPU | Notes |
| --- | --- | --- |
| `OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov` | **recommended, default** | Verified on the Lunar Lake NPU (Core Ultra 5 226V): 44.5 s first compile, about 3 s cached load, 42–51 tok/s, clean `hermes3` tool calls, honours the system prompt. Compile cache 306 MiB. |
| `OpenVINO/Qwen3-4B-int4-ov` | avoid | Compiles on the NPU but produces garbage output with OVMS 2026.4 (fine on CPU). Listed as *Avoid*. |

**No NPU?** The same model runs on the CPU of any 64-bit PC, slower (about 45 tokens per second on a recent desktop
CPU, in testing) and with no first-time compile. ChatForge detects a missing NPU by itself, says so on the first-run card
and in the status line ("Runs on CPU instead of NPU"), and leaves `local.device` at `NPU` so an NPU you add later
is used. To force a device, set `local.device` to `CPU` or `GPU` in Settings > Providers > Local.

Why the small one: the plan started with Qwen3-4B, but the NPU gate in
[`docs/RUNTIME-NOTES.md`](RUNTIME-NOTES.md) showed its output is corrupt on this NPU, none
of the channel-wise `-cw-` alternatives has a tool parser in OVMS 2026.4, and Qwen2.5-1.5B is
coherent, fast and calls tools cleanly. It runs with a 4096-token static prompt window, so a long
chat loses its oldest turns sooner and a long file is cut sooner (see
[Long conversations](usage.md#long-conversations)); StudioForge and the cloud models have far more room.
Any `OpenVINO/*int4-ov` Qwen export on Hugging Face can be tried from the search box; models the
catalog ([`models/catalog.toml`](../src/chatforge/models/catalog.toml)) does not know get an
*Untested* badge.

---
