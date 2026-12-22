"""``chatforge keys``: never shows a key, never takes one from the command line."""

from __future__ import annotations

import io

import pytest

from chatforge import __main__ as cli
from chatforge.llm import probe

KEY = "sk-test-0123456789abcdefWXYZ"


@pytest.fixture(autouse=True)
def _isolated(chatforge_home, fake_keyring, monkeypatch):
    for name in ("OPENAI_API_KEY", "MINIMAX_API_KEY", "DEEPSEEK_API_KEY", "STUDIOFORGE_API_KEY"):
        monkeypatch.delenv(name, raising=False)


def _keys(*args: str, monkeypatch=None, typed: str | None = None) -> int:
    if typed is not None:
        monkeypatch.setattr("sys.stdin", io.StringIO(typed))
    return cli.main(["keys", *args])


def test_set_list_remove(monkeypatch, capsys, chatforge_home) -> None:
    assert _keys("set", "openai", monkeypatch=monkeypatch, typed=KEY + "\n") == 0
    assert _keys("list") == 0
    out = capsys.readouterr().out
    row = next(ln for ln in out.splitlines() if ln.startswith("openai"))
    assert row.endswith("saved, ends in WXYZ; not tested or used yet") and KEY not in out
    assert "local-npu" not in out
    assert _keys("remove", "openai") == 0 and _keys("list") == 0
    assert "saved, ends" not in capsys.readouterr().out
    assert not (chatforge_home / "config.toml").exists()  # asking changes nothing on disk


def test_a_key_on_the_command_line_is_refused() -> None:
    with pytest.raises(SystemExit):
        cli.main(["keys", "set", "openai", KEY])


@pytest.mark.parametrize("typed", ["", "\n"])
def test_an_empty_key_is_refused(monkeypatch, capsys, typed) -> None:
    assert _keys("set", "openai", monkeypatch=monkeypatch, typed=typed) == 1
    assert "empty" in capsys.readouterr().err


def test_an_unknown_provider_lists_the_known_ones(capsys) -> None:
    assert _keys("test", "opnai") == 1
    assert "openai" in capsys.readouterr().err


@pytest.mark.parametrize("ok", [True, False])
def test_test_says_whether_the_key_works(monkeypatch, capsys, ok) -> None:
    async def fake(spec, key, model):
        assert key == KEY
        return {"ok": ok, "model": "m1", "error": "The key was refused.", "hint": "Paste it again."}

    monkeypatch.setattr(probe, "test_provider", fake)
    _keys("set", "openai", monkeypatch=monkeypatch, typed=KEY)
    assert _keys("test", "openai") == (0 if ok else 1)
    said = capsys.readouterr()
    assert ("works" in said.out) if ok else ("refused" in said.err)
    assert KEY not in said.out + said.err
