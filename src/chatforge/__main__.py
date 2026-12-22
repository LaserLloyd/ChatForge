"""``python -m chatforge`` / ``chatforge`` command line.

chatforge [--hidden | --show | --settings]      run the tray app (default: show the popup)
       [--after-pid PID]                    ... once process PID has exited (Restart)
chatforge runtime install|status               OVMS runtime
chatforge autostart enable|disable|status      login autostart
chatforge keys list|set|test|remove [PROVIDER]  API keys (Credential Manager)
chatforge doctor                               environment check
chatforge --version                            print the version
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from collections.abc import Sequence

#: How long ``--after-pid`` waits for the old process before starting anyway.
AFTER_PID_TIMEOUT_S = 90.0  # a slow quit (model unload + services) can take ~25 s


def _parser() -> argparse.ArgumentParser:
    from chatforge import __version__

    parser = argparse.ArgumentParser(prog="chatforge", description="ChatForge desktop assistant")
    parser.add_argument("--version", action="version", version=f"chatforge {__version__}")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--hidden", action="store_true", help="start in the tray only")
    mode.add_argument("--show", action="store_true", help="start and show the popup (default)")
    mode.add_argument("--settings", action="store_true", help="start and open Settings")
    parser.add_argument(
        "--after-pid",
        type=int,
        metavar="PID",
        help=f"wait up to {AFTER_PID_TIMEOUT_S:.0f} s for process PID to exit first "
        "(the tray's Restart uses this)",
    )

    sub = parser.add_subparsers(dest="command")
    runtime = sub.add_parser("runtime", help="manage the local OVMS runtime")
    runtime.add_argument("action", choices=["install", "status"])
    auto = sub.add_parser("autostart", help="start ChatForge at login")
    auto.add_argument(
        "action",
        choices=["enable", "disable", "status", "plan"],
        help="plan: one word for the installer (on, other, disabled, declined, ask or unknown)",
    )
    auto.add_argument(
        "--no-record",
        action="store_true",
        help="do not write the answer to config.toml (the uninstaller uses this: it must not "
        "create a data folder), and leave an entry that starts another install alone",
    )
    auto.add_argument(
        "--record-only",
        action="store_true",
        help="only write the answer to config.toml; change nothing in Windows (the installer "
        "uses this for 'no', so it never removes an entry it did not make)",
    )
    keys = sub.add_parser("keys", help="list, set, test or remove the providers' API keys")
    keys.add_argument("action", choices=["list", "set", "test", "remove"])
    keys.add_argument("provider", nargs="?", help="the provider's id, as `keys list` shows it")
    sub.add_parser("doctor", help="check the environment")
    return parser


def _cmd_runtime(action: str) -> int:
    from chatforge.config import load_config
    from chatforge.paths import Paths
    from chatforge.runtime import ovms_install

    paths = Paths.default()
    paths.ensure_dirs()
    cfg = load_config(paths, recover=True)
    if action == "status":
        status = ovms_install.runtime_status(paths, cfg.local)
        for key, value in status.items():
            print(f"{key}: {value}")
        return 0 if status.get("installed") else 1

    last = {"line": ""}

    def progress(p: dict) -> None:
        status = p.get("status", "downloading")
        done = int(p.get("downloaded_bytes") or 0) / 1e6
        total = int(p.get("total_bytes") or 0) / 1e6
        line = f"{status}: {done:.1f} / {total:.1f} MB"
        if p.get("error"):
            line += f" ({p['error']})"
        if line != last["line"]:
            print(line, flush=True)
            last["line"] = line

    try:
        exe = asyncio.run(ovms_install.install(paths, cfg.local, progress, asyncio.Event()))
    except Exception as exc:  # noqa: BLE001
        print(f"install failed: {exc}", file=sys.stderr)
        return 1
    print(f"installed: {exe}")
    return 0


def _cmd_autostart(action: str, *, record: bool = True, record_only: bool = False) -> int:
    from chatforge import autostart

    if record_only and action in ("enable", "disable"):
        _remember_autostart_answer(action == "enable")
        print("the answer was recorded")
        return 0
    if action == "plan":
        print(_autostart_plan())
        return 0
    try:
        if action == "enable":
            status = autostart.enable()
        elif action == "disable":
            status = autostart.disable(own_install_only=not record)
        else:
            status = autostart.status()
    except Exception as exc:  # noqa: BLE001
        hint = getattr(exc, "hint", None)
        print(f"autostart {action} failed: {exc}{f' {hint}' if hint else ''}", file=sys.stderr)
        return 1
    print(status.describe())
    if record and action in ("enable", "disable"):
        _remember_autostart_answer(action == "enable")
    return 0


def _autostart_plan() -> str:
    """:func:`chatforge.autostart.installer_plan` with the recorded answer. Changes nothing, and
    does not create a settings file."""
    from chatforge import autostart
    from chatforge.config import read_startup
    from chatforge.paths import Paths

    asked = wanted = False
    unknown = False
    try:
        paths = Paths.default()
        if paths.config_file.exists():
            asked, wanted = read_startup(paths)
    except Exception as exc:  # noqa: BLE001 - the answer may be a "no": do not guess
        print(f"note: could not read the recorded answer: {exc}", file=sys.stderr)
        unknown = True
    plan = autostart.installer_plan(asked=asked, wanted=wanted)
    return "unknown" if unknown and plan == "ask" else plan


def _remember_autostart_answer(want: bool) -> None:
    """Record the answer in ``config.toml`` (``startup.autostart`` + ``autostart_asked``), so
    the app neither asks again nor disagrees with what the installer did. Never fatal."""
    from chatforge.config import load_config, update_config
    from chatforge.paths import Paths

    try:
        paths = Paths.default()
        paths.ensure_dirs()
        cfg = load_config(paths, recover=True)
        update_config(cfg, {"startup": {"autostart": want, "autostart_asked": True}}, paths)
    except Exception as exc:  # noqa: BLE001 - the task itself is already (un)registered
        print(f"note: could not record the choice in config.toml: {exc}", file=sys.stderr)


def _cmd_keys(action: str, provider: str | None) -> int:
    from chatforge import keys_cli
    from chatforge.config import AppConfig, read_config
    from chatforge.key_log import KeyLog
    from chatforge.paths import Paths

    paths = Paths.default()
    try:  # read only: asking about keys must not create or repair a settings file
        cfg = read_config(paths) if paths.config_file.exists() else AppConfig()
    except Exception as exc:  # noqa: BLE001
        print(getattr(exc, "message", None) or "The settings could not be read.", file=sys.stderr)
        return 1
    return keys_cli.run(action, provider, cfg, KeyLog(paths.key_log_file))


def _cmd_doctor() -> int:
    from chatforge import doctor

    return int(doctor.main() or 0)


def wait_for_exit(pid: int, timeout_s: float = AFTER_PID_TIMEOUT_S) -> bool:
    """Wait (bounded) for process ``pid`` to exit. ``True`` once it is gone (or was never
    there, or is not the process that started us); ``False`` after ``timeout_s``.

    The tray's Restart starts the new copy just before the old one quits; the old one holds
    the single-instance port until it exits, so the new copy waits here first.
    """
    import psutil

    if pid <= 0 or pid == os.getpid():
        return True
    try:
        proc = psutil.Process(pid)
        # A pid the system already reused belongs to a process younger than this one.
        if proc.create_time() > psutil.Process().create_time():
            return True
        proc.wait(timeout=timeout_s)
    except psutil.TimeoutExpired:
        return False
    except (psutil.Error, ValueError, OSError):
        return True  # gone already, or not ours to watch
    return True


def main(argv: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(list(sys.argv[1:] if argv is None else argv))
    if args.command == "runtime":
        return _cmd_runtime(args.action)
    if args.command == "autostart":
        return _cmd_autostart(args.action, record=not args.no_record, record_only=args.record_only)
    if args.command == "keys":
        return _cmd_keys(args.action, args.provider)
    if args.command == "doctor":
        return _cmd_doctor()

    if args.after_pid is not None:
        wait_for_exit(args.after_pid)  # then start anyway: the port check decides

    from chatforge.app import main as run_app

    mode = "hidden" if args.hidden else "settings" if args.settings else "show"
    return run_app(mode)


if __name__ == "__main__":
    sys.exit(main())
