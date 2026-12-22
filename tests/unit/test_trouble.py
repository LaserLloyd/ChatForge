"""The words for a failed download or install: plain, with a next step, no error jargon."""

from __future__ import annotations

import errno
import os
import re
import ssl
import sys
from pathlib import Path

import certifi
import httpx
import pytest

from chatforge.runtime import trouble

HOST = "example.org"
JARGON = re.compile(
    r"errno|winerror|exception|traceback|[a-z]Error\b|HTTP|https?:|sha256|getaddrinfo|\.part\b"
    r"|_ssl|TLS|DNS|None",
)


def transport_errors() -> list[Exception]:
    return [
        httpx.ConnectError("[Errno 11001] getaddrinfo failed"),
        httpx.ConnectError("[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed (_ssl.c:1)"),
        httpx.ConnectTimeout(""),
        httpx.ReadTimeout(""),
        httpx.ReadError(""),
        httpx.RemoteProtocolError("peer closed connection without sending complete message body"),
        httpx.ProxyError("407 Proxy Authentication Required"),
        httpx.ProxyError("502 Bad Gateway"),
    ]


def everything() -> list[trouble.Trouble]:
    statuses = (401, 403, 404, 407, 410, 416, 418, 429, 451, 500, 502, 503)
    os_errors = (
        OSError(errno.ENOSPC, "No space left on device"),
        PermissionError(errno.EACCES, "Access is denied"),
        OSError(errno.EIO, "Input/output error"),
    )
    return [
        *(trouble.explain_transport(e, HOST) for e in transport_errors()),
        *(trouble.explain_status(s, HOST) for s in statuses),
        *(trouble.explain_os_error(e, Path("folder")) for e in os_errors),
        trouble.web_page_instead(HOST),
    ]


@pytest.mark.parametrize("told", everything(), ids=lambda t: t.code)
def test_every_failure_is_two_plain_sentences(told: trouble.Trouble) -> None:
    for text in (told.message, told.hint):
        assert text.endswith(".") and text[0].isupper() or text.startswith(HOST)
        assert not JARGON.search(text), text
    assert "again" in told.hint


def test_the_causes_are_told_apart() -> None:
    codes = [trouble.explain_transport(e, HOST).code for e in transport_errors()]
    assert codes == ["network", "certificate"] + ["network"] * 4 + ["proxy", "proxy"]
    # A certificate or a proxy password does not come right by waiting.
    retry = [trouble.explain_transport(e, HOST).retry for e in transport_errors()]
    assert retry == [True, False, True, True, True, True, False, True]


def test_the_address_behind_a_redirect_is_named_for_the_firewall() -> None:
    request = httpx.Request("GET", "https://cdn.example.net/x")
    told = trouble.explain_transport(httpx.ConnectError("refused", request=request), HOST)
    assert told.message == f"ChatForge could not connect to {HOST}."
    assert f"{HOST} or cdn.example.net" in told.hint


def test_windows_disk_and_antivirus_codes() -> None:
    def win(code: int) -> OSError:
        exc = OSError(errno.EINVAL, "x")
        exc.winerror = code  # what Windows sets; settable on every platform for the test
        return exc

    assert trouble.explain_os_error(win(112), "x").code == "disk_full"
    assert trouble.explain_os_error(win(225), "x").code == "blocked"


def test_downloads_trust_the_system_store_and_certifi() -> None:
    context = trouble.tls_context()
    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode is ssl.CERT_REQUIRED and context.check_hostname
    bundled = ssl.create_default_context(cafile=certifi.where())
    ours = {c["serialNumber"] for c in context.get_ca_certs()}
    assert {c["serialNumber"] for c in bundled.get_ca_certs()} <= ours
    if sys.platform == "win32":
        system = ssl.create_default_context()
        assert {c["serialNumber"] for c in system.get_ca_certs()} <= ours


async def test_a_short_lock_is_waited_out(tmp_path: Path, monkeypatch) -> None:
    src, dst = tmp_path / "José 田中.part", tmp_path / "José 田中"
    src.write_bytes(b"x")
    real, calls = os.replace, []

    def locked_twice(a, b):
        calls.append(a)
        if len(calls) < 3:
            raise PermissionError(13, "Access is denied")
        real(a, b)

    monkeypatch.setattr(trouble.os, "replace", locked_twice)
    await trouble.replace_patiently(src, dst, delays=(0, 0, 0))
    assert dst.read_bytes() == b"x" and len(calls) == 3
    calls.clear()
    src.write_bytes(b"y")
    with pytest.raises(PermissionError):
        await trouble.replace_patiently(src, dst, delays=(0,))
