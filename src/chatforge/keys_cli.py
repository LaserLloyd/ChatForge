"""``chatforge keys``: the API keys of Settings > Keys, from a terminal.

A key is typed at a prompt (not echoed) or read from stdin, never taken from the command line,
where other programs and the shell's history could see it. No command prints a key.
"""

from __future__ import annotations

import asyncio
import getpass
import sys
import time
from typing import Any

from chatforge import secrets
from chatforge.errors import AppError
from chatforge.key_log import KeyLog, describe_test


def where() -> str:
    if sys.platform == "win32":
        return (
            "Keys are kept in Windows Credential Manager (Windows Credentials, the entries with "
            f"'{secrets.SERVICE}' in the name), not in a file. The same list is in Settings > Keys."
        )
    return "Keys are kept in the desktop's keyring, not in a file."


def _day(ts: float | None) -> str:
    return time.strftime("%Y-%m-%d %H:%M", time.localtime(ts)) if ts else "never"


def history(row: dict[str, Any]) -> str:
    """``tested 2026-12-22 10:15 (worked), used never``, from :meth:`KeyLog.get`."""
    if not row["tested_at"] and not row["used_at"]:
        return "not tested or used yet"
    result = {True: " (worked)", False: " (failed)"}.get(row["test_ok"], "")
    return f"tested {_day(row['tested_at'])}{result}, used {_day(row['used_at'])}"


def describe(status: dict[str, Any]) -> str:
    """One provider's key in words, from :func:`chatforge.secrets.key_status`."""
    ending = f", ends in {status['ends_with']}" if status.get("ends_with") else ""
    if status["source"] == "env":
        also = "; the saved key is not used" if status.get("env_overrides_saved") else ""
        return f"set by the environment variable {status['env_name']}{ending}{also}"
    return f"saved{ending}" if status["source"] == "keyring" else "not set"


def _spec(cfg: Any, provider: str | None) -> Any:
    remote = {k: s for k, s in cfg.providers.items() if s.kind != "ovms"}
    if provider in remote:
        return remote[provider]
    raise AppError(
        f"There is no provider called '{provider}'." if provider else "Name a provider.",
        hint=f"Choose one of: {', '.join(remote)}.",
    )


def _read_key(name: str) -> str:
    if sys.stdin is not None and sys.stdin.isatty():
        return getpass.getpass(f"API key for {name} (nothing is shown while you type or paste): ")
    return sys.stdin.readline() if sys.stdin is not None else ""


def run(action: str, provider: str | None, cfg: Any, log: KeyLog) -> int:
    """Carry out one ``chatforge keys`` command; the exit code."""
    try:
        if action == "list":
            for pid, spec in cfg.providers.items():
                if spec.kind != "ovms":
                    status = secrets.key_status(pid, spec.api_key_env)
                    line = f"{pid:<16} {spec.display_name:<24} {describe(status)}"
                    print(
                        line if status["source"] == "none" else f"{line}; {history(log.get(pid))}"
                    )
            print(where())
            return 0
        spec = _spec(cfg, provider)
        if action == "set":
            secrets.set_api_key(spec.id, _read_key(spec.display_name))
            log.forget(spec.id)
            print(
                f"The key for {spec.display_name} was saved. Check it: chatforge keys test {spec.id}"
            )
            return 0
        if action == "remove":
            gone = secrets.delete_api_key(spec.id)
            log.forget(spec.id)
            print(f"The key for {spec.display_name} was removed." if gone else "No key was saved.")
            return 0
        from chatforge.llm.probe import test_provider

        key, _source = secrets.get_api_key(spec.id, spec.api_key_env)
        result = asyncio.run(test_provider(spec, key, None))
        if key:
            log.tested(spec.id, bool(result["ok"]))
        said = describe_test(result, spec.display_name)
        print(said, file=sys.stdout if result["ok"] else sys.stderr)
        return 0 if result["ok"] else 1
    except AppError as exc:
        print(f"{exc.message} {exc.hint or ''}".strip(), file=sys.stderr)
        return 1
