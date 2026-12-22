"""Is there a newer ChatForge? Asked only when the user presses "Check for updates".

One request to GitHub's public release list, carrying nothing about the user or the PC. Nothing
is downloaded or installed here: updating is running the installer of the newer version.
"""

from __future__ import annotations

import re
from typing import Any

import httpx

from chatforge.errors import AppError
from chatforge.tools.webapi import ApiError, get_json

PROJECT_URL = "https://github.com/LaserLloyd/ChatForge"
LATEST_URL = "https://api.github.com/repos/LaserLloyd/ChatForge/releases/latest"


def _numbers(version: str) -> tuple[int, ...]:
    """``v0.10.2`` as ``(0, 10, 2)``; anything after the numbers does not count."""
    found = re.match(r"v?(\d+(?:\.\d+)*)", version.strip())
    parts = [int(p) for p in found.group(1).split(".")] if found else []
    while parts and parts[-1] == 0:
        parts.pop()
    return tuple(parts)


async def check(
    current: str, *, transport: httpx.AsyncBaseTransport | None = None
) -> dict[str, Any]:
    """``{current, latest, newer, url}``; ``latest`` is ``None`` when nothing was published.
    Raises :class:`AppError` in plain words when GitHub cannot be asked."""
    try:
        reply = await get_json(LATEST_URL, transport=transport)
    except ApiError as exc:
        if exc.status == 404:
            return {"current": current, "latest": None, "newer": False, "url": PROJECT_URL}
        busy = exc.status in (403, 429)
        raise AppError(
            "GitHub is busy right now." if busy else "ChatForge could not reach github.com.",
            code="update_check_failed",
            hint="Try again in an hour."
            if busy
            else "Check the internet connection, then try again.",
        ) from None
    tag = str(reply.get("tag_name") or "") if isinstance(reply, dict) else ""
    page = str(reply.get("html_url") or "") if isinstance(reply, dict) else ""
    latest = tag.removeprefix("v") if _numbers(tag) else None
    return {
        "current": current,
        "latest": latest,
        "newer": bool(latest) and _numbers(tag) > _numbers(current),
        "url": page if page.startswith(PROJECT_URL + "/") else PROJECT_URL,
    }
