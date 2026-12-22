"""Past chats through the chat engine: when a chat becomes one, opening, Undo, pictures,
crashes at every step, and restarts. All text is made up."""

from __future__ import annotations

import asyncio
import itertools
import shutil
from pathlib import Path

import pytest

from chatforge.chat import conversation as conv_store
from chatforge.chat.engine import ChatEngine
from chatforge.chat.history_store import HistoryStore
from chatforge.errors import AppError
from tests.fakes.openai_server import fake_openai_server, sse, text_chunks
from tests.unit.test_engine import Harness
from tests.unit.test_engine_images import photo, stored


class PastHarness(Harness):
    """``Harness`` with a store of past chats and a clock that moves."""

    def new_engine(self) -> ChatEngine:
        self.store = HistoryStore(self.paths.chats_dir, self.paths.attachments_dir)
        ticks = itertools.count(1_700_000_000 + 100_000 * len(getattr(self, "events", [])))
        return ChatEngine(
            providers=self.providers,
            tools=self.tools,
            get_config=lambda: self.cfg,
            conversation_file=self.paths.conversation_file,
            clock=lambda: float(next(ticks)),
            history=self.store,
        )

    def say(self, *texts: str) -> None:
        """A chat on screen, without a model."""
        for text in texts:
            for role in ("user", "assistant"):
                content = text if role == "user" else f"About {text}"
                self.engine.conversation.append(
                    {"role": role, "content": content, "_ts": self.engine._clock()}  # noqa: SLF001
                )

    def restart(self) -> None:
        self.engine = self.new_engine()

    @property
    def screen(self) -> list[str]:
        return [i["content"] for i in self.engine.conversation_items()]

    def past(self) -> list[str]:
        """Titles of the past chats the user sees as past (not the one that is open)."""
        rows = self.store.listing(open_id=self.engine.chat_id)["chats"]
        assert len({r["id"] for r in rows}) == len(rows)
        return [r["title"] for r in rows if not r["open"]]

    def id_of(self, title: str) -> str:
        return next(c["id"] for c in self.store.listing()["chats"] if c["title"] == title)


@pytest.fixture
def h(tmp_path: Path) -> PastHarness:
    return PastHarness(tmp_path, "http://127.0.0.1:9/v1")


async def test_clear_makes_a_past_chat_and_undo_takes_it_back(h: PastHarness) -> None:
    h.say("Alpha")
    assert await h.engine.clear_chat() is True
    assert h.screen == [] and h.past() == ["Alpha"]
    assert await h.engine.clear_chat() is False  # an empty chat is no past chat
    assert await h.engine.undo_clear() is True
    assert h.screen == ["Alpha", "About Alpha"] and h.store.listing()["total"] == 0
    assert await h.engine.undo_clear() is False
    # Cleared again: once in the list, also after a restart.
    await h.engine.clear_chat()
    assert h.past() == ["Alpha"]
    h.restart()
    assert h.screen == [] and h.past() == ["Alpha"]


async def test_open_keeps_the_chat_that_leaves_and_continues_the_other(h: PastHarness) -> None:
    h.say("Alpha")
    await h.engine.clear_chat()
    h.say("Beta")
    await h.engine.open_chat(h.id_of("Alpha"))
    assert h.screen == ["Alpha", "About Alpha"] and h.past() == ["Beta"]
    await h.engine.open_chat(h.engine.chat_id)  # the one on screen: nothing happens
    h.restart()
    assert h.screen == ["Alpha", "About Alpha"] and h.past() == ["Beta"]
    h.say("More")
    await h.engine.open_chat(h.id_of("Beta"))
    assert h.screen == ["Beta", "About Beta"] and h.past() == ["Alpha"]
    assert h.store.listing()["total"] == 2
    await h.engine.open_chat(h.id_of("Alpha"))
    assert h.screen == ["Alpha", "About Alpha", "More", "About More"]
    # Undo after clearing a chat that was a past chat before: it still is one afterwards.
    await h.engine.clear_chat()
    assert await h.engine.undo_clear() and h.past() == ["Beta"]
    assert h.store.listing()["total"] == 2


async def test_opening_while_a_reply_is_written_keeps_what_it_said(tmp_path) -> None:
    slow = sse(text_chunks("one two three four five six seven eight", 8), event_delay_s=0.15)
    with fake_openai_server(slow) as srv:
        h = PastHarness(tmp_path, srv.base_url)
        h.say("Alpha")
        await h.engine.clear_chat()
        task = asyncio.create_task(h.engine.send("Count", "r1", h.events.append))
        async with asyncio.timeout(10):
            while not h.of("chat.delta"):
                await asyncio.sleep(0.01)
        await h.engine.open_chat(h.id_of("Alpha"))
        await task
        await h.engine.flush()
    assert h.screen == ["Alpha", "About Alpha"]
    assert h.events[-1]["type"] == "chat.error" and h.events[-1]["code"] == "cancelled"
    kept = h.store.load(h.id_of("Count")).items()
    assert kept[0]["content"] == "Count"
    assert kept[1]["stopped"] is True and kept[1]["content"].startswith("one")
    h.restart()
    assert h.screen == ["Alpha", "About Alpha"]


async def test_two_things_at_once_end_in_order(h: PastHarness) -> None:
    for name in ("Alpha", "Beta"):
        h.say(name)
        await h.engine.clear_chat()
    h.say("Gamma")
    alpha, beta = h.id_of("Alpha"), h.id_of("Beta")
    await asyncio.gather(
        h.engine.clear_chat(),
        h.engine.clear_chat(),
        h.engine.open_chat(alpha),
        h.engine.open_chat(beta),
    )
    assert h.screen == ["Beta", "About Beta"] and sorted(h.past()) == ["Alpha", "Gamma"]
    h.restart()
    assert h.screen == ["Beta", "About Beta"] and sorted(h.past()) == ["Alpha", "Gamma"]


async def test_a_message_sent_during_a_switch_lands_in_the_new_chat(tmp_path) -> None:
    with fake_openai_server(sse(text_chunks("Hello.", 1))) as srv:
        h = PastHarness(tmp_path, srv.base_url)
        h.say("Alpha")
        clearing = asyncio.create_task(h.engine.clear_chat())
        await asyncio.sleep(0)  # it has begun, and is writing
        await h.engine.send("Next", "r1", h.events.append)
        assert await clearing is True
    assert h.screen == ["Next", "Hello."] and h.past() == ["Alpha"]
    assert await h.engine.undo_clear() is False


async def test_a_chat_that_cannot_be_kept_is_not_cleared(h: PastHarness, monkeypatch) -> None:
    h.say("Alpha")
    await h.engine.clear_chat()
    h.say("Beta")
    alpha = h.id_of("Alpha")

    def full(*_a, **_kw):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(h.store, "archive", full)
    for switch in (h.engine.clear_chat, lambda: h.engine.open_chat(alpha)):
        with pytest.raises(AppError) as err:
            await switch()
        assert err.value.code == "not_saved" and err.value.hint
        assert h.screen == ["Beta", "About Beta"]
    monkeypatch.undo()
    h.restart()
    assert h.screen == ["Beta", "About Beta"] and h.past() == ["Alpha"]


async def test_a_damaged_or_missing_chat_leaves_the_screen_alone(h: PastHarness) -> None:
    h.say("Alpha")
    await h.engine.clear_chat()
    h.say("Beta")
    alpha = h.id_of("Alpha")
    path = h.paths.chats_dir / f"{alpha}.json"
    path.write_bytes(path.read_bytes()[:-30])
    for chat_id, code in (
        (alpha, "unreadable"),
        ("20260101-000000-0badf00d", "not_found"),
        ("../conversation", "bad_request"),
    ):
        with pytest.raises(AppError) as err:
            await h.engine.open_chat(chat_id)
        assert err.value.code == code
        assert h.screen == ["Beta", "About Beta"]
    assert path.exists()


async def test_history_off_keeps_nothing_new_and_asks_before_a_loss(h: PastHarness) -> None:
    h.say("Alpha")
    await h.engine.clear_chat()
    h.cfg.chat.keep_history = False
    h.say("Beta")
    assert await h.engine.clear_chat() is False
    assert h.past() == ["Alpha"]
    assert await h.engine.undo_clear() is True  # Undo works all the same
    alpha = h.id_of("Alpha")
    with pytest.raises(AppError) as err:
        await h.engine.open_chat(alpha)
    assert err.value.code == "not_kept" and h.screen == ["Beta", "About Beta"]
    await h.engine.open_chat(alpha, discard=True)
    assert h.screen == ["Alpha", "About Alpha"] and h.store.listing()["total"] == 1
    # Only looked at: leaving it loses nothing, and what was kept stays kept.
    await h.engine.clear_chat()
    await h.engine.open_chat(alpha)
    await h.engine.clear_chat()
    assert h.past() == ["Alpha"]


async def test_chats_that_are_not_saved_leave_no_history(h: PastHarness) -> None:
    h.cfg.chat.persist_conversation = False
    h.say("Alpha")
    assert await h.engine.clear_chat() is False
    assert h.store.listing()["total"] == 0 and not h.paths.conversation_file.exists()
    assert await h.engine.undo_clear() is True


async def test_delete_frees_pictures_and_keeps_the_others(tmp_path) -> None:
    red, blue, both = photo("r.png"), photo("b.png", (10, 10, 200)), photo("x.png", (9, 99, 9))
    with fake_openai_server(*[sse(text_chunks("ok", 1)) for _ in range(4)]) as srv:
        h = PastHarness(tmp_path, srv.base_url)
        await h.engine.send("Red", "r1", h.events.append, attachments=[red, both])
        await h.engine.clear_chat()
        await h.engine.send("Blue", "r2", h.events.append, attachments=[blue, both])
        everything = sorted(p.image.file for p in (red, blue, both))
        assert stored(h) == everything  # the end of a turn cleans up, but not a past chat's
        h.restart()
        await asyncio.sleep(0.2)  # the start does too
        assert stored(h) == everything
        await h.engine.clear_chat()
        await h.engine.delete_chats(h.id_of("Red"))
        assert stored(h) == sorted(p.image.file for p in (blue, both))
        # A file nobody can read may need any picture: it keeps the ones it names.
        path = h.paths.chats_dir / f"{h.id_of('Blue')}.json"
        path.write_bytes(path.read_bytes()[200:])
        await h.engine.send("Third", "r3", h.events.append)
        h.restart()
        await asyncio.sleep(0.2)
        assert stored(h) == sorted(p.image.file for p in (blue, both))
        assert await h.engine.delete_chats() == 1
        assert stored(h) == [] and h.screen == ["Third", "ok"]


async def test_pictures_of_a_message_being_answered_survive_a_delete(tmp_path) -> None:
    pic = photo()
    slow = sse(text_chunks("one two three four", 4), event_delay_s=0.15)
    with fake_openai_server(slow) as srv:
        h = PastHarness(tmp_path, srv.base_url)
        h.say("Alpha")
        await h.engine.clear_chat()
        task = asyncio.create_task(h.engine.send("Look", "r1", h.events.append, attachments=[pic]))
        async with asyncio.timeout(10):
            while not h.of("chat.start"):
                await asyncio.sleep(0.005)
        await h.engine.delete_chats(h.id_of("Alpha"))
        await task
    assert stored(h) == [pic.image.file]


async def test_a_deleted_chat_does_not_come_back_through_undo(h: PastHarness) -> None:
    for delete_all in (False, True):
        h.say("Alpha")
        await h.engine.clear_chat()
        await h.engine.delete_chats(None if delete_all else h.id_of("Alpha"))
        assert await h.engine.undo_clear() is False and h.screen == []
    # The chat on screen is not a past chat, and stays when all of those go.
    h.say("Beta")
    await h.engine.clear_chat()
    await h.engine.open_chat(h.id_of("Beta"))
    with pytest.raises(AppError) as err:
        await h.engine.delete_chats(h.engine.chat_id)
    assert err.value.code == "open_now"
    assert await h.engine.delete_chats() == 1
    assert h.screen == ["Beta", "About Beta"]
    await h.engine.clear_chat()
    assert h.past() == ["Beta"]


async def test_editing_the_first_message_away_starts_another_chat(h: PastHarness) -> None:
    h.say("Alpha")
    await h.engine.clear_chat()
    await h.engine.open_chat(h.id_of("Alpha"))
    h.engine.drop_last_turn()
    assert h.engine.chat_id is None
    h.say("Alpha, better")
    await h.engine.clear_chat()
    assert h.past() == ["Alpha, better", "Alpha"]


async def test_a_conversation_file_from_an_older_version(h: PastHarness) -> None:
    """0.2.1 writes no ``chat_id``: the same chat still gets the same id at every start."""
    h.say("Alpha")
    data = h.engine.conversation.to_json()
    del data["chat_id"]
    h.paths.conversation_file.parent.mkdir(parents=True, exist_ok=True)
    h.paths.conversation_file.write_text(conv_store.json.dumps(data), encoding="utf-8")
    h.restart()
    first = h.engine.chat_id
    h.restart()
    assert first and h.engine.chat_id == first
    await h.engine.clear_chat()
    h.paths.conversation_file.write_text(conv_store.json.dumps(data), encoding="utf-8")
    h.restart()  # as if the clear had crashed after the first of its two writes
    assert h.past() == []
    await h.engine.clear_chat()
    assert h.past() == ["Alpha"]


async def test_a_crash_at_any_moment_loses_no_chat(tmp_path, monkeypatch) -> None:
    """The data folder is copied before and after every single change on disk while chats are
    cleared, brought back, opened and deleted; ChatForge then starts on each copy."""
    h = PastHarness(tmp_path, "http://127.0.0.1:9/v1")
    h.say("Alpha")
    await h.engine.clear_chat()
    copies: list[tuple[str, Path]] = []
    step = ""

    def snap() -> None:
        target = tmp_path / "copies" / str(len(copies))
        shutil.copytree(h.paths.home, target)
        copies.append((step, target))

    real_replace, real_unlink = conv_store.os.replace, Path.unlink

    def replace(src, dst):
        snap()  # the new file is written, but not in place yet
        real_replace(src, dst)
        snap()

    def unlink(self, *a, **kw):
        real_unlink(self, *a, **kw)  # raises for a temporary file that has its name already
        snap()

    h.say("Beta")
    await h.engine._settle(h.engine._submit())  # noqa: SLF001
    monkeypatch.setattr(conv_store.os, "replace", replace)
    monkeypatch.setattr(Path, "unlink", unlink)
    step = "clear"
    await h.engine.clear_chat()
    step = "undo"
    await h.engine.undo_clear()
    step = "open"
    await h.engine.open_chat(h.id_of("Alpha"))
    h.say("Alpha 2")
    step = "open again"
    await h.engine.open_chat(h.id_of("Beta"))
    monkeypatch.undo()

    assert {s for s, _p in copies} == {"clear", "undo", "open", "open again"}
    assert len(copies) >= 12
    for name, home in copies:
        crashed = PastHarness(tmp_path / "unused", "http://127.0.0.1:9/v1")
        crashed.paths = type(h.paths).from_home(home)
        crashed.restart()
        await asyncio.sleep(0)
        crashed.store.refresh()
        first = crashed.screen[:1]
        found = sorted([*first, *crashed.past()])
        assert found == ["Alpha", "Beta"], (name, home.name)
        assert not list(home.rglob("chats/*.tmp"))
        # And it goes on from there without a chat turning up twice.
        await crashed.engine.clear_chat()
        assert sorted(crashed.past()) == ["Alpha", "Beta"], (name, home.name)


async def test_an_engine_without_a_running_loop_reads_the_list_at_once(h: PastHarness) -> None:
    h.say("Alpha")
    await h.engine.clear_chat()
    engine = await asyncio.to_thread(h.new_engine)
    assert h.store.pictures() == set() and engine.chat_id is None
