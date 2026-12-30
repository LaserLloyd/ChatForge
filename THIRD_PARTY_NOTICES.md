# Third-Party Notices

## Vendored Libraries

The following libraries are vendored in `src/chatforge/web/static/ui-theme/vendor/`, each folder with its
`LICENSE` and a `SOURCE.json` naming its origin (they come with ThemeForge's `markdown` part):

- **marked** 18.4.5 - MIT License
- **DOMPurify** 3.5.2 - Apache-2.0 OR MPL-2.0 License (taken as Apache-2.0)
- **highlight.js** 11.13.0 - BSD-3-Clause License

## Code Adapted From

This project includes code adapted from the following repositories (all MIT License, owned by LaserLloyd):

- **StudioForge** (`src/studioforge/`) - Configuration, paths, logging, autostart, supervisor patterns
- **DisPatch_Chat** (`frontend/static/js/`) - chat UI patterns;
  (`backend/app/llm_api.py`) - the OpenAI and DeepSeek provider presets
- **CrucibleForge** (`crucibleforge/api.py`) - LLM streaming client and SSE handling

Each adapted function carries an "Adapted from" comment indicating the source.

## UI Theme

- **ThemeForge** 2.5.0 (https://github.com/LaserLloyd/ThemeForge, public repository) - UI design system copied verbatim
  - `src/chatforge/web/static/ui-theme/` contains the complete theme bundle, unedited (a
    theme update, `python src/chatforge/web/static/ui-theme/update.py`, replaces the files it
    owns); ChatForge's own settings are in `src/chatforge/desktop/theme.py`
  - It draws the text of replies and the reasoning box, and colours highlighted code (no highlight.js theme is shipped)
  - MIT-0 License, owned by LaserLloyd

## Runtime Dependencies

The following are downloaded and used at runtime (not redistributed):

- **OpenVINO Model Server** 2026.4.0 - Apache-2.0 License
  - Downloaded from: https://github.com/openvinotoolkit/model_server/releases
  - Used for local NPU inference

- **Qwen Models** (OpenVINO-optimized versions) - Apache-2.0 License
  - Downloaded from: https://huggingface.co/OpenVINO/
  - Used for local inference on NPU

## Installed Dependencies

Python dependencies are installed by pip/uv and imported at runtime (not redistributed
here). Most are permissively licensed (MIT, BSD, Apache-2.0, PSF); the exception worth
naming:

- **pystray** - LGPL-3.0 License
  - The tray-icon library, used unmodified as an installed import
  - If you redistribute a bundled or frozen build that embeds it, the LGPL's
    relinking obligation is yours to satisfy (see README › License)

## Voice add-on (packages/chatforge-voice, optional)

The add-on is installed separately (`uv pip install ./packages/chatforge-voice`) and is not part of the core.
Its Python dependencies are installed by pip/uv and its speech models are downloaded by the user, on request,
from the Voice panel (or `chatforge-voice models download`) after the sizes and licences are shown. None of
them are shipped in this repository.

- **forge-voice-core** - MIT License
  - The speech engine package, taken from https://github.com/LaserLloyd/DisPatch_Voice (public repository,
    `main` branch), whose LICENSE reads "MIT License, Copyright (c) 2026 Laser Lloyd"
- **sounddevice** - MIT License
  - Audio capture and playback; bundles PortAudio on Windows
- **onnx-asr** - MIT License
  - Runs the Parakeet model
- **NVIDIA Parakeet TDT 0.6B v2** (int8 ONNX export by istupakov) - CC-BY-4.0 License
  - Speech recognition. Attribution required: "Speech recognition: NVIDIA Parakeet TDT 0.6B v2 (ONNX int8
    export by istupakov), licensed under CC-BY-4.0, run through onnx-asr (MIT)." The Voice panel shows it
    before the download
- **Chatterbox-Turbo** (ONNX q4) by Resemble AI - MIT License
  - The spoken reply
- **Silero VAD** (snakers4/silero-vad) - MIT License
  - Detects speech in the recording
- **Smart Turn v3.2** (pipecat-ai/smart-turn-v3) - BSD-2-Clause License
  - Detects the end of an utterance

## Data Services

The tools call these public APIs at run time (no key; nothing is stored beyond a short cache):

- **Open-Meteo** (weather and geocoding) - data licensed CC BY 4.0; "Weather data by
  Open-Meteo.com" is credited in every weather result
- **Wikipedia** (page summaries) - text licensed CC BY-SA 4.0
- **Frankfurter** (exchange rates) - republishes the European Central Bank's reference rates
- **DuckDuckGo** via the `ddgs` package (web and news search)

- **uv** 0.12.23 (Apache-2.0 OR MIT) and, when no Python 3.12 is present, a **python-build-standalone** CPython 3.12
  (PSF-2.0) - fetched by the Windows installer (`deploy/windows/Install-ChatForge.ps1`) from github.com/astral-sh,
  the uv download checked against a SHA-256 pinned in the script; not redistributed here
- **Qwen2.5-1.5B-Instruct int4 OpenVINO export** (`OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov`) - Apache-2.0 License;
  downloaded from Hugging Face by the first-run card, every file hash-checked, not redistributed here
