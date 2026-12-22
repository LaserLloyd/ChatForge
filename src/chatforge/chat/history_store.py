"""Past chats: one file per chat in ``Paths.chats_dir``, listed newest first and searched.

A chat becomes a past chat when it leaves the screen (Clear chat, or another chat is opened);
``chat.engine`` writes it here *before* it writes the current ``conversation.json`` over, so at
every moment at least one complete copy is on disk. A past chat that is opened again keeps its
file here until it leaves the screen again and is written anew. Both copies carry the same id
(``Conversation.chat_id``, the file's name), so they are one chat to the list.

``<id>.json`` is one JSON object written as two lines::

    {"schema": 1, "chat": {"id", "title", "created", "updated", "messages", "stored",
     "pictures", "picture_bytes"},
    "conversation": {... what conversation.json holds ...}}

The list needs only the first line, so it does not read the chats themselves.

* Every file stands alone: one that cannot be read is counted (``unreadable``), never deleted
  or moved, and the rest work as usual.
* At most ``max_chats`` chats and ``max_bytes`` (their pictures included) are kept; the ones
  not used for longest go first.
* The pictures of a chat are copied to ``pictures\\`` in the same folder when it is written, and
  back to the attachments folder when it is opened. The attachments folder is only about the
  chat on screen (and an older ChatForge empties it of everything else).
* An id from a page is a file name only after :func:`valid_id` has accepted it.
* Titles and text are the user's: nothing here logs them or puts them in an error message.

Everything but :meth:`HistoryStore.pictures` reads or writes the disk: call it from a worker
thread, never on the core loop. The store is safe to use from several threads at once.
"""

from __future__ import annotations

import collections
import contextlib
import json
import os
import re
import shutil
import threading
import time
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from chatforge import images
from chatforge.chat import conversation as conv_store
from chatforge.chat.conversation import CHAT_ID_RE, Conversation
from chatforge.errors import AppError
from chatforge.logging_setup import get_logger

log = get_logger(__name__)

SCHEMA = 1
#: The newest chats kept, and how much they may take on disk with their pictures.
MAX_CHATS = 500
MAX_BYTES = 500 * 1024 * 1024
TITLE_CHARS = 80
SNIPPET_CHARS = 110
#: Text of chats kept in memory between searches (characters); the rest is read again.
SEARCH_CACHE_CHARS = 12_000_000

UNTITLED = "Chat without a title"

_FILE_RE = re.compile(rf"({CHAT_ID_RE.pattern})\.json")
_TMP_RE = re.compile(rf"{CHAT_ID_RE.pattern}\.json\.\d+\.tmp")
_PICTURE_RE = re.compile(rb"[0-9a-f]{64}\.(?:jpg|png)")
#: Characters that would garble a one-line title: controls, and direction overrides.
_TITLE_JUNK_RE = re.compile("[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]+")


def valid_id(value: Any) -> bool:
    """Is ``value`` an id this module made (and so safe as a file name)?"""
    return isinstance(value, str) and CHAT_ID_RE.fullmatch(value) is not None


def checked_id(chat_id: Any) -> str:
    """``chat_id``, or an :class:`AppError` when it is not an id made here."""
    if not valid_id(chat_id):
        raise AppError("That is not a past chat.", code="bad_request", hint="Pick it in the list.")
    return chat_id


def _gone() -> AppError:
    return AppError("That chat is no longer there.", code="not_found", hint="It was deleted.")


# --------------------------------------------------------------------------- #
# What a chat is called, and what search looks through
# --------------------------------------------------------------------------- #


def clean_title(text: Any) -> str:
    """``text`` as a one-line title of at most :data:`TITLE_CHARS` characters ("" if none)."""
    # A long paste is a title from its first lines: no need to go through all of it.
    line = " ".join(_TITLE_JUNK_RE.sub(" ", str(text or "")[:2000]).split())
    if len(line) <= TITLE_CHARS:
        return line
    cut = line[: TITLE_CHARS - 1]
    head, space, _rest = cut.rpartition(" ")
    return (head if space and len(head) > TITLE_CHARS // 2 else cut).rstrip(" ,.;:") + "…"


def title_of(items: list[dict]) -> str:
    """The title of a chat (``Conversation.items``): what the first message with any words in
    it says, else the name of its first file."""
    users = [i for i in items if i.get("role") == "user"]
    for item in users:
        title = clean_title(item.get("content"))
        if title:
            return title
    for item in users:
        for file in item.get("attachments") or []:
            title = clean_title(file.get("name"))
            if title:
                return title
    return UNTITLED


def _text_of(items: list[dict]) -> str:
    """What the user can see in a chat: messages, and the names of files and documents (not
    the text inside attached files)."""
    parts: list[str] = []
    for item in items:
        if item.get("role") == "notice":
            continue
        parts.append(str(item.get("content") or ""))
        parts += [str(f.get("name") or "") for f in item.get("attachments") or []]
        parts += [str(d.get("name") or "") for d in item.get("documents") or []]
    return "\n".join(p for p in parts if p)


def _fold(text: str) -> str:
    return unicodedata.normalize("NFKC", text).casefold()


def _snippet(text: str, words: list[str]) -> str:
    """The surroundings of the first of ``words`` in ``text``, on one line."""
    found = None
    for word in words:
        found = re.search(re.escape(word), text, re.IGNORECASE)
        if found:
            break
    if found is None:
        return ""
    start = max(0, found.start() - SNIPPET_CHARS // 3)
    end = min(len(text), start + SNIPPET_CHARS)
    line = " ".join(_TITLE_JUNK_RE.sub(" ", text[start:end]).split())
    return f"{'…' if start else ''}{line}{'…' if end < len(text) else ''}"


# --------------------------------------------------------------------------- #
# The store
# --------------------------------------------------------------------------- #


@dataclass(frozen=True)
class Entry:
    """One file. ``title`` is ``None`` when it could not be read."""

    id: str
    stamp: tuple[int, int]
    title: str | None = None
    created: float = 0.0
    updated: float = 0.0
    messages: int = 0  # as the user counts them: questions and replies
    stored: int = 0  # with tool calls and their results
    #: Stored pictures it needs; ``None`` when that is not known (the file is locked).
    pictures: frozenset[str] | None = field(default_factory=frozenset)
    picture_bytes: int = 0

    @property
    def readable(self) -> bool:
        return self.title is not None

    @property
    def size(self) -> int:
        return self.stamp[1] + self.picture_bytes


def _number(value: Any) -> float:
    ok = isinstance(value, int | float) and not isinstance(value, bool)
    # Dates a clock can show (NaN and infinity fail both comparisons).
    return float(value) if ok and 0 <= value < 4e9 else 0.0


class HistoryStore:
    def __init__(
        self,
        folder: Path,
        pictures_dir: Path | None = None,
        *,
        max_chats: int = MAX_CHATS,
        max_bytes: int = MAX_BYTES,
    ) -> None:
        self.folder = Path(folder)
        self.max_chats = max_chats
        self.max_bytes = max_bytes
        #: Where the chat on screen has its pictures, and where past chats have copies.
        self._screen_pictures = Path(pictures_dir) if pictures_dir is not None else None
        self._pictures_dir = self.folder / "pictures"
        self._lock = threading.RLock()
        #: Replaced as a whole, never changed in place: readers need no lock.
        self._index: dict[str, Entry] | None = None
        self._texts: dict[str, tuple[tuple[int, int], str]] = {}

    # -- the index --------------------------------------------------------- #

    def refresh(self) -> dict[str, Entry]:
        """Look through the folder; only files that are new or changed are opened."""
        with self._lock:
            old = self._index or {}
            index: dict[str, Entry] = {}
            try:
                found = list(os.scandir(self.folder))
            except FileNotFoundError:
                found = []
            except OSError as exc:
                log.warning("past_chats_unavailable", error=type(exc).__name__)
                if self._index is None:
                    raise AppError(
                        "The past chats could not be read.",
                        code="unreadable",
                        hint="Close other programs that use ChatForge's data folder, and try again.",
                    ) from None
                return self._index
            for item in found:
                if _TMP_RE.fullmatch(item.name):  # half a write that a crash left behind
                    with contextlib.suppress(OSError):
                        os.unlink(item.path)
                    continue
                match = _FILE_RE.fullmatch(item.name)
                if match is None:
                    continue
                chat_id = match.group(1)
                try:
                    stat = item.stat()
                except OSError:
                    continue  # gone meanwhile
                stamp = (stat.st_mtime_ns, stat.st_size)
                known = old.get(chat_id)
                if known is not None and known.stamp == stamp and known.pictures is not None:
                    index[chat_id] = known
                else:
                    index[chat_id] = self._entry(chat_id, stamp)
            self._index = index
            return index

    def _path(self, chat_id: str) -> Path:
        return self.folder / f"{chat_id}.json"

    def _entry(self, chat_id: str, stamp: tuple[int, int]) -> Entry:
        path = self._path(chat_id)
        try:
            with path.open("rb") as fh:
                line = fh.readline().strip()
            try:
                if not line.endswith(b","):
                    raise ValueError("not the first of two lines")
                head = json.loads(line[:-1] + b"}")["chat"]
            except (ValueError, TypeError, KeyError, RecursionError):
                # Not the two lines written here: a file somebody edited, or a damaged one.
                data = json.loads(path.read_bytes())
                Conversation.from_json(data["conversation"])
                head = data["chat"]
            if not isinstance(head, dict):
                raise ValueError("no head")
            names = head.get("pictures")
            return Entry(
                id=chat_id,
                stamp=stamp,
                title=clean_title(head.get("title")) or UNTITLED,
                created=_number(head.get("created")),
                updated=_number(head.get("updated")),
                messages=int(_number(head.get("messages"))),
                stored=int(_number(head.get("stored"))),
                pictures=frozenset(str(n) for n in names if images.stored_file({"file": n}))
                if isinstance(names, list)
                else self._pictures_in(path),
                picture_bytes=int(_number(head.get("picture_bytes"))),
            )
        except OSError as exc:  # locked for now: looked at again the next time
            log.warning("past_chat_unreadable", chat=chat_id, error=type(exc).__name__)
            return Entry(id=chat_id, stamp=stamp, pictures=None)
        except (ValueError, TypeError, KeyError, AttributeError, RecursionError) as exc:
            log.warning("past_chat_unreadable", chat=chat_id, error=type(exc).__name__)
            return Entry(id=chat_id, stamp=stamp, pictures=self._pictures_in(path))

    @staticmethod
    def _pictures_in(path: Path) -> frozenset[str] | None:
        """The pictures a damaged file names anywhere, so that they are kept with it."""
        try:
            return frozenset(n.decode() for n in _PICTURE_RE.findall(path.read_bytes()))
        except OSError:
            return None

    def pictures(self) -> set[str] | None:
        """Every stored picture a past chat needs, from memory; ``None`` while that is not
        known (nothing read yet, or a file is locked), when no picture may be deleted."""
        index = self._index
        if index is None:
            return None
        out: set[str] = set()
        for entry in index.values():
            if entry.pictures is None:
                return None
            out |= entry.pictures
        return out

    def has(self, chat_id: str | None) -> bool:
        return chat_id is not None and chat_id in (self._index or {})

    def is_saved(self, conv: Conversation) -> bool:
        """Is ``conv`` here exactly as it is now (opened, and nothing written since)?"""
        with self._lock:
            entry = self.refresh().get(conv.ensure_id() or "")
            return entry is not None and entry.readable and self._matches(entry, conv)

    @staticmethod
    def _matches(entry: Entry, conv: Conversation) -> bool:
        return (entry.stored, entry.updated) == (len(conv), _last_ts(conv))

    # -- reading ----------------------------------------------------------- #

    def _read(self, chat_id: str) -> tuple[dict, Conversation]:
        """``(head, conversation)`` of one file. Raises :class:`AppError`."""
        path = self._path(chat_id)
        try:
            data = json.loads(conv_store._patiently(path.read_bytes))
            conv = Conversation.from_json(data["conversation"])
            conv.items()  # what the page will ask for: a damaged message fails here, not there
            head = data["chat"]
            if not isinstance(head, dict):
                raise ValueError("no head")
        except FileNotFoundError:
            raise _gone() from None
        except PermissionError:
            raise AppError(
                "That chat is in use by another program right now.",
                code="unreadable",
                hint="Wait a moment and try again.",
            ) from None
        except (OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError) as exc:
            log.warning("past_chat_unreadable", chat=chat_id, error=type(exc).__name__)
            raise AppError(
                "That chat cannot be opened: its file is damaged.",
                code="unreadable",
                hint="The file was left as it is. Your other chats are fine.",
            ) from None
        conv.chat_id = chat_id
        return head, conv

    def load(self, chat_id: Any) -> Conversation:
        """A chat to continue, with its pictures back where the chat on screen has them."""
        conv = self._read(checked_id(chat_id))[1]
        if self._screen_pictures is not None:
            for name in images.referenced(conv.messages):
                try:
                    _copy_picture(name, self._pictures_dir, self._screen_pictures)
                except OSError as exc:  # it reaches the model as "no longer available"
                    log.warning("past_picture_not_restored", error=type(exc).__name__)
        return conv

    def listing(self, query: Any = "", *, open_id: str | None = None) -> dict[str, Any]:
        """``{chats: [{id, title, created, updated, messages, open, snippet}], total,
        unreadable}``, newest first; ``query``: only chats with every word of it in their
        title or text."""
        words = _fold(str(query or "")[:200]).split()
        index = self.refresh()
        entries = sorted(
            (e for e in index.values() if e.readable), key=lambda e: (e.updated, e.id), reverse=True
        )
        chats = []
        for entry in entries:
            snippet = ""
            if words:
                hit = self._search(entry, words)
                if hit is None:
                    continue
                snippet = hit
            chats.append(
                {
                    "id": entry.id,
                    "title": entry.title,
                    "created": entry.created,
                    "updated": entry.updated,
                    "messages": entry.messages,
                    "open": entry.id == open_id,
                    "snippet": snippet,
                }
            )
        return {"chats": chats, "total": len(entries), "unreadable": len(index) - len(entries)}

    def _search(self, entry: Entry, words: list[str]) -> str | None:
        """A snippet ("" when the title says it all) if ``entry`` matches, else ``None``."""
        title = _fold(entry.title or "")
        rest = [w for w in words if w not in title]
        if not rest:
            return ""
        text = self._text(entry)
        folded = _fold(text)
        return _snippet(text, rest) if all(w in folded for w in rest) else None

    def _text(self, entry: Entry) -> str:
        cached = self._texts.get(entry.id)
        if cached is not None and cached[0] == entry.stamp:
            return cached[1]
        try:
            text = _text_of(self._read(entry.id)[1].items())
        except AppError:
            return ""
        with self._lock:
            if sum(len(t) for _s, t in self._texts.values()) + len(text) <= SEARCH_CACHE_CHARS:
                self._texts[entry.id] = (entry.stamp, text)
        return text

    # -- writing ----------------------------------------------------------- #

    def archive(self, conv: Conversation) -> bool:
        """Write ``conv`` to its file, whole or not at all, and drop the oldest chats past the
        limits. True when it had no file yet. Raises ``OSError``: then nothing changed."""
        chat_id = conv.ensure_id()
        if chat_id is None or not valid_id(chat_id):
            raise ValueError("not a chat")
        with self._lock:
            self._texts.clear()  # searches are over: give the memory back
            known = self.refresh().get(chat_id)
            if known is not None and known.readable and self._matches(known, conv):
                return False  # it was only read
            items = conv.items()
            pictures = sorted(images.referenced(conv.messages))
            if self._screen_pictures is not None:
                for name in pictures:
                    _copy_picture(name, self._screen_pictures, self._pictures_dir)
            title = known.title if known is not None and known.readable else title_of(items)
            head = {
                "id": chat_id,
                "title": title,
                "created": _number(conv.messages[0].get("_ts")) or time.time(),
                "updated": _last_ts(conv) or time.time(),
                "messages": sum(i.get("role") in ("user", "assistant") for i in items),
                "stored": len(conv),
                "pictures": pictures,
                "picture_bytes": sum(self._picture_size(n) for n in pictures),
            }
            self._write(chat_id, head, conv)
            self._prune(keep=chat_id)
            return known is None

    def _picture_size(self, name: str) -> int:
        try:
            return (self._pictures_dir / name).stat().st_size
        except OSError:
            return 0

    def _write(self, chat_id: str, head: dict, conv: Conversation) -> None:
        first = json.dumps({"schema": SCHEMA, "chat": head}, ensure_ascii=False, default=str)
        payload = f'{first[:-1]},\n"conversation": {conv_store.serialize(conv)}}}\n'
        path = self._path(chat_id)
        conv_store.write_atomic(path, conv_store.encodable(payload))
        stat = path.stat()
        entry = self._entry(chat_id, (stat.st_mtime_ns, stat.st_size))
        self._index = {**(self._index or {}), chat_id: entry}

    def _prune(self, keep: str) -> None:
        entries = sorted(
            (e for e in (self._index or {}).values() if e.readable), key=lambda e: e.updated
        )
        # A picture several chats use is on disk once, and goes with the last of them.
        used = collections.Counter(n for e in entries for n in e.pictures or ())
        count = len(entries)
        size = sum(e.stamp[1] for e in entries) + sum(self._picture_size(n) for n in used)
        dropped = 0
        for entry in entries:
            if count <= self.max_chats and size <= self.max_bytes:
                break
            if entry.id == keep:
                continue
            with contextlib.suppress(AppError):
                self._unlink(entry.id)
                count, size, dropped = count - 1, size - entry.stamp[1], dropped + 1
                used.subtract(entry.pictures or ())
                size -= sum(self._picture_size(n) for n in entry.pictures or () if not used[n])
        if dropped:
            log.info("past_chats_pruned", count=dropped)
            self._clean_pictures()

    def _clean_pictures(self) -> None:
        """Delete the copies no past chat needs; none while that is not known."""
        keep = self.pictures()
        if keep is not None:
            with contextlib.suppress(OSError):
                images.cleanup(self._pictures_dir, keep)

    def rename(self, chat_id: Any, title: Any) -> str:
        """Give a chat another title ("" : the one from its first message). Returns it."""
        chat_id = checked_id(chat_id)
        with self._lock:
            head, conv = self._read(chat_id)
            head = {**head, "title": clean_title(title) or title_of(conv.items())}
            try:
                self._write(chat_id, head, conv)
            except OSError as exc:
                log.warning("past_chat_save_failed", error=type(exc).__name__)
                raise AppError(
                    "The new name could not be saved.",
                    code="not_saved",
                    hint="Check that the disk is not full, and try again.",
                ) from None
            return head["title"]

    def _unlink(self, chat_id: str) -> None:
        try:
            conv_store._patiently(self._path(chat_id).unlink)
        except FileNotFoundError:
            pass
        except OSError as exc:
            log.warning("past_chat_delete_failed", error=type(exc).__name__)
            raise AppError(
                "The chat could not be deleted: another program is using its file.",
                code="not_deleted",
                hint="Wait a moment and try again.",
            ) from None
        index = dict(self._index or {})
        index.pop(chat_id, None)
        self._index = index
        self._texts.pop(chat_id, None)

    def delete(self, chat_id: Any) -> None:
        """Delete one chat for good (one that is gone already is fine)."""
        chat_id = checked_id(chat_id)
        with self._lock:
            self.refresh()
            self._unlink(chat_id)
            self._clean_pictures()

    def delete_all(self) -> list[str]:
        """Delete every chat, the unreadable ones too: whoever asks for this wants nothing
        left. Returns the ids that went; raises when one would not, after trying them all."""
        gone: list[str] = []
        failed: AppError | None = None
        with self._lock:
            self._texts.clear()
            for chat_id in list(self.refresh()):
                try:
                    self._unlink(chat_id)
                    gone.append(chat_id)
                except AppError as exc:
                    failed = exc
            self._clean_pictures()
        log.info("past_chats_deleted", count=len(gone))
        if failed is not None:
            raise AppError(
                "Some chats could not be deleted: another program is using their files.",
                code="not_deleted",
                hint="Wait a moment and try again.",
            )
        return gone

    # -- export ------------------------------------------------------------ #

    def markdown(self, chat_id: Any) -> tuple[str, str]:
        """``(title, the chat as Markdown)``."""
        head, conv = self._read(checked_id(chat_id))
        title = clean_title(head.get("title")) or UNTITLED
        return title, to_markdown(title, conv.items())


def _copy_picture(name: str, source: Path, target: Path) -> None:
    """Copy one stored picture, whole or not at all. One that is there already (the name is
    the hash of the bytes) or not in ``source`` is fine. Raises ``OSError``."""
    if images.stored_file({"file": name}) is None or not (source / name).is_file():
        return
    if (target / name).is_file():
        return
    target.mkdir(parents=True, exist_ok=True)
    tmp = target / f"{name}.{os.getpid()}.tmp"
    try:
        shutil.copyfile(source / name, tmp)
        os.replace(tmp, target / name)
    finally:
        with contextlib.suppress(OSError):
            tmp.unlink()


def _last_ts(conv: Conversation) -> float:
    for msg in reversed(conv.messages):
        ts = _number(msg.get("_ts"))
        if ts:
            return ts
    return 0.0


def _when(ts: Any) -> str:
    value = _number(ts)
    return time.strftime("%Y-%m-%d %H:%M", time.localtime(value)) if value else ""


def to_markdown(title: str, items: list[dict]) -> str:
    """A chat for reading elsewhere: who wrote what and when, and the names of the files."""
    out = [f"# {title}", ""]
    for item in items:
        if item.get("role") not in ("user", "assistant"):
            continue
        if item["role"] == "user":
            who = "You"
            action = (item.get("action") or {}).get("label")
            notes = [f"Quick action: {action}"] if action else []
            names = [str(f.get("name")) for f in item.get("attachments") or []]
            notes += [f"Attached: {', '.join(names)}"] if names else []
        else:
            model = str(item.get("model") or "").split("/")[-1]
            who = f"ChatForge ({model})" if model else "ChatForge"
            names = [str(d.get("name")) for d in item.get("documents") or []]
            notes = [f"Saved: {', '.join(names)}"] if names else []
            notes += ["Stopped before the end"] if item.get("stopped") else []
        when = _when(item.get("ts"))
        out += ["---", "", f"**{who}**" + (f" · {when}" if when else ""), ""]
        out += [f"*{n}*\n" for n in notes]
        text = str(item.get("content") or "").strip()
        out += [text, ""] if text else []
    return "\n".join(out).rstrip() + "\n"


__all__ = [
    "MAX_BYTES",
    "MAX_CHATS",
    "Entry",
    "HistoryStore",
    "checked_id",
    "to_markdown",
    "valid_id",
]
