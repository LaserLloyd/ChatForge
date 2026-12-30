"""chat.conversation: UI items, repair, trim and atomic persistence."""

from __future__ import annotations

import json

import pytest

from chatforge.chat import conversation as store
from chatforge.chat.conversation import Conversation


def _call(cid: str, name: str, args: str = "{}") -> dict:
    return {"id": cid, "type": "function", "function": {"name": name, "arguments": args}}


def sample() -> Conversation:
    return Conversation(
        [
            {"role": "user", "content": "What's new?", "_ts": 10.0},
            {
                "role": "assistant",
                "content": "Let me look.",
                "tool_calls": [_call("c1", "web_search", '{"query": "news"}')],
                "_ts": 11.0,
                "_reasoning": "Need a search.",
                "_model": "m1",
            },
            {
                "role": "tool",
                "tool_call_id": "c1",
                "content": "1. result",
                "_name": "web_search",
                "_ok": True,
                "_summary": "5 results",
            },
            {
                "role": "assistant",
                "content": "<think>x</think>Here it is.",
                "_visible": "Here it is.",
                "_origin": "minimax",
                "reasoning_details": [{"type": "reasoning.text", "text": "x"}],
                "_ts": 12.0,
                "_reasoning": "Summarise.",
                "_model": "m1",
            },
        ]
    )


def test_items_fold_rounds_into_one_assistant_item() -> None:
    items = sample().items()
    assert items[0] == {"role": "user", "content": "What's new?", "ts": 10.0}
    a = items[1]
    assert a["role"] == "assistant"
    assert a["content"] == "Let me look.\n\nHere it is."  # visible text, not raw MiniMax
    assert a["reasoning"] == "Need a search.\n\nSummarise."
    assert a["ts"] == 12.0 and a["model"] == "m1"
    assert a["tools"] == [
        {
            "call_id": "c1",
            "name": "web_search",
            "arguments": '{"query": "news"}',
            "ok": True,
            "summary": "5 results",
        }
    ]
    assert len(items) == 2


def test_hidden_tool_results_are_not_chips() -> None:
    conv = Conversation(
        [
            {"role": "user", "content": "q", "_ts": 1.0},
            {"role": "assistant", "content": "", "tool_calls": [_call("c9", "calculator")]},
            {"role": "tool", "tool_call_id": "c9", "content": "Not run", "_hidden": True},
            {"role": "assistant", "content": "done"},
        ]
    )
    item = conv.items()[1]
    assert "tools" not in item and item["content"] == "done"


def test_repair_answers_dangling_tool_calls() -> None:
    conv = Conversation(
        [
            {"role": "user", "content": "q"},
            {
                "role": "assistant",
                "content": "",
                "tool_calls": [_call("a", "clock"), _call("b", "calculator")],
            },
            {"role": "tool", "tool_call_id": "a", "content": "12:00", "_ok": True},
        ]
    )
    assert conv.repair_tool_calls(ts=5.0) == 1
    last = conv.messages[-1]
    assert last["role"] == "tool" and last["tool_call_id"] == "b"
    assert last["_ok"] is False and last["content"] == "Not run (stopped)."
    assert conv.repair_tool_calls() == 0


def test_rollback_and_trim_by_whole_groups() -> None:
    conv = Conversation()
    for i in range(10):
        conv.append({"role": "user", "content": f"u{i}"})
        conv.append({"role": "assistant", "content": f"a{i}"})
    mark = len(conv)
    conv.append({"role": "user", "content": "extra"})
    conv.rollback(mark)
    assert len(conv) == 20
    conv.trim(max_messages=7)
    assert conv.messages[0] == {"role": "user", "content": "u7"}
    assert len(conv) == 6


def test_save_load_round_trip_keeps_private_keys(tmp_path) -> None:
    path = tmp_path / "conversation.json"
    conv = sample()
    store.save(path, conv)
    raw = json.loads(path.read_text(encoding="utf-8"))
    assert raw["schema"] == 1
    loaded = store.load(path)
    assert loaded.messages == conv.messages
    assert loaded.messages[3]["_origin"] == "minimax"
    assert loaded.messages[3]["_visible"] == "Here it is."
    assert not list(tmp_path.glob("*.tmp"))


def test_load_missing_and_corrupt(tmp_path) -> None:
    path = tmp_path / "conversation.json"
    assert len(store.load(path)) == 0
    path.write_text("{not json", encoding="utf-8")
    assert len(store.load(path)) == 0
    assert (tmp_path / "conversation.json.bad").exists()
    assert not path.exists()
    store.delete(path)  # idempotent


def turns(count: int) -> Conversation:
    conv = Conversation()
    for i in range(count):
        conv.append({"role": "user", "content": f"u{i}", "_ts": 10.0 + 2 * i})
        conv.append({"role": "assistant", "content": f"a{i}", "_ts": 11.0 + 2 * i})
    return conv


NOTICE = {"role": "notice", "kind": "context_cut", "content": store.CONTEXT_CUT_NOTICE}


def test_notice_goes_before_the_first_message_the_model_still_sees() -> None:
    conv = turns(3)
    assert NOTICE not in conv.items()
    conv.context_start_ts = 12.0
    items = conv.items()
    assert items[2] == NOTICE
    assert [i.get("content") for i in items[:4]] == ["u0", "a0", store.CONTEXT_CUT_NOTICE, "u1"]
    assert items.count(NOTICE) == 1
    # A start between two messages: the notice goes before the next user message.
    conv.context_start_ts = 12.5
    assert conv.items()[4] == NOTICE
    # Everything still seen, or the start message is gone (rolled back): no notice.
    for start in (5.0, 10.0, 99.0):
        conv.context_start_ts = start
        assert NOTICE not in conv.items()


def test_a_cut_message_is_marked_in_items() -> None:
    conv = turns(2)
    conv.mark_latest_cut()
    assert conv.messages[2]["_cut"] is True and "_cut" not in conv.messages[0]
    items = conv.items()
    assert items[2]["cut"] is True
    assert "cut" not in items[0] and "cut" not in items[1]


def test_context_start_is_saved_and_cleared(tmp_path) -> None:
    path = tmp_path / "conversation.json"
    conv = turns(2)
    conv.context_start_ts = 12.0
    store.save(path, conv)
    assert json.loads(path.read_text(encoding="utf-8"))["context_start_ts"] == 12.0
    loaded = store.load(path)
    assert loaded.context_start_ts == 12.0
    assert loaded.items() == conv.items()
    loaded.clear()
    assert loaded.context_start_ts is None and loaded.items() == []
    # A file from before this field, or with a bad value, has no start.
    for value in (None, "12", True):
        data = {"schema": 1, "messages": conv.messages}
        if value is not None:
            data["context_start_ts"] = value
        assert Conversation.from_json(data).context_start_ts is None


def test_an_unreadable_conversation_never_replaces_an_earlier_one(tmp_path) -> None:
    path = tmp_path / "conversation.json"
    for i in range(store.BAD_KEPT + 3):
        path.write_text(f"{{half {i}", encoding="utf-8")
        assert len(store.load(path)) == 0
        assert not path.exists()
        if i == 1:
            kept = {p.read_text(encoding="utf-8") for p in tmp_path.glob("*.bad")}
            assert kept == {"{half 0", "{half 1"}
    assert len(list(tmp_path.glob("*.bad"))) == store.BAD_KEPT


def test_a_byte_order_mark_is_no_damage(tmp_path) -> None:
    path = tmp_path / "conversation.json"
    path.write_text(store.serialize(turns(2)), encoding="utf-8-sig")
    assert len(store.load(path)) == 4


@pytest.mark.parametrize("raw", [b"", b"\x00" * 40, b"\xff\xfe\x00", b"[]", b'{"messages": 3}'])
def test_damage_of_every_kind_starts_empty_and_keeps_the_file(tmp_path, raw) -> None:
    path = tmp_path / "conversation.json"
    path.write_bytes(raw)
    assert len(store.load(path)) == 0
    assert (tmp_path / "conversation.json.bad").read_bytes() == raw


def test_a_short_lock_costs_neither_the_history_nor_the_save(tmp_path, monkeypatch) -> None:
    from pathlib import Path

    monkeypatch.setattr(store, "LOCK_RETRY_S", (0, 0, 0))
    path = tmp_path / "conversation.json"
    store.save(path, turns(2))
    real_read, real_replace, failures = Path.read_text, store.os.replace, [2]

    def locked(work):
        def call(*a, **k):
            if failures[0]:
                failures[0] -= 1
                raise PermissionError(13, "in use")
            return work(*a, **k)

        return call

    monkeypatch.setattr(Path, "read_text", locked(real_read))
    assert len(store.load(path)) == 4
    monkeypatch.setattr(store.os, "replace", locked(real_replace))
    failures[0] = 2
    store.save(path, turns(3))
    assert len(store.load(path)) == 6


def test_tool_calls_of_the_wrong_shape_do_not_break_the_page(tmp_path) -> None:
    messages = [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": "a", "tool_calls": ["x", {"id": "1", "function": "y"}]},
        {"role": "assistant", "content": "b", "tool_calls": 5},
    ]
    conv = Conversation.from_json({"messages": messages})
    assert conv.items()[1]["content"] == "a\n\nb"
    conv.repair_tool_calls()


def test_the_thinking_time_of_the_rounds_reaches_the_item() -> None:
    conv = Conversation()
    conv.append({"role": "user", "content": "q", "_ts": 1.0})
    for seconds in (2.5, 1.0):
        conv.append(
            {"role": "assistant", "content": "a", "_reasoning": "r", "_reasoning_seconds": seconds}
        )
    assert conv.items()[1]["reasoning_seconds"] == 3.5
