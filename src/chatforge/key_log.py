"""When each API key was last tested and last used: ``key-status.json`` in the data folder.

Times and "it worked", per provider id, for Settings > Keys. Never the key, a part of it or a
hash of it. Losing the file loses only those dates, so every problem with it is ignored.
"""

from __future__ import annotations

import contextlib
import json
import threading
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from chatforge.logging_setup import get_logger

log = get_logger(__name__)

#: A key in constant use is written down at most this often.
USED_EVERY_S = 60.0


class KeyLog:
    """Safe from several threads. Everything here reads or writes the disk."""

    def __init__(self, path: Path, clock: Callable[[], float] = time.time) -> None:
        self.path = Path(path)
        self._clock = clock
        self._lock = threading.Lock()

    def _load(self) -> dict[str, dict[str, Any]]:
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError, RecursionError):
            return {}
        return {str(k): v for k, v in data.items() if isinstance(v, dict)} if _is(data) else {}

    def _save(self, data: dict[str, dict[str, Any]]) -> None:
        from chatforge.chat.conversation import write_atomic

        try:
            write_atomic(self.path, json.dumps(data, indent=1))
        except OSError as exc:
            log.warning("key_log_not_saved", error=type(exc).__name__)

    def get(self, provider_id: str) -> dict[str, Any]:
        """``{tested_at, test_ok, used_at}``, each ``None`` when it never happened."""
        with self._lock:
            row = self._load().get(provider_id, {})
        ok = row.get("test_ok")
        return {
            "tested_at": _time(row.get("tested_at")),
            "test_ok": ok if isinstance(ok, bool) else None,
            "used_at": _time(row.get("used_at")),
        }

    def tested(self, provider_id: str, ok: bool) -> None:
        self._update(provider_id, tested_at=self._clock(), test_ok=bool(ok))

    def used(self, provider_id: str) -> None:
        """A request with this key was answered."""
        now = self._clock()
        with self._lock:
            data = self._load()
            row = data.setdefault(provider_id, {})
            if abs(now - (_time(row.get("used_at")) or 0)) < USED_EVERY_S:
                return
            row["used_at"] = now
            self._save(data)

    def forget(self, provider_id: str) -> None:
        """The key was replaced or removed: what was known is about the old one."""
        with self._lock:
            data = self._load()
            if data.pop(provider_id, None) is not None:
                self._save(data)

    def _update(self, provider_id: str, **fields: Any) -> None:
        with self._lock:
            data = self._load()
            data.setdefault(provider_id, {}).update(fields)
            self._save(data)


def _is(data: Any) -> bool:
    return isinstance(data, dict)


def _time(value: Any) -> float | None:
    ok = isinstance(value, int | float) and not isinstance(value, bool)
    return float(value) if ok and 0 < value < 4e9 else None


def describe_test(result: dict[str, Any], name: str) -> str:
    """``llm.probe.test_provider``'s answer in one or two plain sentences."""
    if not result.get("ok"):
        said = f"{result.get('error') or 'The test failed'}".rstrip(".")
        return f"{said}. {result.get('hint') or ''}".strip()
    latency = result.get("latency_s")
    speed = f" in {latency:.1f} seconds" if isinstance(latency, int | float) else ""
    models = result.get("models") or []
    count = len(models) if result.get("models_source") == "api" else 0
    text = f"It works: {name} answered{speed} with {result.get('model')}."
    if count:
        text += f" You can use {count} model{'' if count == 1 else 's'} with it."
    return text


@contextlib.contextmanager
def quiet() -> Any:
    """For the callers that only take notes: a problem must not reach what they were doing."""
    try:
        yield
    except Exception as exc:  # noqa: BLE001
        log.warning("key_log_failed", error=type(exc).__name__)
