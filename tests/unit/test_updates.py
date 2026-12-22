"""updates.py: is there a newer version, asked only on request."""

from __future__ import annotations

import httpx
import pytest

from chatforge import updates
from chatforge.errors import AppError


def _github(status: int = 200, **body) -> httpx.MockTransport:
    seen: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(status, json=body)

    transport = httpx.MockTransport(answer)
    transport.seen = seen
    return transport


@pytest.mark.parametrize(
    ("tag", "current", "newer"),
    [
        ("v0.3.0", "0.2.1", True),
        ("v0.10.0", "0.9.9", True),  # numbers, not text
        ("v0.2.1", "0.2.1", False),
        ("v0.2", "0.2.0", False),
        ("v0.2.0", "0.2.1", False),  # a development copy is ahead
        ("nightly", "0.2.1", False),
    ],
)
async def test_newer(tag: str, current: str, newer: bool) -> None:
    page = f"{updates.PROJECT_URL}/releases/tag/{tag}"
    got = await updates.check(current, transport=_github(tag_name=tag, html_url=page))
    assert got["newer"] is newer and got["url"] == page


async def test_only_the_projects_own_page_is_ever_opened() -> None:
    transport = _github(tag_name="v9.0.0", html_url="https://example.com/setup.exe")
    assert (await updates.check("0.2.1", transport=transport))["url"] == updates.PROJECT_URL


async def test_the_request_says_nothing_about_this_pc() -> None:
    transport = _github(tag_name="v0.2.1")
    await updates.check("0.2.1", transport=transport)
    request = transport.seen[0]
    assert str(request.url) == updates.LATEST_URL
    assert request.headers["user-agent"].startswith("ChatForge/")


async def test_no_release_yet_is_not_an_error() -> None:
    assert (await updates.check("0.2.1", transport=_github(404)))["latest"] is None


@pytest.mark.parametrize(("status", "words"), [(403, "busy"), (500, "could not reach")])
async def test_failures_are_plain(status: int, words: str) -> None:
    with pytest.raises(AppError, match=words) as err:
        await updates.check("0.2.1", transport=_github(status))
    assert err.value.hint
