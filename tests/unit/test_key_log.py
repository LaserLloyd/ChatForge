"""key_log.py and Settings > Keys in the bridge: dates only, never a key."""

from __future__ import annotations

import asyncio
import time
from pathlib import Path

import pytest

from chatforge import secrets
from chatforge.config import load_config
from chatforge.desktop.bridge import Api, Services
from chatforge.desktop.core_loop import CoreLoop
from chatforge.key_log import KeyLog, describe_test
from chatforge.paths import Paths
from chatforge.runtime import npu_detect

KEY = "sk-test-0123456789abcdefWXYZ"


@pytest.fixture
def api(tmp_path: Path, fake_keyring, monkeypatch):
    for name in ("OPENAI_API_KEY", "MINIMAX_API_KEY", "DEEPSEEK_API_KEY", "STUDIOFORGE_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    paths = Paths.from_home(tmp_path / "home")
    paths.ensure_dirs()
    services = Services(paths, load_config(paths))
    services.loop = CoreLoop().start()
    yield Api(services)
    services.loop.stop(timeout=5)


def _probe(monkeypatch, ok: bool = True) -> None:
    async def fake(spec, key, model, **_kw):
        await asyncio.sleep(0)
        return {
            "ok": ok,
            "models": ["a", "b"],
            "models_source": "api",
            "model": "a",
            "latency_s": 0.84,
            "error": None if ok else "The key was refused",
            "hint": None if ok else "Paste it again.",
        }

    monkeypatch.setattr("chatforge.llm.probe.test_provider", fake)


def _row(api: Api, pid: str = "openai") -> dict:
    return next(k for k in api.list_keys()["keys"] if k["provider_id"] == pid)


def test_a_key_from_set_to_removed(api: Api, monkeypatch) -> None:
    _probe(monkeypatch)
    row = _row(api)
    assert (
        row["key"]["source"] == "none" and row["tested_at"] is None and "OpenAI" in row["purpose"]
    )
    assert api.save_api_key("openai", KEY)["ok"]
    reply = api.test_provider("openai")
    assert reply["summary"] == (
        "It works: OpenAI answered in 0.8 seconds with a. You can use 2 models with it."
    )
    row = _row(api)
    assert row["test_ok"] is True and abs(row["tested_at"] - time.time()) < 60
    assert row["key"]["ends_with"] == "WXYZ" and KEY not in str(api.list_keys())
    text = api._s.paths.key_log_file.read_text(encoding="utf-8")
    assert KEY not in text and "WXYZ" not in text  # not even the ending
    assert api.save_api_key("openai", KEY + "2")["ok"]
    assert _row(api)["tested_at"] is None  # that was about the old key
    _probe(monkeypatch, ok=False)
    assert api.test_provider("openai")["summary"] == "The key was refused. Paste it again."
    assert _row(api)["test_ok"] is False
    assert api.remove_api_key("openai")["ok"]
    assert _row(api)["test_ok"] is None


def test_trying_a_typed_key_says_nothing_about_the_saved_one(api: Api, monkeypatch) -> None:
    _probe(monkeypatch)
    api.save_api_key("openai", KEY)
    assert api.test_provider("openai", "sk-another-one-0123456789")["ok"]
    assert _row(api)["tested_at"] is None


def test_a_finished_reply_marks_the_key_as_used(api: Api) -> None:
    api.save_api_key("openai", KEY)
    emit = api._report_reply_end("r1", lambda _e: None)
    emit({"type": "chat.error", "code": "server", "provider": "openai"})
    time.sleep(0.1)
    assert _row(api)["used_at"] is None  # it did not answer
    emit({"type": "chat.done", "provider": "openai", "content": "x"})
    deadline = time.time() + 5
    while _row(api)["used_at"] is None and time.time() < deadline:
        time.sleep(0.02)
    assert _row(api)["used_at"] is not None
    api._key_was_used("local-npu")  # no key: nothing to note
    api._key_was_used("nobody")


def test_a_damaged_log_is_only_forgotten(tmp_path: Path) -> None:
    path = tmp_path / "key-status.json"
    path.write_bytes(b"\xff\x00 not json")
    log = KeyLog(path)
    assert log.get("openai") == {"tested_at": None, "test_ok": None, "used_at": None}
    log.tested("openai", True)
    assert KeyLog(path).get("openai")["test_ok"] is True
    path.write_text('{"openai": {"tested_at": "soon", "test_ok": 1, "used_at": -4}}', "utf-8")
    assert log.get("openai") == {"tested_at": None, "test_ok": None, "used_at": None}


def test_a_key_in_constant_use_is_not_written_down_every_time(tmp_path: Path) -> None:
    now = [1_000_000.0]
    log = KeyLog(tmp_path / "k.json", clock=lambda: now[0])
    log.used("openai")
    now[0] += 30
    log.used("openai")
    assert log.get("openai")["used_at"] == 1_000_000.0
    now[0] += 60
    log.used("openai")
    assert log.get("openai")["used_at"] == 1_000_090.0


def test_a_log_that_cannot_be_written_stops_nothing(tmp_path: Path) -> None:
    (tmp_path / "k.json").mkdir()
    KeyLog(tmp_path / "k.json").tested("openai", True)


def test_describe_a_model_list_that_is_only_ours() -> None:
    seeded = {"ok": True, "model": "m", "models": ["m", "n"], "models_source": "seeded"}
    assert describe_test(seeded, "X") == "It works: X answered with m."


@pytest.mark.parametrize(
    ("device", "present", "shown"),
    [
        ("NPU", True, "Local (NPU)"),
        ("NPU", False, "Local (CPU)"),
        ("NPU", None, "Local"),
        ("CPU", None, "Local (CPU)"),
        ("GPU", False, "Local (GPU)"),
    ],
)
def test_the_local_provider_is_named_after_what_it_runs_on(
    api: Api, monkeypatch, device, present, shown
) -> None:
    monkeypatch.setattr("chatforge.desktop.bridge.sys.platform", "win32")
    probe = None if present is None else npu_detect.NpuProbe(present, "")
    monkeypatch.setattr(npu_detect, "cached", lambda: probe)
    cfg = api._s.config
    api._s.config = cfg.model_copy(
        update={"local": cfg.local.model_copy(update={"device": device})}
    )
    view = next(p for p in api.list_providers()["providers"] if p["id"] == "local-npu")
    assert view["display_name"] == shown
    assert api._s.config.providers["local-npu"].display_name == "Local (NPU)"  # only shown


def test_a_name_the_user_gave_the_local_provider_stays(api: Api) -> None:
    api._s.config.providers["local-npu"].display_name = "My PC"
    api._s.providers = None
    view = next(p for p in api.list_providers()["providers"] if p["id"] == "local-npu")
    assert view["display_name"] == "My PC"


def test_paste_reports_an_empty_clipboard(api: Api, monkeypatch) -> None:
    from chatforge.desktop import win32util

    monkeypatch.setattr(win32util, "clipboard_text", lambda: None)
    reply = api.clipboard_text()
    assert reply["ok"] is False and "Ctrl+V" in reply["error"]["hint"]
    monkeypatch.setattr(win32util, "clipboard_text", lambda: "hé 田")
    assert api.clipboard_text() == {"ok": True, "text": "hé 田"}


def test_the_store_and_the_env_override_are_named(api: Api, monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_API_KEY", KEY)
    row = _row(api)
    assert row["key"]["source"] == "env" and row["key"]["env_name"] == "OPENAI_API_KEY"
    assert api.list_keys()["service"] == secrets.SERVICE
