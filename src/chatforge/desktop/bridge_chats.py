"""The bridge's methods for past chats (``Api`` inherits them; ``chat.history_store``).

They run on pywebview's worker threads. Reading (list, search, export) happens right there;
what changes the chat on screen, or the pictures it shares with past ones, goes through
``ChatEngine`` on the core loop, which does its disk work in a thread. Titles and text are
the user's: none of these puts one in a log line or an error message.
"""

from __future__ import annotations

import contextlib
import re
from collections.abc import Callable
from typing import Any

from chatforge.chat import history_store
from chatforge.errors import AppError


class PastChats:
    """Mixed into ``desktop.bridge.Api``; every public method is in ``CONTRACT_METHODS``."""

    _s: Any
    _cfg: Any
    _guard: Callable[..., dict[str, Any]]
    _run: Callable[..., Any]
    _emit: Callable[[dict[str, Any]], None]
    _conversation: Callable[[], list[dict[str, Any]]]

    def _past_chats(self) -> history_store.HistoryStore:
        store = self._s.history
        if store is None or self._s.engine is None:
            raise AppError(
                "Past chats are not available.", code="server", hint="See Settings → Logs."
            )
        return store

    def _chats_changed(self) -> None:
        """Another open window may show the list."""
        self._emit({"type": "chats.changed"})

    def list_chats(self, query: str | None = None) -> dict[str, Any]:
        """The past chats, newest first; with ``query``, those with every word of it in their
        title or text. ``{ok, chats: [{id, title, created, updated, messages, open,
        snippet}], total, unreadable, enabled, off_reason, limit}``. ``open``: it is the chat
        on screen. ``enabled``: chats are being kept; if not, ``off_reason`` is ``setting``
        (``chat.keep_history``) or ``not_saved`` (``chat.persist_conversation`` is off)."""

        def impl() -> dict[str, Any]:
            store = self._past_chats()
            found = store.listing(query, open_id=self._s.engine.chat_id)
            chat = self._cfg.chat
            reason = None if chat.keep_history else "setting"
            if not chat.persist_conversation:
                reason = "not_saved"
            return {
                "ok": True,
                **found,
                "enabled": reason is None,
                "off_reason": reason,
                "limit": store.max_chats,
                "limit_mb": store.max_bytes // 1024**2,
            }

        return self._guard(impl, "list_chats")

    def open_chat(self, chat_id: str, discard: bool = False) -> dict[str, Any]:
        """Continue a past chat: it takes the place of the one on screen, which becomes a past
        chat (a running reply is stopped and what it said so far kept). ``{ok,
        conversation}``. ``not_kept``: past chats are off, so the chat on screen would be
        lost; ``discard`` true says that is fine."""

        def impl() -> dict[str, Any]:
            self._past_chats()
            self._run(self._s.engine.open_chat(chat_id, discard=bool(discard)))
            self._chats_changed()
            return {"ok": True, "conversation": self._conversation()}

        return self._guard(impl, "open_chat")

    def rename_chat(self, chat_id: str, title: str) -> dict[str, Any]:
        """``{ok, title}``: the title as saved (one line, shortened). An empty one goes back
        to the title made from the first message."""

        def impl() -> dict[str, Any]:
            saved = self._past_chats().rename(chat_id, title)
            self._chats_changed()
            return {"ok": True, "title": saved}

        return self._guard(impl, "rename_chat")

    def delete_chat(self, chat_id: str) -> dict[str, Any]:
        """Delete one past chat for good, with the pictures only it used (the page asks
        first). ``open_now`` for the one on screen."""

        def impl() -> dict[str, Any]:
            self._past_chats()
            self._run(self._s.engine.delete_chats(history_store.checked_id(chat_id)))
            self._chats_changed()
            return {"ok": True}

        return self._guard(impl, "delete_chat")

    def delete_all_chats(self) -> dict[str, Any]:
        """Delete every past chat for good, damaged files too (the page asks first). The chat
        on screen stays. ``{ok, deleted}``."""

        def impl() -> dict[str, Any]:
            self._past_chats()
            try:
                deleted = self._run(self._s.engine.delete_chats())
                # Copies of unreadable chats kept beside the current one hold text as well.
                for kept in self._s.paths.home.glob("conversation.json*.bad"):
                    with contextlib.suppress(OSError):
                        kept.unlink()
            finally:
                self._chats_changed()  # also when some would not go
            return {"ok": True, "deleted": deleted}

        return self._guard(impl, "delete_all_chats")

    def export_chat(self, chat_id: str) -> dict[str, Any]:
        """Save a past chat as a Markdown file in the documents folder, the way
        ``create_document`` does. ``{ok, document: {name, path, size, kind}}``, for
        ``open_document`` and ``reveal_document``."""

        def impl() -> dict[str, Any]:
            from chatforge.tools import documents

            title, text = self._past_chats().markdown(chat_id)
            name = re.sub(r"[\\/]+", "-", title).rstrip(" .…")
            saved = documents.create_document(
                f"{name or 'Chat'}.md", text, "md", folder=self._cfg.tools.documents_dir
            )
            if saved.ok and saved.document:
                return {"ok": True, "document": saved.document}
            if saved.summary == "document too large":
                raise AppError(
                    "This chat is too long to save as one file.",
                    code="too_large",
                    hint="Open it and copy the parts you need.",
                )
            raise AppError(
                "The chat could not be saved as a file.",
                code="not_saved",
                hint="Check that the disk is not full and that your Documents folder can be "
                "written to, and try again.",
            )

        return self._guard(impl, "export_chat")


__all__ = ["PastChats"]
