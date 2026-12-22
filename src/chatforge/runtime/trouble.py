"""Plain words for what stops a download or an install, and the two workarounds they share.

The first-run card, Settings and the command line all show these sentences as they are, to
people who have never seen an errno. So each :class:`Trouble` has a main sentence that says
what happened and a hint that says what to do next; class names, error numbers and URLs go to
the log. The hints end in "try again" because every caller can: a download resumes and an
install starts clean.

* :func:`tls_context` trusts what Windows trusts *and* the bundled certifi list. Antivirus
  programs and work networks that inspect HTTPS add their own certificate to Windows; with
  certifi alone every download on such a PC failed.
* :func:`replace_patiently` renames a file or folder, waiting out the few seconds in which an
  antivirus scanner or the search indexer holds something that was just written.
"""

from __future__ import annotations

import asyncio
import errno
import functools
import os
import ssl
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

import httpx

#: Waits between attempts of :func:`replace_patiently` (about seven seconds in all).
LOCK_RETRY_S: tuple[float, ...] = (0.1, 0.25, 0.5, 1.0, 2.0, 3.0)

_DISK_FULL_ERRNOS = frozenset({errno.ENOSPC, getattr(errno, "EDQUOT", errno.ENOSPC)})
#: ERROR_HANDLE_DISK_FULL, ERROR_DISK_FULL.
_DISK_FULL_WINERRORS = frozenset({39, 112})
#: ERROR_VIRUS_INFECTED, ERROR_VIRUS_DELETED.
_VIRUS_WINERRORS = frozenset({225, 226})


@dataclass(frozen=True)
class Trouble:
    """What went wrong, for the user. ``retry`` is whether waiting a little can fix it."""

    message: str
    hint: str
    code: str
    retry: bool = False


@functools.lru_cache(maxsize=1)
def tls_context() -> ssl.SSLContext | bool:
    """The ``verify=`` value for downloads: the system certificate store plus certifi.

    Both are needed: Windows fetches some public roots only when a Microsoft component first
    meets them, so its store alone can miss one that certifi has.
    """
    try:
        import certifi

        context = ssl.create_default_context()
        context.load_verify_locations(cafile=certifi.where())
        return context
    except (ImportError, OSError, ValueError):  # ssl.SSLError is an OSError
        return True  # httpx's own default


def looks_like_web_page(response: httpx.Response) -> bool:
    """A 2xx answer that is an HTML page: a Wi-Fi sign-in or "blocked" page, not our file."""
    kind = response.headers.get("Content-Type", "").partition(";")[0].strip().lower()
    return kind in ("text/html", "application/xhtml+xml")


def _is_certificate_error(exc: BaseException) -> bool:
    seen: BaseException | None = exc
    while seen is not None:
        if isinstance(seen, ssl.SSLCertVerificationError):
            return True
        seen = seen.__cause__ or seen.__context__
    return "CERTIFICATE_VERIFY_FAILED" in str(exc)


def _addresses(exc: BaseException, host: str) -> str:
    """``host``, plus the address a redirect led to when that is the one that failed."""
    actual = ""
    if isinstance(exc, httpx.RequestError):
        try:
            actual = exc.request.url.host
        except RuntimeError:  # raised without a request
            actual = ""
    return f"{host} or {actual}" if actual and actual != host else host


def web_page_instead(host: str) -> Trouble:
    return Trouble(
        f"This network sent a web page instead of the file from {host}.",
        "It may want you to sign in first (hotel, café or guest Wi-Fi), or it may be blocking "
        "the download. Open any website in your browser to sign in, or use another network, "
        "then try again.",
        "web_page",
    )


def explain_transport(exc: BaseException, host: str) -> Trouble:
    """A request that never got an answer, or lost it half-way."""
    where = _addresses(exc, host)
    if _is_certificate_error(exc):
        return Trouble(
            f"ChatForge could not make a secure connection to {host}.",
            "Check that this PC's date and time are right. If they are, an antivirus program or "
            "a work or school network is probably inspecting secure connections: try another "
            "network, or ask whoever looks after this one, then try again.",
            "certificate",
        )
    if isinstance(exc, httpx.ProxyError):
        return Trouble(
            f"The proxy server on this network did not let ChatForge connect to {host}.",
            "Check Windows Settings > Network & internet > Proxy, or ask whoever looks after "
            "this network, then try again.",
            "proxy",
            retry="407" not in str(exc),
        )
    if isinstance(exc, httpx.TimeoutException):
        return Trouble(
            f"The connection to {host} was too slow or stopped answering.",
            "Check the internet connection, then try again. A download continues where it stopped.",
            "network",
            retry=True,
        )
    if isinstance(exc, httpx.ReadError | httpx.WriteError | httpx.RemoteProtocolError):
        return Trouble(
            f"The connection to {host} dropped before the download finished.",
            "Check the internet connection, then try again. The download continues where it "
            "stopped.",
            "network",
            retry=True,
        )
    return Trouble(
        f"ChatForge could not connect to {host}.",
        f"Check that this PC is online, and that no firewall or VPN is blocking {where}, then "
        "try again.",
        "network",
        retry=True,
    )


def explain_status(status: int, host: str) -> Trouble:
    """An HTTP error answer."""
    if status in (401, 403, 451):
        return Trouble(
            f"{host} refused the download (error {status}).",
            "A work or school network may be blocking it. Use another network, or try again later.",
            "refused",
        )
    if status in (404, 410):
        return Trouble(
            f"The file is no longer at its address on {host} (error {status}).",
            "It may have been moved. Install the newest version of ChatForge, then try again.",
            "gone",
        )
    if status == 407:
        return explain_transport(httpx.ProxyError("407"), host)
    if status == 429:
        return Trouble(
            f"{host} is limiting downloads from this network right now (error 429).",
            "Wait a few minutes, then try again.",
            "busy",
            retry=True,
        )
    if status >= 500:
        return Trouble(
            f"{host} is having problems right now (error {status}).",
            "Nothing is wrong with this PC. Wait a few minutes, then try again.",
            "busy",
            retry=True,
        )
    return Trouble(
        f"{host} answered in a way ChatForge did not expect (error {status}).",
        "Wait a few minutes, then try again.",
        "http",
    )


def is_disk_full(exc: BaseException) -> bool:
    return isinstance(exc, OSError) and (
        exc.errno in _DISK_FULL_ERRNOS or getattr(exc, "winerror", None) in _DISK_FULL_WINERRORS
    )


def explain_os_error(exc: OSError, folder: Path | str) -> Trouble:
    """A file that could not be created, written or moved in ``folder``."""
    drive = Path(folder).drive
    if is_disk_full(exc):
        return Trouble(
            f"The disk{f' {drive}' if drive else ''} is full.",
            "Free some space, then try again. What was already downloaded is kept.",
            "disk_full",
        )
    if getattr(exc, "winerror", None) in _VIRUS_WINERRORS:
        return Trouble(
            "An antivirus program blocked a file ChatForge needs.",
            "Open your antivirus program (or Windows Security > Virus & threat protection > "
            "Protection history), allow the file, then try again.",
            "blocked",
        )
    if isinstance(exc, PermissionError):
        return Trouble(
            f"Windows did not let ChatForge change a file in {folder}.",
            "Another program, usually an antivirus, is holding it. Wait a minute, then try "
            "again. If it keeps happening, restart the PC or allow ChatForge in the antivirus "
            "program.",
            "locked",
        )
    return Trouble(
        f"ChatForge could not save a file in {folder}.",
        "Check that the drive is connected and working, then try again.",
        "disk",
    )


async def replace_patiently(
    src: Path | str, dst: Path | str, *, delays: Sequence[float] | None = None
) -> None:
    """``os.replace`` that waits out a short lock. Raises the last ``PermissionError``."""
    for delay in LOCK_RETRY_S if delays is None else delays:
        try:
            os.replace(src, dst)
            return
        except PermissionError:
            await asyncio.sleep(delay)
    os.replace(src, dst)
