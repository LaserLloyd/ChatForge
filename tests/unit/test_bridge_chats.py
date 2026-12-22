"""The bridge methods for past chats, on the real engine and store. All text is made up."""

from __future__ import annotations

import logging
from pathlib import Path

import pytest

from chatforge.chat.engine import ChatEngine
from chatforge.chat.history_store import HistoryStore
from chatforge.desktop.bridge import Api, Services
from tests.unit.test_bridge import api, events, loop, services  # noqa: F401 - fixtures


@pytest.fixture
def chats(api: Api, services: Services, loop, tmp_path: Path) -> Api:  # noqa: F811
    paths = services.paths
    services.loop = loop
    services.history = HistoryStore(paths.chats_dir, paths.attachments_dir)
    services.config.tools.documents_dir = str(tmp_path / "docs")
    services.engine = ChatEngine(
        providers=services.providers,
        tools=None,
        get_config=lambda: services.config,
        conversation_file=paths.conversation_file,
        history=services.history,
    )
    return api


def say(api: Api, text: str, ts: float) -> None:  # noqa: F811
    conv = api._s.engine.conversation  # noqa: SLF001
    conv.append({"role": "user", "content": text, "_ts": ts})
    conv.append({"role": "assistant", "content": f"About {text}", "_ts": ts + 1})


def test_a_round_trip(chats: Api) -> None:
    assert chats.list_chats() == {
        "ok": True,
        "chats": [],
        "total": 0,
        "unreadable": 0,
        "enabled": True,
        "off_reason": None,
        "limit": 500,
        "limit_mb": 500,
    }
    say(chats, "Alpha", 1_700_000_000.0)
    assert chats.new_chat() == {"ok": True, "kept": True}
    assert chats.new_chat() == {"ok": True}
    say(chats, "Beta", 1_700_000_100.0)
    [row] = chats.list_chats()["chats"]
    assert (row["title"], row["messages"], row["open"]) == ("Alpha", 2, False)
    opened = chats.open_chat(row["id"])
    assert [i["content"] for i in opened["conversation"]] == ["Alpha", "About Alpha"]
    assert [(c["title"], c["open"]) for c in chats.list_chats()["chats"]] == [
        ("Beta", False),
        ("Alpha", True),
    ]
    beta = chats.list_chats("beta")["chats"][0]["id"]
    assert chats.rename_chat(beta, " My  plan ") == {"ok": True, "title": "My plan"}
    assert chats.delete_chat(row["id"])["error"]["code"] == "open_now"
    assert chats.delete_chat(beta) == {"ok": True}
    assert chats.delete_all_chats() == {"ok": True, "deleted": 1}
    assert [i["content"] for i in chats.get_state()["conversation"]] == ["Alpha", "About Alpha"]


def test_undo_clear_takes_the_chat_out_of_the_list(chats: Api) -> None:
    say(chats, "Alpha", 1_700_000_000.0)
    chats.new_chat()
    assert [i["content"] for i in chats.undo_clear()["conversation"]] == ["Alpha", "About Alpha"]
    assert chats.list_chats()["total"] == 0


def test_export_uses_the_documents_folder(chats: Api, services, tmp_path: Path) -> None:  # noqa: F811
    say(chats, "What is 1/2 of ../../x.exe?", 1_700_000_000.0)
    chats.new_chat()
    chat_id = chats.list_chats()["chats"][0]["id"]
    docs = [chats.export_chat(chat_id)["document"] for _ in range(2)]
    assert [d["name"] for d in docs] == [
        "What is 1-2 of ..-..-x.exe_.md",
        "What is 1-2 of ..-..-x.exe_ (2).md",
    ]
    assert {Path(d["path"]).parent for d in docs} == {tmp_path / "docs"}
    assert "About What is 1/2" in Path(docs[0]["path"]).read_text(encoding="utf-8")
    # A documents folder that cannot be made: plain words and a next step.
    (tmp_path / "file").write_text("x", encoding="utf-8")
    services.config.tools.documents_dir = str(tmp_path / "file" / "docs")
    error = chats.export_chat(chat_id)["error"]
    assert error["code"] == "not_saved" and "disk" in error["hint"]


@pytest.mark.parametrize("bad", ["../conversation", "", None, 7, ["x"], {"a": 1}])
def test_ids_from_the_page_are_checked(chats: Api, bad) -> None:
    for call in (
        chats.open_chat,
        chats.delete_chat,
        chats.export_chat,
        lambda i: chats.rename_chat(i, "x"),
    ):
        error = call(bad)["error"]
        assert error["code"] == "bad_request" and "past chat" in error["message"]


def test_why_chats_are_not_kept(chats: Api, services: Services) -> None:  # noqa: F811
    say(chats, "Alpha", 1_700_000_000.0)
    chats.new_chat()
    services.config.chat.keep_history = False
    reply = chats.list_chats()
    assert (reply["enabled"], reply["off_reason"], reply["total"]) == (False, "setting", 1)
    say(chats, "Beta", 1_700_000_100.0)
    alpha = reply["chats"][0]["id"]
    error = chats.open_chat(alpha)["error"]
    assert error["code"] == "not_kept" and "Settings" in error["hint"]
    assert chats.open_chat(alpha, True)["ok"]
    services.config.chat.persist_conversation = False
    assert chats.list_chats()["off_reason"] == "not_saved"


def test_a_chat_that_could_not_be_kept_is_still_on_screen(chats: Api, monkeypatch) -> None:
    def full(_conv):
        raise OSError(28, "No space left on device", "C:\\Users\\someone\\secret title")

    monkeypatch.setattr(chats._s.history, "archive", full)  # noqa: SLF001
    say(chats, "Alpha", 1_700_000_000.0)
    error = chats.new_chat()["error"]
    assert error["code"] == "not_saved" and "stays open" in error["message"] and error["hint"]
    assert len(chats.get_state()["conversation"]) == 2


def test_without_an_engine_there_is_a_plain_answer(api: Api) -> None:  # noqa: F811
    for call in (api.list_chats, api.delete_all_chats, lambda: api.open_chat("x")):
        assert call()["error"]["message"] == "Past chats are not available."


def test_nothing_of_a_chat_in_log_or_diagnostics(chats: Api, caplog, capsys) -> None:
    caplog.set_level(logging.DEBUG)
    say(chats, "Zebracadabra", 1_700_000_000.0)
    chats.new_chat()
    chat_id = chats.list_chats("zebracadabra")["chats"][0]["id"]
    chats.rename_chat(chat_id, "Zebracadabra two")
    chats.export_chat(chat_id)
    chats.open_chat(chat_id)
    chats.delete_chat(chat_id)
    chats.rename_chat("nope zebracadabra", "zebracadabra")
    report = chats.diagnostics()
    assert report["ok"]
    said = caplog.text + "".join(capsys.readouterr()) + str(report)
    assert "bridge rename_chat failed" in said and "ebracadabra" not in said
