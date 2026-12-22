"""One running copy of ChatForge, and a way for a second launch to wake the first.

# Adapted from StudioForge src/studioforge/tray/tray_app.py `acquire_single_instance` (MIT, LaserLloyd)

The first instance binds ``127.0.0.1:47831`` (the mutex) and runs an accept thread. A
second instance fails to bind, connects, sends ``SHOW <key>\\n`` and exits; the first answers
``CHATFORGE <key>\\n`` and invokes its ``on_show`` callback (show the popup). ``key`` stands for
the data folder, so another Windows user's ChatForge (the port is shared by everyone signed in
to the PC) is not mistaken for this user's.

Which copy has a data folder is settled by a lock on ``running.lock`` in it (:func:`claim`); the
port is how the others reach it. A port can also be taken by some other program, or reserved by Windows. :func:`claim` then
moves on to the next of :data:`PORTS` instead of taking silence for a running copy.
"""

from __future__ import annotations

import contextlib
import hashlib
import logging
import os
import socket
import threading
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any

SINGLE_INSTANCE_HOST = "127.0.0.1"
SINGLE_INSTANCE_PORT = 47831
#: Tried in order; all but the first are for a PC where something else has the first.
PORTS: tuple[int, ...] = tuple(range(SINGLE_INSTANCE_PORT, SINGLE_INSTANCE_PORT + 5))
SHOW_MESSAGE = b"SHOW\n"
REPLY_PREFIX = b"CHATFORGE "

_log = logging.getLogger(__name__)


def acquire_single_instance(
    port: int = SINGLE_INSTANCE_PORT, host: str = SINGLE_INSTANCE_HOST
) -> socket.socket | None:
    """Bind the mutex socket; ``None`` when another instance already holds it.

    ``SO_REUSEADDR`` is deliberately *not* set: on Windows it would let a second process
    bind the same address and defeat the whole guard.
    """
    # Adapted from StudioForge src/studioforge/tray/tray_app.py `acquire_single_instance` (MIT, LaserLloyd)
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        sock.bind((host, port))
        sock.listen(4)
    except OSError:
        with contextlib.suppress(OSError):
            sock.close()
        return None
    return sock


def signal_existing(
    port: int = SINGLE_INSTANCE_PORT, host: str = SINGLE_INSTANCE_HOST, timeout_s: float = 2.0
) -> bool:
    """Ask the running instance to show itself. ``True`` if the message was delivered."""
    try:
        with socket.create_connection((host, port), timeout=timeout_s) as conn:
            conn.sendall(SHOW_MESSAGE)
    except OSError:
        return False
    return True


def home_key(home: Path | str) -> str:
    """A short stand-in for a data folder (its path stays private to the user)."""
    name = os.path.normcase(os.path.abspath(home))
    return hashlib.sha256(name.encode("utf-8", "surrogatepass")).hexdigest()[:16]


def _ask(port: int, key: str, timeout_s: float = 2.0) -> str | None:
    """Ask whoever listens on ``port`` to show the ChatForge of ``key``. The key it answers
    with, ``""`` when it took the connection without a proper answer, ``None`` when nobody
    listens."""
    try:
        with socket.create_connection((SINGLE_INSTANCE_HOST, port), timeout=timeout_s) as conn:
            data = b""
            with contextlib.suppress(OSError):
                conn.sendall(f"SHOW {key}\n".encode("ascii"))
                while b"\n" not in data and len(data) < 128:
                    chunk = conn.recv(128)
                    if not chunk:
                        break
                    data += chunk
    except OSError:
        return None
    line = data.partition(b"\n")[0]
    if not line.startswith(REPLY_PREFIX):
        return ""
    return line[len(REPLY_PREFIX) :].decode("ascii", "replace").strip()


def _held_by_chatforge(port: int) -> bool:
    """Whether the process listening on ``port`` is a ChatForge of this user: one from before
    copies answered each other. ``False`` when Windows does not say."""
    import psutil

    try:
        for conn in psutil.net_connections(kind="tcp4"):
            if conn.status == psutil.CONN_LISTEN and conn.laddr.port == port and conn.pid:
                line = " ".join(psutil.Process(conn.pid).cmdline()).casefold()
                return "chatforge" in line
    except (psutil.Error, OSError):
        pass
    return False


LOCK_FILE = "running.lock"
#: The open lock files, by data folder: each holds its lock for as long as the process lives.
_locks: dict[str, Any] = {}


def _lock_home(home: Path | str) -> bool | None:
    """Take the data folder for this process: two copies must never write in one folder, and
    a port alone does not see to that (the first one can come free while a copy sits on the
    second). ``False``: another copy has it. ``None``: the lock file cannot be used here."""
    key = home_key(home)
    try:
        fh = open(Path(home) / LOCK_FILE, "a+b")  # noqa: SIM115 - held until the process ends
    except OSError as exc:
        _log.warning("no lock file: %s", type(exc).__name__)
        return None
    try:
        fh.seek(0)
        if os.name == "nt":
            import msvcrt

            msvcrt.locking(fh.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        fh.close()
        return False
    _locks[key] = fh
    return True


def release(home: Path | str) -> None:
    """Give the data folder back (a start that did not go through; tests)."""
    fh = _locks.pop(home_key(home), None)
    if fh is not None:
        fh.close()


def _wake(key: str, ports: Sequence[int]) -> None:
    """Ask the copy that runs somewhere on ``ports`` to show itself. One that is still
    starting does not answer yet; it finds the message when it gets there."""
    for port in ports:
        if _ask(port, key) == key:
            return


def claim(home: Path | str, ports: Sequence[int] = PORTS) -> tuple[socket.socket | None, bool]:
    """Become the running copy for ``home``: ``(mutex socket, False)``, or ``(None, True)``
    when one already runs (it was asked to show itself), or ``(None, False)`` when every port
    is taken by something else."""
    key = home_key(home)
    if _lock_home(home) is False:
        _wake(key, ports)
        return None, True
    sock, running = _claim_port(key, ports)
    if sock is None:
        release(home)
    return sock, running


def _claim_port(key: str, ports: Sequence[int]) -> tuple[socket.socket | None, bool]:
    for port in ports:
        sock = acquire_single_instance(port)
        if sock is not None:
            if port != ports[0]:
                _log.info("single-instance port in use elsewhere; using %s", port)
            return sock, False
        answer = _ask(port, key)
        if answer == key:
            return None, True
        if answer == "" and _held_by_chatforge(port):
            signal_existing(port)  # the older message, without a key
            return None, True
        _log.warning("port %s is taken by another program or another user's copy", port)
    return None, False


class SingleInstanceServer:
    """Accept thread on the mutex socket; calls ``on_show`` for every ``SHOW`` message meant
    for ``key`` (or for anyone, from an older copy)."""

    def __init__(self, sock: socket.socket, on_show: Callable[[], None], *, key: str = "") -> None:
        self._key = key
        self._sock = sock
        self._on_show = on_show
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    @property
    def port(self) -> int:
        return int(self._sock.getsockname()[1])

    def start(self) -> None:
        if self._thread is not None:
            return
        self._thread = threading.Thread(
            target=self._serve, name="chatforge-single-instance", daemon=True
        )
        self._thread.start()

    def stop(self) -> None:
        """Stop the accept thread and release the port."""
        self._stop.set()
        # Closing a listening socket does not always wake a blocked accept() on Windows;
        # a throwaway connection does.
        with contextlib.suppress(OSError):
            host, port = self._sock.getsockname()[:2]
            socket.create_connection((host, port), timeout=0.5).close()
        with contextlib.suppress(OSError):
            self._sock.close()
        if self._thread is not None and self._thread is not threading.current_thread():
            self._thread.join(timeout=2)
        self._thread = None

    def _serve(self) -> None:
        while not self._stop.is_set():
            try:
                conn, _addr = self._sock.accept()
            except OSError:
                return
            if self._stop.is_set():
                with contextlib.suppress(OSError):
                    conn.close()
                return
            try:
                self._handle(conn)
            except Exception:  # noqa: BLE001 - a bad client must never kill the accept loop
                _log.exception("single-instance client handling failed")

    def _handle(self, conn: socket.socket) -> None:
        with conn:
            conn.settimeout(2.0)
            data = b""
            while b"\n" not in data and len(data) < 64:
                try:
                    chunk = conn.recv(64)
                except OSError:
                    break
                if not chunk:
                    break
                data += chunk
            words = data.decode("ascii", "replace").split()
            known = bool(words) and words[0].upper() == "SHOW"
            if known and len(words) == 2:
                with contextlib.suppress(OSError):
                    conn.sendall(REPLY_PREFIX + self._key.encode("ascii") + b"\n")
        if known and words[1:] in ([], [self._key]):
            try:
                self._on_show()
            except Exception:  # noqa: BLE001
                _log.exception("on_show callback failed")


def start_server(
    sock: socket.socket, on_show: Callable[[], None], *, key: str = ""
) -> SingleInstanceServer:
    """Start the accept thread on an already-acquired mutex socket."""
    server = SingleInstanceServer(sock, on_show, key=key)
    server.start()
    return server
