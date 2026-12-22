"""The bridge methods of Settings > Keys (mixed into :class:`chatforge.desktop.bridge.Api`).

A key goes in through ``save_api_key`` and never comes back out: these methods answer with its
last four characters, dates and plain sentences.
"""

from __future__ import annotations

import sys
import threading
from typing import Any

from chatforge import key_log, secrets
from chatforge.config import ProviderSpec

#: What each key is for, as the list says it. Others: "Chat with the models of <name>".
PURPOSES = {
    "openai": "Chat with OpenAI's models, the ones behind ChatGPT",
    "minimax": "Chat with MiniMax's models",
    "deepseek": "Chat with DeepSeek's models",
    "studioforge": "Chat with the models on your own StudioForge server",
}
STORE = "Windows Credential Manager"


class ProviderKeys:
    """Needs ``_s`` (``Services``), ``_cfg``, ``_guard``, ``_spec`` and ``_key_status``."""

    def _key_log(self) -> key_log.KeyLog:
        return self._s.key_log

    def _key_row(self, spec: ProviderSpec) -> dict[str, Any]:
        cfg = self._cfg
        return {
            "provider_id": spec.id,
            "name": spec.display_name,
            "purpose": PURPOSES.get(spec.id, f"Chat with the models of {spec.display_name}"),
            "key": self._key_status(spec),
            "docs_url": spec.docs_url,
            "region": spec.region,
            "in_use": spec.id in (cfg.chat.provider, cfg.chat.fallback_provider),
            **self._key_log().get(spec.id),
        }

    def list_keys(self) -> dict[str, Any]:
        """``{keys: [{provider_id, name, purpose, key: {source, env_name, ends_with, ...},
        docs_url, region, in_use, tested_at, test_ok, used_at}], store, service}``."""

        def impl() -> dict[str, Any]:
            rows = [self._key_row(s) for s in self._cfg.providers.values() if s.kind != "ovms"]
            store = STORE if sys.platform == "win32" else "your desktop's keyring"
            return {"ok": True, "keys": rows, "store": store, "service": secrets.SERVICE}

        return self._guard(impl, "list_keys")

    def open_key_store(self) -> dict[str, Any]:
        """Open Windows Credential Manager, where the keys are kept."""

        def impl() -> dict[str, Any]:
            from chatforge.desktop import win32util
            from chatforge.errors import AppError

            if not win32util.IS_WINDOWS:
                raise AppError(
                    "This opens Windows Credential Manager, which this PC does not have.",
                    code="bad_request",
                    hint="Open your desktop's password manager instead.",
                )
            win32util.open_credential_manager()
            return {"ok": True}

        return self._guard(impl, "open_key_store")

    def _key_was_used(self, provider_id: Any) -> None:
        """A reply came from ``provider_id`` (core loop: hand the disk work to a thread)."""
        spec = self._cfg.providers.get(str(provider_id or ""))
        if spec is None or spec.kind == "ovms":
            return

        def note() -> None:
            with key_log.quiet():
                if self._key_status(spec)["source"] != "none":
                    self._key_log().used(spec.id)

        threading.Thread(target=note, name="chatforge-key-used", daemon=True).start()
