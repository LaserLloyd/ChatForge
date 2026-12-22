"""Start ChatForge when the user logs in: a per-user Task Scheduler logon task (no admin).

# Adapted from StudioForge src/studioforge/core/autostart.py (MIT, LaserLloyd)

The task, named :data:`TASK_NAME`, runs ``wscript.exe "<home>\\ChatForge.vbs"`` ten seconds
after sign-in. The ``.vbs`` launches ``pythonw -P -m chatforge --hidden`` with the window
hidden: a ``.lnk`` would need COM (pywin32), and a ``.bat`` would flash a console at every
login. The task is registered from XML because ``schtasks /Create`` has no switch for
"run on battery", and a laptop that signs in unplugged must still start the app.

On Linux (the XDG autostart specification, honoured by GNOME, KDE, Xfce, ...) the same
job is one file, ``$XDG_CONFIG_HOME/autostart/chatforge.desktop`` (``~/.config`` by
default), whose ``Exec`` is ``<python> -P -m chatforge --hidden``; see :func:`enable_xdg`.

Older versions used a shim in the per-user Startup folder. It is still the fallback when
Task Scheduler refuses the task, :func:`enable` removes it when the task is created (the
two together launch the app twice, and the second launch opens the popup at sign-in), and
:func:`disable` removes both. :func:`status` reports what Windows has, not what we believe
we wrote.

The task has one name for every copy of ChatForge on the PC (a second install, a git clone, a
test folder), so whose it is, is read from the script it runs: an entry that starts a copy
with another data folder is never replaced or deleted from here.
"""

from __future__ import annotations

import codecs
import contextlib
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from xml.sax.saxutils import escape

from chatforge.errors import AppError
from chatforge.logging_setup import get_logger
from chatforge.paths import app_home

log = get_logger(__name__)

ENTRY_NAME = "ChatForge"
WINDOWS_SHIM = f"{ENTRY_NAME}.vbs"
TASK_NAME = "ChatForge"
TASK_DESCRIPTION = "Starts ChatForge (tray assistant) at sign-in."
#: Logon-trigger delay (ISO 8601), so the shell and network are up before the app starts.
TASK_DELAY = "PT10S"
TASK_XML_NAME = f"{ENTRY_NAME}-task.xml"
TASK_MECHANISM = "Task Scheduler"
STARTUP_MECHANISM = "Windows Startup folder"
XDG_MECHANISM = "XDG autostart"
XDG_ENTRY_NAME = "chatforge.desktop"
#: The icon the entry points at (written next to the data folder; ``app.APP_ICON_PNG``).
XDG_ICON_FILE = "app-icon-v2.png"
SCHTASKS_TIMEOUT_S = 15.0

_TASK_NS = {"t": "http://schemas.microsoft.com/windows/2004/02/mit/task"}


class AutostartError(AppError):
    code = "autostart_failed"


@dataclass(frozen=True)
class AutostartStatus:
    enabled: bool
    mechanism: str
    path: Path | None
    detail: str = ""
    #: A Startup-folder shim found next to an enabled task (two launches at sign-in).
    duplicate: Path | None = None
    #: The entry starts another copy of ChatForge (one with its own data folder).
    foreign: bool = False

    @property
    def mode(self) -> str:
        """``"task-scheduler"``, ``"startup-folder"`` or ``"xdg-autostart"`` (the bridge's
        ``get_autostart.mode``)."""
        if self.mechanism == XDG_MECHANISM:
            return "xdg-autostart"
        return "task-scheduler" if self.mechanism == TASK_MECHANISM else "startup-folder"

    def describe(self) -> str:
        state = "enabled" if self.enabled else "not enabled"
        where = f" ({self.path})" if self.path else ""
        suffix = f" - {self.detail}" if self.detail else ""
        return f"autostart {state} via {self.mechanism}{where}{suffix}"


@dataclass(frozen=True)
class TaskInfo:
    """The parts of the registered task that :func:`status` looks at."""

    enabled: bool
    command: str
    arguments: str

    @property
    def command_line(self) -> str:
        return f"{self.command} {self.arguments}".strip()

    @property
    def script(self) -> Path | None:
        """The ``.vbs`` the task runs, when its arguments are one ``.vbs`` path."""
        text = self.arguments.strip().strip('"').strip()
        return Path(text) if text.casefold().endswith(".vbs") else None


def _is_windows() -> bool:
    return os.name == "nt"


def _is_linux() -> bool:
    return sys.platform.startswith("linux")


def startup_dir() -> Path:
    """Per-user Startup folder."""
    appdata = os.environ.get("APPDATA")
    base = Path(appdata) if appdata else Path.home() / "AppData" / "Roaming"
    return base / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup"


def startup_shim() -> Path:
    """The legacy (and fallback) Startup-folder shim."""
    return startup_dir() / WINDOWS_SHIM


def task_script(home: Path | None = None) -> Path:
    """``<home>\\ChatForge.vbs``: the script the logon task runs."""
    return (home if home is not None else app_home()) / WINDOWS_SHIM


def _system32(name: str) -> str:
    """A full System32 path, so a same-named program earlier on PATH is never run."""
    root = os.environ.get("SYSTEMROOT") or os.environ.get("WINDIR") or r"C:\Windows"
    candidate = Path(root) / "System32" / name
    return str(candidate) if candidate.is_file() else name


def _tray_interpreter() -> str:
    """``pythonw.exe`` next to the running interpreter, so the app owns no console window.

    Never the ``chatforge`` console script: that is a console-subsystem launcher, and a shim
    baked with it would run the app attached to a console.
    """
    candidate = Path(sys.executable).with_name("pythonw.exe")
    return str(candidate) if candidate.is_file() else sys.executable


def launch_argv() -> list[str]:
    """The command the shim runs: ``[pythonw, "-P", "-m", "chatforge", "--hidden"]``.

    ``-P`` (Python 3.11+) keeps the working directory, the data folder the shim runs in,
    off ``sys.path``: a stray ``.py`` there cannot shadow a module at login.
    """
    return [_tray_interpreter(), "-P", "-m", "chatforge", "--hidden"]


def _quote_for_vbs(argv: Sequence[str]) -> str:
    # Quoting is doubled because the whole command is a VBScript string literal.
    parts = [f'""{part}""' if " " in part else part for part in argv]
    return " ".join(parts)


def _vbs_literal(text: str) -> str:
    return text.replace('"', '""')


def build_shim(argv: Sequence[str], home: Path, *, for_task: bool = False) -> str:
    """The VBScript source (LF newlines) that runs ``argv`` hidden, in ``home``."""
    if for_task:
        header = (
            f"' Run at sign-in by the '{TASK_NAME}' task in Task Scheduler. Turn off\n"
            "' 'Start at login' (or run 'chatforge autostart disable') to stop it; deleting\n"
            "' only this file makes the task fail at every sign-in.\n"
        )
    else:
        header = (
            "' Created by 'chatforge autostart enable'. Delete this file (or run\n"
            "' 'chatforge autostart disable') to stop ChatForge starting at login.\n"
        )
    return (
        header + 'Set shell = CreateObject("WScript.Shell")\n'
        f'shell.CurrentDirectory = "{_vbs_literal(str(home))}"\n'
        f'shell.Run "{_quote_for_vbs(argv)}", 0, False\n'
    )


def _read_shim(path: Path) -> str:
    try:
        raw = path.read_bytes()
    except OSError:
        return ""
    if raw.startswith(codecs.BOM_UTF16_LE):
        return raw[len(codecs.BOM_UTF16_LE) :].decode("utf-16-le", errors="replace")
    return raw.decode("utf-8-sig", errors="replace")


def _write_utf16(path: Path, text: str) -> None:
    """UTF-16 LE with BOM and CRLF newlines.

    The ONLY Unicode encoding the VBScript engine accepts: wscript.exe parses a .vbs as
    ANSI or as BOM-marked UTF-16 and nothing else; a UTF-8 BOM arrives as garbage
    characters ("Invalid character / 800A0408"). Task XML is UTF-16 too.
    ``write_bytes`` does no newline translation, hence the explicit CRLF.
    """
    path.write_bytes(codecs.BOM_UTF16_LE + text.replace("\n", "\r\n").encode("utf-16-le"))


def _write_script(path: Path, text: str) -> None:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        _write_utf16(path, text)
    except (OSError, ValueError) as exc:
        # ValueError covers UnicodeEncodeError (a lone surrogate in an NTFS path).
        raise AutostartError(f"Could not write {path}: {exc}") from exc


def _remove(path: Path) -> bool:
    """Delete ``path`` if it is there. Returns whether it existed."""
    if not path.is_file():
        return False
    try:
        path.unlink()
    except OSError as exc:
        raise AutostartError(f"Could not remove {path}: {exc}") from exc
    return True


# --------------------------------------------------------------------------- #
# Task Scheduler
# --------------------------------------------------------------------------- #


def _schtasks(*args: str) -> tuple[int, str]:
    """Run ``schtasks.exe`` without a console window: ``(exit code, stdout + stderr)``.

    Raises ``OSError`` or ``subprocess.SubprocessError`` when it cannot run at all.
    schtasks writes in the console (OEM) code page even when its XML says UTF-16.
    """
    proc = subprocess.run(
        [_system32("schtasks.exe"), *args],
        capture_output=True,
        timeout=SCHTASKS_TIMEOUT_S,
        check=False,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    encoding = "oem" if _is_windows() else "utf-8"
    try:
        text = (proc.stdout + proc.stderr).decode(encoding, errors="replace")
    except LookupError:  # pragma: no cover - the "oem" codec exists on every Windows
        text = (proc.stdout + proc.stderr).decode("utf-8", errors="replace")
    return proc.returncode, text


def _schtasks_message(output: str) -> str:
    """The first meaningful line of schtasks output (``ERROR: Access is denied.``)."""
    for line in output.splitlines():
        if line.strip():
            return line.strip()
    return "no output"


def parse_task_xml(text: str) -> TaskInfo | None:
    """The task's enabled flag and action from ``schtasks /Query /XML`` output."""
    # The declaration says UTF-16 but the text arrives already decoded; drop it.
    body = re.sub(r"^\s*<\?xml[^>]*\?>", "", text.strip(), count=1)
    try:
        root = ET.fromstring(body)
    except ET.ParseError:
        return None
    enabled = (root.findtext("t:Settings/t:Enabled", "true", _TASK_NS) or "").strip()
    return TaskInfo(
        enabled=enabled.casefold() != "false",
        command=(root.findtext("t:Actions/t:Exec/t:Command", "", _TASK_NS) or "").strip(),
        arguments=(root.findtext("t:Actions/t:Exec/t:Arguments", "", _TASK_NS) or "").strip(),
    )


def query_task() -> TaskInfo | None:
    """The registered ``ChatForge`` task, or ``None`` when there is none.

    ``/XML`` rather than ``/FO LIST /V``: the list labels are translated on non-English
    Windows, the XML element names are not. Raises :class:`AutostartError` when schtasks
    cannot run or answers with something that is not task XML.
    """
    try:
        code, out = _schtasks("/Query", "/TN", TASK_NAME, "/XML")
    except (OSError, subprocess.SubprocessError) as exc:
        raise AutostartError(f"Could not query Task Scheduler: {exc}") from exc
    if code != 0:
        return None  # "ERROR: The system cannot find the file specified."
    info = parse_task_xml(out)
    if info is None:
        raise AutostartError(f"Task Scheduler returned unreadable XML for '{TASK_NAME}'.")
    return info


def _current_user() -> str | None:
    """``DOMAIN\\user`` for the signed-in user: the logon trigger fires only for them.

    A logon trigger without a user means "any user", which needs administrator rights.
    """
    user = (os.environ.get("USERNAME") or "").strip()
    if not user:
        return None
    domain = (os.environ.get("USERDOMAIN") or "").strip()
    return f"{domain}\\{user}" if domain else user


def build_task_xml(script: Path, *, user: str | None, wscript: str) -> str:
    """Task XML (LF newlines) for the logon task that runs ``wscript.exe "<script>"``.

    Mirrors what Windows exports for the task: battery-agnostic, no run-time limit, a
    second trigger while the app is already running is ignored.
    """
    user_xml = f"      <UserId>{escape(user)}</UserId>\n" if user else ""
    return (
        '<?xml version="1.0" encoding="UTF-16"?>\n'
        '<Task version="1.3" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">\n'
        "  <RegistrationInfo>\n"
        f"    <Description>{escape(TASK_DESCRIPTION)}</Description>\n"
        "  </RegistrationInfo>\n"
        "  <Principals>\n"
        '    <Principal id="Author">\n'
        f"{user_xml}"
        "      <LogonType>InteractiveToken</LogonType>\n"
        "    </Principal>\n"
        "  </Principals>\n"
        "  <Settings>\n"
        "    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>\n"
        "    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>\n"
        "    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>\n"
        "    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>\n"
        "    <StartWhenAvailable>true</StartWhenAvailable>\n"
        "  </Settings>\n"
        "  <Triggers>\n"
        "    <LogonTrigger>\n"
        f"      <Delay>{TASK_DELAY}</Delay>\n"
        f"{user_xml}"
        "    </LogonTrigger>\n"
        "  </Triggers>\n"
        '  <Actions Context="Author">\n'
        "    <Exec>\n"
        f"      <Command>{escape(wscript)}</Command>\n"
        f'      <Arguments>"{escape(str(script))}"</Arguments>\n'
        "    </Exec>\n"
        "  </Actions>\n"
        "</Task>\n"
    )


def _create_task(script: Path, home: Path) -> None:
    """Register (or replace) the logon task. Raises :class:`AutostartError`."""
    xml_path = home / TASK_XML_NAME
    text = build_task_xml(script, user=_current_user(), wscript=_system32("wscript.exe"))
    _write_script(xml_path, text)
    try:
        code, out = _schtasks("/Create", "/TN", TASK_NAME, "/XML", str(xml_path), "/F")
    except (OSError, subprocess.SubprocessError) as exc:
        raise AutostartError(f"Could not run schtasks: {exc}") from exc
    finally:
        with contextlib.suppress(OSError):
            xml_path.unlink()
    if code != 0:
        raise AutostartError(f"Task Scheduler refused the task: {_schtasks_message(out)}")


def _delete_task() -> bool:
    """Delete the logon task. Returns whether there was one. Raises :class:`AutostartError`."""
    if query_task() is None:
        return False
    try:
        code, out = _schtasks("/Delete", "/TN", TASK_NAME, "/F")
    except (OSError, subprocess.SubprocessError) as exc:
        raise AutostartError(f"Could not run schtasks: {exc}") from exc
    if code != 0:
        raise AutostartError(
            f"Could not remove the '{TASK_NAME}' task: {_schtasks_message(out)}. "
            "Delete it in Task Scheduler."
        )
    return True


def _same_path(a: Path, b: Path) -> bool:
    if os.path.normcase(os.path.abspath(a)) == os.path.normcase(os.path.abspath(b)):
        return True
    try:
        return os.path.samefile(a, b)  # a short name, a junction
    except (OSError, ValueError):
        return False


def _as_schtasks_prints(text: str) -> str:
    """``text`` the way schtasks writes it: in the console's old character set, where a
    character that is not in it becomes ``?`` or a look-alike."""
    if not _is_windows() or os.name != "nt" or text.isascii():
        return text
    import ctypes

    convert = ctypes.windll.kernel32.WideCharToMultiByte
    oem = 1  # CP_OEMCP
    size = convert(oem, 0, text, len(text), None, 0, None, None)
    buffer = ctypes.create_string_buffer(size)
    convert(oem, 0, text, len(text), buffer, size, None, None)
    return buffer.raw.decode("oem", errors="replace")


def _is_our_script(script: Path, home: Path | None) -> bool:
    """Whether a task's script is this data folder's, also when schtasks could not spell its
    path (a Japanese user name on an English Windows)."""
    ours = task_script(home)
    if _same_path(script, ours):
        return True
    spelled = _as_schtasks_prints(str(ours))
    return spelled != str(ours) and os.path.normcase(spelled) == os.path.normcase(str(script))


def _is_foreign_task(task: TaskInfo, home: Path | None) -> bool:
    """Whether ``task`` starts something other than the ChatForge with ``home``: another copy,
    or whatever a hand-made task with our name runs."""
    script = task.script
    return script is None or not _is_our_script(script, home)


def _starts_nothing(task: TaskInfo) -> bool:
    """A task whose script is gone, with the copy that made it: free to be replaced. (A path
    with a ``?`` was not spelled out by schtasks: it may well be there.)"""
    return task.script is not None and "?" not in str(task.script) and not task.script.is_file()


def _is_foreign_shim(shim: Path, home: Path | None) -> bool:
    """The same for the Startup-folder script, which names its data folder in its text."""
    found = re.search(r'CurrentDirectory = "((?:[^"]|"")*)"', _read_shim(shim))
    if found is None:
        return False
    owner = Path(found.group(1).replace('""', '"'))
    return not _same_path(owner, home if home is not None else app_home())


def _runs_another_interpreter(script: Path) -> bool:
    """Whether our data folder's script starts ChatForge from a different install that is still
    there (a git clone and an installed copy share one data folder)."""
    found = re.search(r'shell\.Run "(?:""([^"]+)""|(\S+)) ', _read_shim(script))
    if found is None:
        return False
    python = Path(found.group(1) or found.group(2))
    return python.is_file() and not _same_path(python, Path(launch_argv()[0]))


def _foreign_error(where: Path | None, *, enabling: bool) -> AutostartError:
    place = f" ({where.parent})" if where is not None else ""
    if enabling:
        message = f"Another copy of ChatForge{place} already has the start-at-login entry."
    else:
        message = f"The start-at-login entry belongs to another copy of ChatForge{place}."
    return AutostartError(
        message,
        hint="Turn off 'Start at login' in that copy, or delete the task named "
        f"'{TASK_NAME}' in Windows' Task Scheduler, then try again.",
    )


# --------------------------------------------------------------------------- #
# XDG autostart (Linux)
# --------------------------------------------------------------------------- #


def xdg_autostart_dir() -> Path:
    """``$XDG_CONFIG_HOME/autostart`` (``~/.config/autostart`` when unset or relative)."""
    base = os.environ.get("XDG_CONFIG_HOME", "")
    config_home = Path(base) if base and os.path.isabs(base) else Path.home() / ".config"
    return config_home / "autostart"


def xdg_entry() -> Path:
    return xdg_autostart_dir() / XDG_ENTRY_NAME


def _exec_quote(arg: str) -> str:
    """One argument of a desktop entry ``Exec`` line: double-quoted when it holds a space
    or a reserved character, with ``" ` $ \\`` backslash-escaped and ``%`` doubled (the
    Desktop Entry spec, "The Exec key")."""
    arg = arg.replace("%", "%%")
    if not arg or any(c in arg for c in " \t\n\"'\\><~|&;$*?#()`"):
        escaped = arg.replace("\\", "\\\\").replace('"', '\\"').replace("`", "\\`")
        return '"' + escaped.replace("$", "\\$") + '"'
    return arg


def build_desktop_entry(argv: Sequence[str], icon: str | None = None) -> str:
    """The text of ``chatforge.desktop`` for the autostart folder."""
    lines = [
        "[Desktop Entry]",
        "Type=Application",
        f"Name={ENTRY_NAME}",
        "Comment=Starts ChatForge (tray assistant) at sign-in.",
        "Exec=" + " ".join(_exec_quote(a) for a in argv),
    ]
    if icon:
        lines.append(f"Icon={icon}")
    lines += [
        "Terminal=false",
        "Hidden=false",
        "X-GNOME-Autostart-enabled=true",
        "X-GNOME-Autostart-Delay=10",
        "",
    ]
    return "\n".join(lines)


def _desktop_value(text: str, key: str) -> str | None:
    """``key``'s value in the ``[Desktop Entry]`` group (the first one wins)."""
    inside = False
    for raw in text.splitlines():
        line = raw.strip()
        if line.startswith("["):
            inside = line == "[Desktop Entry]"
        elif inside and line.startswith(key + "="):
            return line[len(key) + 1 :].strip()
    return None


def _write_xdg(path: Path, text: str) -> None:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(text, encoding="utf-8", newline="\n")
        tmp.replace(path)
    except (OSError, ValueError) as exc:
        raise AutostartError(f"Could not write {path}: {exc}") from exc


def _xdg_icon(home: Path) -> str | None:
    """The PNG the entry names, written once into ``home``; ``None`` if it cannot be."""
    try:
        from chatforge.desktop.icon import write_app_png

        return str(write_app_png(home / XDG_ICON_FILE))
    except Exception as exc:  # noqa: BLE001 - an entry without an icon still works
        log.warning("autostart icon unavailable", error=type(exc).__name__)
        return None


def enable_xdg(argv: Sequence[str] | None = None, *, home: Path | None = None) -> AutostartStatus:
    """Write ``chatforge.desktop`` into the XDG autostart folder. Idempotent."""
    home = home if home is not None else app_home()
    command = list(argv) if argv is not None else launch_argv()
    path = xdg_entry()
    _write_xdg(path, build_desktop_entry(command, _xdg_icon(home)))
    log.info("autostart enabled", path=str(path), mechanism=XDG_MECHANISM)
    return AutostartStatus(True, XDG_MECHANISM, path)


def disable_xdg() -> AutostartStatus:
    removed = _remove(xdg_entry())
    log.info("autostart disabled", removed=removed, mechanism=XDG_MECHANISM)
    return AutostartStatus(False, XDG_MECHANISM, None, "removed" if removed else "was not enabled")


def status_xdg() -> AutostartStatus:
    """What the autostart folder holds: enabled when the entry exists and neither
    ``Hidden=true`` nor GNOME's ``X-GNOME-Autostart-enabled=false`` switches it off."""
    path = xdg_entry()
    if not path.is_file():
        return AutostartStatus(False, XDG_MECHANISM, None)
    text = _read_shim(path)
    notes: list[str] = []
    off = False
    if (_desktop_value(text, "Hidden") or "").lower() == "true":
        off = True
        notes.append("the entry is marked Hidden=true")
    if (_desktop_value(text, "X-GNOME-Autostart-enabled") or "").lower() == "false":
        off = True
        notes.append("autostart is switched off in the desktop's startup applications")
    if not _desktop_value(text, "Exec"):
        notes.append("the entry has no Exec line")
    elif "--hidden" not in text:
        notes.append("entry does not pass --hidden")
    return AutostartStatus(not off, XDG_MECHANISM, path, "; ".join(notes))


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #


def enable(argv: Sequence[str] | None = None, *, home: Path | None = None) -> AutostartStatus:
    """Create the logon task (and its ``.vbs``), then remove any Startup-folder shim.

    Idempotent (the task and the script are overwritten). When Task Scheduler refuses,
    the Startup-folder shim is written instead and the reason is in ``detail``. Another
    copy's entry is left as it is: :class:`AutostartError` says whose it is.
    """
    if not _is_windows():
        if _is_linux():
            return enable_xdg(argv, home=home)
        raise AutostartError("Autostart is only supported on Windows and Linux.")
    home = home if home is not None else app_home()
    command = list(argv) if argv is not None else launch_argv()
    script = task_script(home)
    shim = startup_shim()
    try:
        task = query_task()
    except AutostartError:
        task = None  # creating it will say why
    if task is not None and _is_foreign_task(task, home) and not _starts_nothing(task):
        raise _foreign_error(task.script, enabling=True)
    _write_script(script, build_shim(command, home, for_task=True))
    try:
        _create_task(script, home)
    except AutostartError as exc:
        log.warning("autostart task failed; using the Startup folder", error=str(exc))
        try:
            startup_dir().mkdir(parents=True, exist_ok=True)
        except OSError as mkdir_exc:
            raise AutostartError(
                f"{exc} The Startup folder {startup_dir()} is not usable either: {mkdir_exc}"
            ) from mkdir_exc
        _write_script(shim, build_shim(command, home))
        log.info("autostart enabled", path=str(shim), mechanism=STARTUP_MECHANISM)
        return AutostartStatus(True, STARTUP_MECHANISM, shim, f"{exc} Used the Startup folder.")
    try:
        removed = _remove(shim)
    except AutostartError as exc:
        # The task is in place; a shim that will not go away only means a second launch.
        log.warning("could not remove the Startup-folder shim", error=str(exc))
        return AutostartStatus(True, TASK_MECHANISM, script, str(exc), duplicate=shim)
    log.info("autostart enabled", path=str(script), mechanism=TASK_MECHANISM, shim_removed=removed)
    return AutostartStatus(enabled=True, mechanism=TASK_MECHANISM, path=script)


def disable(*, home: Path | None = None, own_install_only: bool = False) -> AutostartStatus:
    """Delete the logon task and the Startup-folder shim (no error if they are absent).

    The task's ``.vbs`` is removed only once the task is gone, so a task that could not be
    deleted never fires against a missing script.

    An entry that starts another copy of ChatForge is left alone: :class:`AutostartError` when
    it is switched on (this copy cannot do what was asked), a note in ``detail`` when it is
    not. ``own_install_only`` is for the uninstaller: it also leaves an entry of this data
    folder that starts ChatForge from a different install, and only ever notes it.
    """
    if not _is_windows():
        if _is_linux():
            return disable_xdg()
        return AutostartStatus(False, TASK_MECHANISM, None, "not supported on this platform")
    if own_install_only and _runs_another_interpreter(task_script(home)):
        return AutostartStatus(False, TASK_MECHANISM, None, "left alone: it starts another install")
    task = query_task()
    if task is not None and _is_foreign_task(task, home):
        if task.enabled and not own_install_only:
            raise _foreign_error(task.script, enabling=False)
        return AutostartStatus(
            False, TASK_MECHANISM, None, "left alone: it starts another copy of ChatForge"
        )
    shim = startup_shim()
    shim_removed = not _is_foreign_shim(shim, home) and _remove(shim)
    task_removed = _delete_task()
    with contextlib.suppress(AutostartError):
        _remove(task_script(home))
    log.info("autostart disabled", task_removed=task_removed, shim_removed=shim_removed)
    return AutostartStatus(
        enabled=False,
        mechanism=TASK_MECHANISM,
        path=None,
        detail="removed" if task_removed or shim_removed else "was not enabled",
    )


def _hidden_problem(path: Path) -> str | None:
    return None if "--hidden" in _read_shim(path) else "shim does not pass --hidden"


def status() -> AutostartStatus:
    """What Task Scheduler and the Startup folder actually hold.

    An enabled task wins; a Startup-folder shim next to it is reported as a duplicate
    (``duplicate`` and ``detail``). A disabled task does not count as enabled.
    """
    if not _is_windows():
        if _is_linux():
            return status_xdg()
        return AutostartStatus(False, TASK_MECHANISM, None, "not supported on this platform")
    shim = startup_shim()
    shim_present = shim.is_file()
    notes: list[str] = []
    try:
        task = query_task()
    except AutostartError as exc:
        task = None
        notes.append(str(exc))

    if task is not None and task.enabled:
        script = task.script
        foreign = _is_foreign_task(task, None)
        if not foreign:
            script = task_script()  # the same one, spelled right
        if foreign and script is not None:
            notes.append(f"it starts another copy of ChatForge ({script.parent})")
        if script is None:
            notes.append(f"the task runs {task.command_line}")
        elif not script.is_file():
            notes.append(f"{script} is missing")
        elif problem := _hidden_problem(script):
            notes.append(problem)
        if shim_present:
            notes.append(f"{shim} also starts ChatForge, so it is launched twice at sign-in")
        return AutostartStatus(
            enabled=True,
            mechanism=TASK_MECHANISM,
            path=script,
            detail="; ".join(notes),
            duplicate=shim if shim_present else None,
            foreign=foreign,
        )
    if task is not None:
        notes.append(f"the '{TASK_NAME}' task is disabled in Task Scheduler")
    if shim_present:
        if problem := _hidden_problem(shim):
            notes.insert(0, problem)
        return AutostartStatus(
            True,
            STARTUP_MECHANISM,
            shim,
            "; ".join(notes),
            foreign=_is_foreign_shim(shim, None),
        )
    return AutostartStatus(False, TASK_MECHANISM, None, "; ".join(notes))


def installer_plan(*, asked: bool, wanted: bool, home: Path | None = None) -> str:
    """What the installer should do about start at login, from what Windows holds and what
    ``config.toml`` remembers (``asked``, ``wanted``). An answer once given is kept:

    * ``on``: this copy starts at login already;
    * ``other``: the entry belongs to another copy of ChatForge;
    * ``disabled``: this copy's task was switched off in Task Scheduler, which is an answer;
    * ``declined``: the user said no before;
    * ``ask``: nobody has answered yet, or the answer was yes and the entry is gone (an
      uninstall takes it away, so after installing again the question is a fair one).
    """
    current = status()
    if current.enabled:
        return "other" if current.foreign else "on"
    if _is_windows():
        with contextlib.suppress(AutostartError):
            task = query_task()
            if task is not None:
                gone = _is_foreign_task(task, home) and _starts_nothing(task)
                if not gone:
                    return "other" if _is_foreign_task(task, home) else "disabled"
    return "declined" if asked and not wanted else "ask"


def is_enabled() -> bool:
    return status().enabled
