"""single_instance.py: mutex socket and the SHOW signal."""

import socket
import threading

import pytest

from chatforge import single_instance
from chatforge.single_instance import (
    SINGLE_INSTANCE_PORT,
    acquire_single_instance,
    signal_existing,
    start_server,
)


def test_default_port():
    assert SINGLE_INSTANCE_PORT == 47831


@pytest.fixture
def instance():
    sock = acquire_single_instance(port=0)
    assert sock is not None
    port = sock.getsockname()[1]
    shown = threading.Event()
    server = start_server(sock, shown.set)
    yield port, shown, server
    server.stop()


def test_second_acquire_fails_while_first_holds_port(instance):
    port, _shown, _server = instance
    assert acquire_single_instance(port=port) is None


def test_show_signal_invokes_callback(instance):
    port, shown, _server = instance
    assert signal_existing(port=port) is True
    assert shown.wait(3)


def test_signal_can_repeat(instance):
    port, _shown, _server = instance
    calls = []
    lock = threading.Event()

    def on_show():
        calls.append(1)
        if len(calls) == 3:
            lock.set()

    _server._on_show = on_show
    for _ in range(3):
        assert signal_existing(port=port)
    assert lock.wait(3)


def test_garbage_does_not_call_back_and_server_survives(instance):
    port, shown, _server = instance
    with socket.create_connection(("127.0.0.1", port), timeout=2) as conn:
        conn.sendall(b"HELLO\n")
    with socket.create_connection(("127.0.0.1", port), timeout=2):
        pass  # connect and hang up without a word
    assert not shown.wait(0.3)
    assert signal_existing(port=port)
    assert shown.wait(3)


def test_callback_exception_does_not_kill_accept_loop(instance):
    port, _shown, server = instance
    seen = threading.Event()
    state = {"n": 0}

    def on_show():
        state["n"] += 1
        if state["n"] == 1:
            raise RuntimeError("boom")
        seen.set()

    server._on_show = on_show
    assert signal_existing(port=port)
    assert signal_existing(port=port)
    assert seen.wait(3)


def test_signal_without_instance_returns_false():
    probe = socket.socket()
    probe.bind(("127.0.0.1", 0))
    port = probe.getsockname()[1]
    probe.close()
    assert signal_existing(port=port, timeout_s=0.5) is False


def test_stop_ends_accept_thread(tmp_path):
    sock = acquire_single_instance(port=0)
    assert sock is not None
    port = sock.getsockname()[1]
    server = start_server(sock, lambda: None)
    thread = server._thread
    assert thread is not None and thread.is_alive()
    server.stop()
    assert not thread.is_alive()
    assert signal_existing(port=port, timeout_s=0.5) is False


# --------------------------------------------------------------------------- #
# claim(): a taken port is not proof of a running copy
# --------------------------------------------------------------------------- #


@pytest.fixture(autouse=True)
def _no_locks_left():
    yield
    for fh in single_instance._locks.values():
        fh.close()
    single_instance._locks.clear()


@pytest.fixture
def two_ports():
    """Two free ports in a row of our own choosing."""
    socks = [socket.socket() for _ in range(2)]
    for s in socks:
        s.bind(("127.0.0.1", 0))
    ports = [s.getsockname()[1] for s in socks]
    for s in socks:
        s.close()
    return ports


def test_a_second_start_wakes_the_running_copy(two_ports, tmp_path):
    sock, running = single_instance.claim(tmp_path, two_ports)
    assert sock is not None and running is False
    shown = threading.Event()
    server = start_server(sock, shown.set, key=single_instance.home_key(tmp_path))
    try:
        assert single_instance.claim(tmp_path, two_ports) == (None, True)
        assert shown.wait(3)
    finally:
        server.stop()


def test_a_port_another_program_holds_does_not_stop_the_start(two_ports, tmp_path, monkeypatch):
    """The app exited without a word: it took any listener on the port for itself."""
    with socket.socket() as other:
        other.bind(("127.0.0.1", two_ports[0]))
        other.listen(4)
        monkeypatch.setattr(single_instance, "_held_by_chatforge", lambda _port: False)
        sock, running = single_instance.claim(tmp_path, two_ports)
        assert sock is not None and running is False
        assert sock.getsockname()[1] == two_ports[1]
        sock.close()


def test_another_users_copy_is_neither_woken_nor_in_the_way(two_ports, tmp_path):
    """The port belongs to the PC, not to the user: with two people signed in, the second
    one's start opened the first one's window and showed them nothing."""
    first, _ = single_instance.claim(tmp_path / "ann", two_ports)
    shown = threading.Event()
    server = start_server(first, shown.set, key=single_instance.home_key(tmp_path / "ann"))
    try:
        sock, running = single_instance.claim(tmp_path / "bob", two_ports)
        assert sock is not None and running is False
        sock.close()
        assert not shown.wait(0.3)
    finally:
        server.stop()


def test_a_copy_too_old_to_answer_is_still_woken(two_ports, tmp_path, monkeypatch):
    got: list[bytes] = []
    listener = socket.socket()
    listener.bind(("127.0.0.1", two_ports[0]))
    listener.listen(4)

    def old_server() -> None:
        for _ in range(2):
            conn, _addr = listener.accept()
            with conn:
                got.append(conn.recv(64))

    thread = threading.Thread(target=old_server, daemon=True)
    thread.start()
    monkeypatch.setattr(single_instance, "_held_by_chatforge", lambda _port: True)
    try:
        assert single_instance.claim(tmp_path, two_ports) == (None, True)
        thread.join(3)
        assert got[1] == b"SHOW\n"
    finally:
        listener.close()


def test_every_port_taken_is_reported_as_such(two_ports, tmp_path, monkeypatch):
    monkeypatch.setattr(single_instance, "acquire_single_instance", lambda _port: None)
    monkeypatch.setattr(single_instance, "_ask", lambda *_a: None)
    assert single_instance.claim(tmp_path, two_ports) == (None, False)


# --------------------------------------------------------------------------- #
# One copy per data folder, whatever the ports do
# --------------------------------------------------------------------------- #


def test_two_copies_never_share_a_data_folder(two_ports, tmp_path, monkeypatch):
    """Another program had the first port, so the copy took the second. Then the first came
    free, and the next start took it: two copies wrote the same chats and settings."""
    monkeypatch.setattr(single_instance, "_held_by_chatforge", lambda _port: False)
    with socket.socket() as other:
        other.bind(("127.0.0.1", two_ports[0]))
        other.listen(4)
        first, _ = single_instance.claim(tmp_path, two_ports)
    assert first.getsockname()[1] == two_ports[1]
    shown = threading.Event()
    server = start_server(first, shown.set, key=single_instance.home_key(tmp_path))
    try:
        assert single_instance.claim(tmp_path, two_ports) == (None, True)
        assert shown.wait(5)
    finally:
        server.stop()
        single_instance.release(tmp_path)


def test_the_folder_is_free_again_after_a_start_that_failed(two_ports, tmp_path, monkeypatch):
    with monkeypatch.context() as m:
        m.setattr(single_instance, "_claim_port", lambda *_a: (None, False))
        assert single_instance.claim(tmp_path, two_ports) == (None, False)
    sock, running = single_instance.claim(tmp_path, two_ports)
    assert sock is not None and running is False
    sock.close()


def test_a_folder_without_a_lock_file_still_starts(two_ports, tmp_path):
    sock, running = single_instance.claim(tmp_path / "missing", two_ports)
    assert sock is not None and running is False
    sock.close()
