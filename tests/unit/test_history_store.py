"""chat.history_store: the files of the past chats. All text is made up."""

from __future__ import annotations

import json
import logging
import threading
import time
from pathlib import Path

import pytest

from chatforge.chat import conversation as conv_store
from chatforge.chat import history_store
from chatforge.chat.conversation import Conversation
from chatforge.chat.history_store import HistoryStore, clean_title, title_of, valid_id
from chatforge.errors import AppError

T0 = 1_700_000_000.0
PICTURE = "a" * 64 + ".jpg"


def chat(n: int, question: str | None = None, answer: str = "Fine.", **user) -> Conversation:
    """A chat of one question and one answer, asked ``n`` hours after :data:`T0`."""
    ts = T0 + n * 3600
    text = question if question is not None else f"Question number {n}"
    return Conversation(
        [
            {"role": "user", "content": text, "_ts": ts, **user},
            {"role": "assistant", "content": answer, "_ts": ts + 5, "_model": "org/fake-7B"},
        ]
    )


def titles(store: HistoryStore, query: str = "") -> list[str]:
    return [c["title"] for c in store.listing(query)["chats"]]


@pytest.fixture
def store(tmp_path: Path) -> HistoryStore:
    return HistoryStore(tmp_path / "chats", tmp_path / "attachments")


def test_a_chat_goes_in_and_comes_back_whole(store: HistoryStore) -> None:
    conv = chat(1, "Hello\nthere", _reasoning="kept")
    assert store.archive(conv) is True
    [row] = store.listing()["chats"]
    assert row == {
        "id": conv.chat_id,
        "title": "Hello there",
        "created": T0 + 3600,
        "updated": T0 + 3605,
        "messages": 2,
        "open": False,
        "snippet": "",
    }
    back = HistoryStore(store.folder).load(conv.chat_id)  # a restart
    assert back.messages == conv.messages and back.chat_id == conv.chat_id
    assert store.listing(open_id=conv.chat_id)["chats"][0]["open"] is True
    # One JSON object any program can read.
    data = json.loads((store.folder / f"{conv.chat_id}.json").read_bytes())
    assert data["chat"]["title"] == "Hello there" and len(data["conversation"]["messages"]) == 2


def test_newest_first_and_only_reading_a_chat_changes_nothing(store: HistoryStore) -> None:
    for n in (2, 3, 1):
        store.archive(chat(n))
    assert titles(store) == ["Question number 3", "Question number 2", "Question number 1"]
    old = store.load(chat(1).ensure_id())
    before = (store.folder / f"{old.chat_id}.json").stat().st_mtime_ns
    assert store.is_saved(old) and store.archive(old) is False
    assert (store.folder / f"{old.chat_id}.json").stat().st_mtime_ns == before
    # Continued: the same chat, now the newest, and still one file.
    old.append({"role": "user", "content": "More", "_ts": T0 + 90_000})
    assert not store.is_saved(old) and store.archive(old) is False
    assert titles(store)[0] == "Question number 1" and store.listing()["total"] == 3


def test_search_in_titles_and_text(store: HistoryStore) -> None:
    store.archive(chat(1, "Soup for six", "Use a leek and two POTATOES, then simmer."))
    store.archive(chat(2, "Holiday plans", "Pack light."))
    record = {"name": "Straße.pdf", "kind": "text", "chars": 6, "text": "hidden words"}
    store.archive(chat(3, "Read this", _attachments=[record]))
    assert titles(store, "soup") == ["Soup for six"]
    assert titles(store, "  potatoes  leek ") == ["Soup for six"]  # every word, any order
    assert titles(store, "SOUP potatoes") == ["Soup for six"]  # title and text together
    assert titles(store, "strasse") == ["Read this"]  # a file's name...
    assert titles(store, "hidden") == []  # ...not the text inside it
    assert titles(store, "leek holiday") == [] and len(titles(store, " ")) == 3
    found = store.listing("simmer")
    assert "two POTATOES, then simmer." in found["chats"][0]["snippet"] and found["total"] == 3
    assert store.listing("soup")["chats"][0]["snippet"] == ""  # the title says it
    assert titles(store, "(a+") == []  # words, not patterns
    # Cached text does not outlive a change.
    store.rename(chat(2, "Holiday plans").ensure_id(), "Winter")
    assert titles(store, "winter") == ["Winter"] and titles(store, "holiday") == ["Winter"]


@pytest.mark.parametrize(
    "content",
    [
        b"",
        b"\x00" * 300,
        b"{not json",
        b"[]",
        b'{"schema": 1, "chat": {"title": "x"}}',
        b'{"schema": 1, "chat": 5,\n"conversation": {"messages": []}}',
        b"\xff\xfe broken " + PICTURE.encode(),
        b"[" * 100_000,
    ],
    ids=lambda content: f"{len(content)} bytes",
)
def test_a_corrupt_file_hides_nothing_and_stays(store: HistoryStore, content: bytes) -> None:
    store.archive(chat(1))
    bad = store.folder / "20260101-000000-0badf00d.json"
    bad.write_bytes(content)
    for look in (store, HistoryStore(store.folder)):
        found = look.listing()
        assert [c["title"] for c in found["chats"]] == ["Question number 1"]
        assert found["unreadable"] == 1 and found["total"] == 1
        assert [c["title"] for c in look.listing("number")["chats"]] == ["Question number 1"]
        with pytest.raises(AppError, match="damaged"):
            look.load("20260101-000000-0badf00d")
    store.archive(chat(2))
    assert bad.read_bytes() == content
    # Its pictures are kept too, as far as it still names them.
    assert store.pictures() == ({PICTURE} if PICTURE.encode() in content else set())


def test_a_file_whose_text_is_damaged_is_listed_but_does_not_open(store: HistoryStore) -> None:
    conv = chat(1)
    store.archive(conv)
    path = store.folder / f"{conv.chat_id}.json"
    path.write_bytes(path.read_bytes()[:-40])
    assert titles(store) == ["Question number 1"] and titles(store, "fine") == []
    with pytest.raises(AppError) as err:
        store.load(conv.chat_id)
    assert err.value.code == "unreadable" and path.exists()


def test_a_file_somebody_reformatted_still_works(store: HistoryStore) -> None:
    conv = chat(1)
    store.archive(conv)
    path = store.folder / f"{conv.chat_id}.json"
    path.write_text(json.dumps(json.loads(path.read_bytes()), indent=2), encoding="utf-8")
    assert titles(store, "fine") == ["Question number 1"]
    assert store.load(conv.chat_id).messages == conv.messages


@pytest.mark.parametrize(
    "bad",
    [
        "",
        None,
        5,
        ["20260101-000000-0badf00d"],
        "../conversation",
        "..\\config.toml",
        "20260101-000000-0badf00d/../../x",
        "20260101-000000-0badf00d.json",
        "20260101-000000-0badf00d\n",
        "C:\\Windows\\win.ini",
        "٢٠٢٦٠١٠١-000000-0badf00d",
        "20260101-000000-0BADF00D",
    ],
)
def test_only_ids_made_here_reach_the_disk(store: HistoryStore, bad, tmp_path: Path) -> None:
    outside = tmp_path / "conversation.json"
    outside.write_text("mine", encoding="utf-8")
    assert not valid_id(bad)
    for call in (store.load, store.delete, store.markdown, lambda i: store.rename(i, "x")):
        with pytest.raises(AppError) as err:
            call(bad)
        assert err.value.code == "bad_request" and str(bad or "?") not in str(err.value)
    assert outside.read_text(encoding="utf-8") == "mine"
    # A conversation file with such an id gets one of ours instead.
    data = {**chat(1).to_json(), "chat_id": bad}
    assert valid_id(Conversation.from_json(data).ensure_id())


def test_the_limits_drop_the_oldest_and_never_the_new_one(tmp_path: Path) -> None:
    store = HistoryStore(tmp_path / "chats", max_chats=3)
    for n in range(1, 6):
        store.archive(chat(n))
    assert titles(store) == ["Question number 5", "Question number 4", "Question number 3"]
    # By size; a chat over the limit on its own is still kept: it is the one just left.
    small = HistoryStore(tmp_path / "small", max_bytes=3000)
    small.archive(chat(1))
    small.archive(chat(2))
    assert small.listing()["total"] == 2
    small.archive(chat(3, answer="x" * 5000))
    assert titles(small) == ["Question number 3"]
    # An old chat put away again is the one just left as well.
    store.archive(chat(0))
    assert "Question number 0" in titles(store) and store.listing()["total"] == 3


def test_pictures_count_towards_the_size(tmp_path: Path) -> None:
    pictures = tmp_path / "attachments"
    pictures.mkdir()
    (pictures / PICTURE).write_bytes(b"x" * 4000)
    store = HistoryStore(tmp_path / "chats", pictures, max_bytes=5500)
    image = {"name": "p.jpg", "kind": "image", "file": PICTURE, "width": 1, "height": 1}
    store.archive(chat(1, _attachments=[image]))
    assert store.pictures() == {PICTURE}
    store.archive(chat(2, answer="y" * 1500))
    assert titles(store) == ["Question number 2"] and store.pictures() == set()


def test_no_picture_is_known_to_be_free_before_the_folder_was_read(store: HistoryStore) -> None:
    assert store.pictures() is None
    store.refresh()  # the folder does not even exist
    assert store.pictures() == set()


def test_rename_and_back(store: HistoryStore) -> None:
    conv = chat(1)
    store.archive(conv)
    assert store.rename(conv.chat_id, "  My\n plan \u202e ") == "My plan"
    assert titles(HistoryStore(store.folder)) == ["My plan"]
    # The name survives the chat being continued and put away again.
    conv.append({"role": "user", "content": "More", "_ts": T0 + 9999})
    store.archive(conv)
    assert titles(store) == ["My plan"]
    assert store.rename(conv.chat_id, " ") == "Question number 1"
    with pytest.raises(AppError) as err:
        store.rename(chat(9).ensure_id(), "x")
    assert err.value.code == "not_found"


def test_a_failed_write_leaves_the_old_version(store: HistoryStore, monkeypatch) -> None:
    conv = chat(1)
    store.archive(conv)
    path = store.folder / f"{conv.chat_id}.json"
    before = path.read_bytes()

    def full(*_a, **_kw):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(conv_store.os, "replace", full)
    conv.append({"role": "user", "content": "More", "_ts": T0 + 9999})
    with pytest.raises(OSError):
        store.archive(conv)
    with pytest.raises(AppError, match="new name"):
        store.rename(conv.chat_id, "Other")
    monkeypatch.undo()
    assert path.read_bytes() == before and titles(store) == ["Question number 1"]
    assert [p.name for p in store.folder.iterdir()] == [path.name]


def test_what_a_crash_leaves_behind_is_swept(store: HistoryStore) -> None:
    store.archive(chat(1))
    half = store.folder / "20260101-000000-0badf00d.json.4711.tmp"
    half.write_text('{"schema": 1, "chat": {"title": "ha', encoding="utf-8")
    other = store.folder / "notes.txt"
    other.write_text("not ours", encoding="utf-8")
    assert HistoryStore(store.folder).listing()["total"] == 1
    assert not half.exists() and other.exists()


def test_delete_one_and_all(store: HistoryStore) -> None:
    for n in (1, 2, 3):
        store.archive(chat(n))
    store.delete(chat(2).ensure_id())
    store.delete(chat(2).ensure_id())  # twice is fine
    assert titles(store) == ["Question number 3", "Question number 1"]
    (store.folder / "20260101-000000-0badf00d.json").write_text("{", encoding="utf-8")
    (store.folder / "notes.txt").write_text("not ours", encoding="utf-8")
    assert len(store.delete_all()) == 3  # the damaged one as well: nothing may be left
    assert [p.name for p in store.folder.iterdir()] == ["notes.txt"]
    assert store.listing()["total"] == 0


def test_delete_all_goes_on_past_a_file_that_is_in_use(store: HistoryStore, monkeypatch) -> None:
    monkeypatch.setattr(conv_store, "LOCK_RETRY_S", ())
    for n in (1, 2, 3):
        store.archive(chat(n))
    stuck = store.folder / f"{chat(2).ensure_id()}.json"
    real = Path.unlink

    def unlink(self, *a, **kw):
        if self == stuck:
            raise PermissionError(13, "in use", str(self))
        return real(self, *a, **kw)

    monkeypatch.setattr(Path, "unlink", unlink)
    with pytest.raises(AppError) as err:
        store.delete_all()
    assert err.value.code == "not_deleted" and titles(store) == ["Question number 2"]


def test_titles() -> None:
    assert clean_title("a" * 300) == "a" * 79 + "…"
    long = clean_title("word " * 60)
    assert len(long) <= 80 and long.endswith("word…")
    assert clean_title("x\u0000\u2028y") == "x y" and clean_title(None) == ""
    family = "\U0001f468\u200d\U0001f469\u200d\U0001f467"  # joined emoji stay joined
    assert clean_title(family) == family
    files = [{"role": "user", "content": " ", "attachments": [{"name": "Budget.xlsx"}]}]
    assert title_of(files) == "Budget.xlsx" and title_of([]) == history_store.UNTITLED
    # A quick action's title is what was pasted, not the prompt made of it.
    conv = Conversation(
        [{"role": "user", "content": "Proofread: teh cat", "_text": "teh cat", "_action": {}}]
    )
    assert title_of(conv.items()) == "teh cat"


def test_odd_times_and_text_do_not_stop_a_save(store: HistoryStore) -> None:
    odd = Conversation([{"role": "user", "content": "half \ud83d emoji", "_ts": float("nan")}])
    store.archive(odd)
    store.archive(Conversation([{"role": "user", "content": "no time"}]))
    store.archive(Conversation([{"role": "user", "content": "far", "_ts": -1e18}]))
    assert sorted(titles(store)) == ["far", "half ? emoji", "no time"]


def test_markdown_export(store: HistoryStore) -> None:
    conv = chat(1, "Plan *this*", _attachments=[{"name": "a.txt", "kind": "text", "chars": 1}])
    conv.messages[1]["_reasoning"] = "secret thoughts"
    store.archive(conv)
    title, text = store.markdown(conv.chat_id)
    assert title == "Plan *this*" and text.startswith("# Plan *this*\n")
    assert "**You** · " in text and "**ChatForge (fake-7B)**" in text
    assert "*Attached: a.txt*" in text and "Fine." in text and "secret" not in text


def test_no_title_or_text_in_the_log(store: HistoryStore, caplog, capsys) -> None:
    caplog.set_level(logging.DEBUG)
    conv = chat(1, "Zebracadabra", "Zebracadabra too")
    store.archive(conv)
    store.listing("zebracadabra")
    store.rename(conv.chat_id, "Zebracadabra 2")
    path = store.folder / f"{conv.chat_id}.json"
    path.write_bytes(path.read_bytes().replace(b'"messages": [', b'"messages": [Zebracadabra'))
    for call in (store.load, store.markdown):
        with pytest.raises(AppError) as err:
            call(conv.chat_id)
        assert "ebracadabra" not in f"{err.value}{err.value.hint}"
    store.listing("zebracadabra")
    path.write_bytes(b'{"Zebracadabra')
    store.listing()
    store.delete_all()
    said = caplog.text + "".join(capsys.readouterr())
    assert "past_chat_unreadable" in said and "ebracadabra" not in said


def test_several_threads_at_once(store: HistoryStore) -> None:
    errors: list[BaseException] = []

    def work(k: int) -> None:
        try:
            for n in range(8):
                store.archive(chat(100 * k + n))
                store.listing("number")
                if n % 2:
                    store.delete(chat(100 * k + n).ensure_id())
        except BaseException as exc:  # noqa: BLE001
            errors.append(exc)

    threads = [threading.Thread(target=work, args=(k,)) for k in range(1, 5)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(60)
    assert not errors and store.listing()["total"] == 16
    assert HistoryStore(store.folder).listing()["total"] == 16


def test_a_few_hundred_chats_stay_quick(store: HistoryStore) -> None:
    for n in range(300):
        conv = chat(n, f"Topic {n}", ("Some words about nothing. " * 200) + f"needle{n}")
        head = {"id": conv.ensure_id(), "title": f"Topic {n}", "updated": T0 + n}
        store.folder.mkdir(exist_ok=True)
        first = json.dumps({"schema": 1, "chat": {**head, "pictures": []}})
        text = f'{first[:-1]},\n"conversation": {conv_store.serialize(conv)}}}\n'
        (store.folder / f"{conv.chat_id}.json").write_text(text, encoding="utf-8")
    fresh = HistoryStore(store.folder)
    spent = []
    for query, hits in (("", 300), ("", 300), ("needle299", 1), ("needle7", 11), ("words", 300)):
        t0 = time.perf_counter()
        assert len(fresh.listing(query)["chats"]) == hits
        spent.append(round(time.perf_counter() - t0, 3))
    print("list, list again, first search, second, all:", spent)
    assert max(spent) < 5  # generous: an antivirus reads along on the first look
