"""autostart.py: the Task Scheduler logon task, its .vbs, and the Startup-folder fallback.

schtasks is never run: every test swaps ``autostart._schtasks`` for :class:`FakeSchtasks`,
an in-memory task store that answers like the real tool.
"""

import codecs
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

from chatforge import autostart

NS = {"t": "http://schemas.microsoft.com/windows/2004/02/mit/task"}

#: What ``schtasks /Query /TN "ChatForge" /XML`` prints for a task Windows registered itself
#: (decoded console output: the declaration still says UTF-16, lines end in CR CR LF).
WINDOWS_EXPORT = (
    '<?xml version="1.0" encoding="UTF-16"?>\r\r\n'
    '<Task version="1.3" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">\r\r\n'
    "  <RegistrationInfo>\r\r\n"
    "    <Description>Starts ChatForge (tray assistant) at sign-in.</Description>\r\r\n"
    "    <URI>\\ChatForge</URI>\r\r\n"
    "  </RegistrationInfo>\r\r\n"
    '  <Principals><Principal id="Author"><UserId>S-1-5-21-1-2-3-1001</UserId>'
    "<LogonType>InteractiveToken</LogonType></Principal></Principals>\r\r\n"
    "  <Settings>\r\r\n"
    "    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>\r\r\n"
    "    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>\r\r\n"
    "    <IdleSettings><Duration>PT10M</Duration></IdleSettings>\r\r\n"
    "  </Settings>\r\r\n"
    "  <Triggers><LogonTrigger><Delay>PT10S</Delay><UserId>PC\\user</UserId>"
    "</LogonTrigger></Triggers>\r\r\n"
    '  <Actions Context="Author">\r\r\n'
    "    <Exec>\r\r\n"
    "      <Command>C:\\WINDOWS\\System32\\wscript.exe</Command>\r\r\n"
    '      <Arguments>"{script}"</Arguments>\r\r\n'
    "    </Exec>\r\r\n"
    "  </Actions>\r\r\n"
    "</Task>\r\r\n"
)


class FakeSchtasks:
    """``schtasks /Query|/Create|/Delete`` against one in-memory task."""

    def __init__(self) -> None:
        self.task_xml: str | None = None
        self.calls: list[tuple[str, ...]] = []
        self.create_error: str | None = None
        self.delete_error: str | None = None
        self.raise_exc: Exception | None = None

    def __call__(self, *args: str) -> tuple[int, str]:
        self.calls.append(args)
        if self.raise_exc is not None:
            raise self.raise_exc
        verb = args[0]
        assert args[1:3] == ("/TN", "ChatForge")
        if verb == "/Query":
            assert args[3:] == ("/XML",)
            if self.task_xml is None:
                return 1, "ERROR: The system cannot find the file specified.\r\r\n"
            return 0, self.task_xml
        if verb == "/Create":
            assert args[3] == "/XML" and args[5:] == ("/F",)
            if self.create_error:
                return 1, self.create_error
            raw = Path(args[4]).read_bytes()
            assert raw.startswith(codecs.BOM_UTF16_LE)
            self.task_xml = raw[2:].decode("utf-16-le")
            return 0, 'SUCCESS: The scheduled task "ChatForge" has successfully been created.'
        if verb == "/Delete":
            assert args[3:] == ("/F",)
            if self.delete_error:
                return 1, self.delete_error
            self.task_xml = None
            return 0, 'SUCCESS: The scheduled task "ChatForge" was successfully deleted.'
        raise AssertionError(f"unexpected schtasks call {args}")

    def verbs(self) -> list[str]:
        return [c[0] for c in self.calls]


@pytest.fixture
def schtasks(monkeypatch) -> FakeSchtasks:
    fake = FakeSchtasks()
    monkeypatch.setattr(autostart, "_schtasks", fake)
    return fake


@pytest.fixture
def appdata(tmp_path, monkeypatch, chatforge_home, schtasks):
    roaming = tmp_path / "Roaming"
    monkeypatch.setenv("APPDATA", str(roaming))
    monkeypatch.setenv("USERDOMAIN", "PC")
    monkeypatch.setenv("USERNAME", "jo")
    monkeypatch.setattr(autostart, "_is_windows", lambda: True)
    return roaming


def _shim_path(appdata: Path) -> Path:
    return (
        appdata / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup" / "ChatForge.vbs"
    )


def _script_path(chatforge_home: Path) -> Path:
    return chatforge_home.resolve() / "ChatForge.vbs"


def _decode(path: Path) -> str:
    raw = path.read_bytes()
    assert raw.startswith(codecs.BOM_UTF16_LE)
    return raw[2:].decode("utf-16-le")


def _task(xml: str) -> ET.Element:
    return ET.fromstring(re.sub(r"^\s*<\?xml[^>]*\?>", "", xml.strip()))


def _put_shim(appdata: Path, text: str = 'shell.Run "x -m chatforge --hidden", 0, False') -> Path:
    path = _shim_path(appdata)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(codecs.BOM_UTF16_LE + text.encode("utf-16-le"))
    return path


def test_startup_dir_uses_appdata(appdata):
    assert autostart.startup_dir() == _shim_path(appdata).parent


# --- enable -----------------------------------------------------------------------------


def test_enable_writes_utf16_le_bom_vbs_in_home(appdata, chatforge_home, schtasks):
    status = autostart.enable(["C:\\Py\\pythonw.exe", "-m", "chatforge", "--hidden"])
    path = _script_path(chatforge_home)
    assert status.enabled and status.path == path
    assert status.mechanism == "Task Scheduler" and status.mode == "task-scheduler"
    raw = path.read_bytes()
    assert raw[:2] == b"\xff\xfe"
    text = raw[2:].decode("utf-16-le")
    assert "--hidden" in text
    assert "-m chatforge" in text
    assert "\r\n" in text and "\n" not in text.replace("\r\n", "")
    assert 'CreateObject("WScript.Shell")' in text
    assert f'shell.CurrentDirectory = "{chatforge_home.resolve()}"' in text
    assert ", 0, False" in text  # hidden window, do not wait
    assert "\ufeff" not in text  # exactly one BOM
    assert "Task Scheduler" in text  # the header says what runs it
    assert not _shim_path(appdata).exists()


def test_enable_registers_a_battery_safe_logon_task(appdata, chatforge_home, schtasks):
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    assert schtasks.verbs() == ["/Query", "/Create"]  # whose is it, then ours
    xml_file = Path(schtasks.calls[1][4])
    assert xml_file.parent == chatforge_home.resolve()
    assert not xml_file.exists()  # the XML is only a vehicle for /Create
    root = _task(schtasks.task_xml)
    settings = root.find("t:Settings", NS)
    assert settings.findtext("t:DisallowStartIfOnBatteries", None, NS) == "false"
    assert settings.findtext("t:StopIfGoingOnBatteries", None, NS) == "false"
    assert settings.findtext("t:ExecutionTimeLimit", None, NS) == "PT0S"
    assert settings.findtext("t:MultipleInstancesPolicy", None, NS) == "IgnoreNew"
    trigger = root.find("t:Triggers/t:LogonTrigger", NS)
    assert trigger.findtext("t:Delay", None, NS) == "PT10S"
    assert trigger.findtext("t:UserId", None, NS) == "PC\\jo"  # only this user, no admin
    principal = root.find("t:Principals/t:Principal", NS)
    assert principal.findtext("t:LogonType", None, NS) == "InteractiveToken"
    assert principal.findtext("t:UserId", None, NS) == "PC\\jo"
    command = root.findtext("t:Actions/t:Exec/t:Command", None, NS)
    assert command.lower().endswith("wscript.exe")
    arguments = root.findtext("t:Actions/t:Exec/t:Arguments", None, NS)
    assert arguments == f'"{_script_path(chatforge_home)}"'


def test_enable_removes_a_startup_folder_shim(appdata, chatforge_home):
    shim = _put_shim(appdata)
    status = autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    assert status.mechanism == "Task Scheduler" and status.duplicate is None
    assert not shim.exists()
    assert autostart.status().duplicate is None


def test_enable_falls_back_to_startup_folder_when_task_is_refused(
    appdata, chatforge_home, schtasks
):
    schtasks.create_error = "ERROR: Access is denied.\r\r\n"
    status = autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    shim = _shim_path(appdata)
    assert status.enabled and status.path == shim
    assert status.mechanism == "Windows Startup folder" and status.mode == "startup-folder"
    assert "Access is denied" in status.detail and "Startup folder" in status.detail
    text = _decode(shim)
    assert "-m chatforge --hidden" in text and "Created by" in text
    assert not list(chatforge_home.glob("*.xml"))
    reported = autostart.status()
    assert reported.enabled and reported.mechanism == "Windows Startup folder"


def test_enable_falls_back_when_schtasks_cannot_run(appdata, schtasks):
    schtasks.raise_exc = FileNotFoundError("schtasks.exe")
    status = autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    assert status.mode == "startup-folder" and _shim_path(appdata).is_file()
    assert "Could not run schtasks" in status.detail


def test_default_argv_is_pythonw_module_hidden(appdata, chatforge_home):
    argv = autostart.launch_argv()
    assert argv[1:] == ["-P", "-m", "chatforge", "--hidden"]
    autostart.enable()
    text = _decode(_script_path(chatforge_home))
    assert "-m chatforge --hidden" in text


def test_default_argv_keeps_the_working_directory_off_sys_path(appdata, chatforge_home):
    # The shim runs in the data folder; -P stops Python putting that folder first on
    # sys.path, where a stray json.py would shadow the real module at login.
    argv = autostart.launch_argv()
    assert argv.index("-P") < argv.index("-m")
    autostart.enable()
    assert " -P -m chatforge --hidden" in _decode(_script_path(chatforge_home))


def test_paths_with_spaces_are_double_quoted(appdata, chatforge_home):
    autostart.enable(["C:\\Program Files\\Py\\pythonw.exe", "-m", "chatforge", "--hidden"])
    text = _decode(_script_path(chatforge_home))
    assert '""C:\\Program Files\\Py\\pythonw.exe"" -m chatforge --hidden' in text


def test_non_ascii_home_survives(appdata, tmp_path, schtasks):
    home = tmp_path / "Jos\u00e9 & \u4e2d"
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"], home=home)
    script = home / "ChatForge.vbs"
    assert f'shell.CurrentDirectory = "{home}"' in _decode(script)
    root = _task(schtasks.task_xml)  # "&" is escaped, the name survives UTF-16
    assert root.findtext("t:Actions/t:Exec/t:Arguments", None, NS) == f'"{script}"'
    assert autostart.status().path == script


def test_enable_is_idempotent_and_overwrites(appdata, chatforge_home, schtasks):
    autostart.enable(["a.exe", "-m", "chatforge", "--hidden"])
    autostart.enable(["b.exe", "-m", "chatforge", "--hidden"])
    text = _decode(_script_path(chatforge_home))
    assert "b.exe" in text and "a.exe" not in text
    assert schtasks.verbs() == ["/Query", "/Create"] * 2  # /F replaces the task
    assert [p.name for p in chatforge_home.iterdir() if p.suffix in {".vbs", ".xml"}] == [
        "ChatForge.vbs"
    ]


# --- status / disable -----------------------------------------------------------------


def test_status_and_disable(appdata, chatforge_home, schtasks):
    s = autostart.status()
    assert s.enabled is False and s.path is None and s.mode == "task-scheduler"
    assert "not enabled" in s.describe()
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    s = autostart.status()
    assert s.enabled is True and s.path == _script_path(chatforge_home)
    assert s.detail == "" and s.duplicate is None
    assert "enabled via Task Scheduler" in s.describe()
    assert autostart.is_enabled() is True
    d = autostart.disable()
    assert d.enabled is False and d.detail == "removed"
    assert schtasks.task_xml is None and "/Delete" in schtasks.verbs()
    assert not _script_path(chatforge_home).exists()
    assert autostart.status().enabled is False
    assert autostart.disable().detail == "was not enabled"


def test_disable_removes_task_and_startup_shim(appdata, chatforge_home):
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    shim = _put_shim(appdata)
    autostart.disable()
    assert not shim.exists()
    status = autostart.status()
    assert status.enabled is False and status.duplicate is None


def test_disable_only_startup_shim(appdata, schtasks):
    shim = _put_shim(appdata)
    assert autostart.disable().detail == "removed"
    assert not shim.exists()
    assert "/Delete" not in schtasks.verbs()  # no task to delete


def test_disable_keeps_the_script_when_the_task_cannot_be_deleted(
    appdata, chatforge_home, schtasks
):
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    shim = _put_shim(appdata)
    schtasks.delete_error = "ERROR: Access is denied.\r\r\n"
    with pytest.raises(autostart.AutostartError) as err:
        autostart.disable()
    assert "Access is denied" in str(err.value)
    # The task still fires, so its script must still be there; the shim is gone.
    assert _script_path(chatforge_home).is_file()
    assert not shim.exists()


def test_status_reports_a_duplicate_startup_shim(appdata, chatforge_home):
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    shim = _put_shim(appdata)
    s = autostart.status()
    assert s.enabled and s.mechanism == "Task Scheduler"
    assert s.duplicate == shim
    assert "twice" in s.detail and str(shim) in s.detail


def test_status_reads_a_task_windows_registered(appdata, tmp_path, monkeypatch, schtasks):
    script = tmp_path / "Local" / "ChatForge" / "ChatForge.vbs"
    monkeypatch.setenv("CHATFORGE_HOME", str(script.parent))
    script.parent.mkdir(parents=True)
    script.write_bytes(
        codecs.BOM_UTF16_LE + 'shell.Run "p -m chatforge --hidden"'.encode("utf-16-le")
    )
    schtasks.task_xml = WINDOWS_EXPORT.replace("{script}", str(script))
    s = autostart.status()
    assert s.enabled and s.mode == "task-scheduler"
    assert s.path == script and s.detail == ""


def test_status_flags_a_missing_task_script(appdata, tmp_path, schtasks):
    missing = tmp_path / "gone" / "ChatForge.vbs"
    schtasks.task_xml = WINDOWS_EXPORT.replace("{script}", str(missing))
    s = autostart.status()
    assert s.enabled and s.path == missing
    assert "missing" in s.detail


def test_status_disabled_task_is_not_enabled(appdata, tmp_path, schtasks):
    script = tmp_path / "ChatForge.vbs"
    xml = WINDOWS_EXPORT.replace("{script}", str(script))
    schtasks.task_xml = xml.replace("<Settings>", "<Settings><Enabled>false</Enabled>")
    s = autostart.status()
    assert s.enabled is False and "disabled" in s.detail
    shim = _put_shim(appdata)
    s = autostart.status()
    assert s.enabled and s.mechanism == "Windows Startup folder" and s.path == shim
    assert "disabled" in s.detail and s.duplicate is None


def test_status_when_task_scheduler_cannot_be_queried(appdata, schtasks):
    schtasks.raise_exc = OSError("no schtasks")
    s = autostart.status()
    assert s.enabled is False and "Could not query Task Scheduler" in s.detail


def test_status_flags_shim_without_hidden(appdata):
    _put_shim(appdata, 'shell.Run "x -m chatforge", 0, False')
    s = autostart.status()
    assert s.enabled and "--hidden" in s.detail


def test_status_reads_legacy_utf8_bom_shim(appdata):
    path = _shim_path(appdata)
    path.parent.mkdir(parents=True)
    path.write_bytes(codecs.BOM_UTF8 + b'shell.Run "x -m chatforge --hidden", 0, False')
    assert autostart.status().detail == ""


def test_parse_task_xml_rejects_non_xml():
    assert autostart.parse_task_xml("ERROR: something") is None


def test_schtasks_runner_hides_the_console(monkeypatch):
    seen = {}

    def fake_run(argv, **kwargs):
        seen["argv"] = argv
        seen.update(kwargs)
        return subprocess.CompletedProcess(argv, 1, b"", b"ERROR: nope\r\r\n")

    monkeypatch.setattr(autostart.subprocess, "run", fake_run)
    code, out = autostart._schtasks("/Query", "/TN", "ChatForge", "/XML")
    assert code == 1 and "ERROR: nope" in out
    assert seen["argv"][0].lower().endswith("schtasks.exe")
    assert seen["argv"][1:] == ["/Query", "/TN", "ChatForge", "/XML"]
    assert seen["creationflags"] == getattr(subprocess, "CREATE_NO_WINDOW", 0)
    assert seen["timeout"] and seen["check"] is False


def test_unsupported_platform(monkeypatch, tmp_path, schtasks):
    monkeypatch.setattr(autostart, "_is_windows", lambda: False)
    monkeypatch.setenv("APPDATA", str(tmp_path))
    with pytest.raises(autostart.AutostartError):
        autostart.enable(["x"])
    assert autostart.status().enabled is False
    assert autostart.disable().enabled is False
    assert not any(tmp_path.iterdir())
    assert schtasks.calls == []


# --------------------------------------------------------------------------- #
# One task name, several copies of ChatForge
# --------------------------------------------------------------------------- #


def _other_copy(tmp_path: Path, schtasks: FakeSchtasks, *, enabled: bool = True) -> Path:
    """Another copy (its own data folder) that registered the task; returns its script."""
    other = tmp_path / "other home"
    other.mkdir()
    script = other / "ChatForge.vbs"
    script.write_text("shell.Run x --hidden", encoding="utf-8")
    xml = WINDOWS_EXPORT.replace("{script}", str(script))
    if not enabled:
        xml = xml.replace("<Settings>", "<Settings><Enabled>false</Enabled>")
    schtasks.task_xml = xml
    return script


def test_turning_it_off_never_deletes_another_copys_task(appdata, tmp_path, schtasks):
    """The task has one name for every copy, and disable() deleted it whoever owned it:
    uninstalling a test copy switched off the real one's start at login."""
    script = _other_copy(tmp_path, schtasks)
    with pytest.raises(autostart.AutostartError) as err:
        autostart.disable()
    assert "another copy" in str(err.value) and str(script.parent) in str(err.value)
    assert "Task Scheduler" in err.value.hint
    assert schtasks.verbs() == ["/Query"] and schtasks.task_xml is not None


def test_a_disabled_task_of_another_copy_is_left_alone_quietly(appdata, tmp_path, schtasks):
    _other_copy(tmp_path, schtasks, enabled=False)
    status = autostart.disable()
    assert status.enabled is False and "left alone" in status.detail
    assert "/Delete" not in schtasks.verbs()


def test_the_uninstaller_leaves_another_copys_task_without_an_error(appdata, tmp_path, schtasks):
    _other_copy(tmp_path, schtasks)
    assert "left alone" in autostart.disable(own_install_only=True).detail
    assert "/Delete" not in schtasks.verbs()


def test_enabling_does_not_take_over_another_copys_task(
    appdata, tmp_path, chatforge_home, schtasks
):
    _other_copy(tmp_path, schtasks)
    with pytest.raises(autostart.AutostartError, match="Another copy"):
        autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    assert "/Create" not in schtasks.verbs()
    assert not _script_path(chatforge_home).exists() and not _shim_path(appdata).exists()


def test_the_task_of_a_copy_that_is_gone_can_be_replaced(appdata, tmp_path, schtasks):
    _other_copy(tmp_path, schtasks).unlink()
    with pytest.raises(autostart.AutostartError):
        autostart.disable()  # still never deleted, only replaced by an entry that works
    assert "/Delete" not in schtasks.verbs()
    assert autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"]).enabled
    assert schtasks.verbs()[-1] == "/Create"


def test_status_says_when_the_entry_is_another_copys(appdata, tmp_path, schtasks):
    script = _other_copy(tmp_path, schtasks)
    status = autostart.status()
    assert status.enabled and status.foreign and str(script.parent) in status.detail


def test_a_hand_made_task_with_our_name_is_not_deleted(appdata, schtasks):
    schtasks.task_xml = WINDOWS_EXPORT.replace('"{script}"', "/c my-own-thing")
    with pytest.raises(autostart.AutostartError):
        autostart.disable()
    assert "/Delete" not in schtasks.verbs()


def test_uninstall_keeps_the_entry_of_another_install_with_the_same_data(
    appdata, tmp_path, chatforge_home, schtasks
):
    """A git clone and an installed copy share one data folder; the entry starts the clone."""
    clone = tmp_path / "my clone" / "pythonw.exe"
    clone.parent.mkdir()
    clone.write_bytes(b"MZ")
    autostart.enable([str(clone), "-m", "chatforge", "--hidden"])
    assert "another install" in autostart.disable(own_install_only=True).detail
    assert schtasks.task_xml is not None and _script_path(chatforge_home).is_file()
    assert autostart.disable().detail == "removed"  # the user's own switch still works


def test_uninstall_removes_the_entry_it_made(appdata, chatforge_home, schtasks):
    autostart.enable()
    assert autostart.disable(own_install_only=True).detail == "removed"
    assert schtasks.task_xml is None and not _script_path(chatforge_home).exists()


def test_another_copys_startup_script_is_left_alone(appdata, tmp_path, schtasks):
    other = tmp_path / "other"
    other.mkdir()
    shim = _put_shim(appdata, autostart.build_shim(["x.exe", "--hidden"], other))
    assert autostart.status().foreign
    assert autostart.disable().detail == "was not enabled"
    assert shim.is_file()


# --- what the installer is told ------------------------------------------------------------


def _plan(asked: bool = False, wanted: bool = False) -> str:
    return autostart.installer_plan(asked=asked, wanted=wanted)


def test_the_installer_asks_only_when_nobody_has_answered(appdata, schtasks):
    """An upgrade asked again after a "no", and Enter or --yes then switched it on."""
    assert _plan() == "ask"
    assert _plan(asked=True, wanted=False) == "declined"
    assert _plan(asked=True, wanted=True) == "ask"  # an uninstall took the entry away


def test_a_task_switched_off_in_task_scheduler_is_an_answer(appdata, chatforge_home, schtasks):
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    assert _plan(asked=True, wanted=True) == "on"
    schtasks.task_xml = schtasks.task_xml.replace(
        "<Settings>", "<Settings><Enabled>false</Enabled>"
    )
    assert _plan() == _plan(asked=True, wanted=True) == "disabled"
    assert schtasks.verbs().count("/Create") == 1 and "/Delete" not in schtasks.verbs()


@pytest.mark.parametrize("enabled", [True, False])
def test_another_copys_entry_is_not_asked_about(appdata, tmp_path, schtasks, enabled):
    _other_copy(tmp_path, schtasks, enabled=enabled)
    assert _plan() == "other"


def test_a_leftover_task_that_starts_nothing_does_not_count(appdata, tmp_path, schtasks):
    _other_copy(tmp_path, schtasks, enabled=False).unlink()
    assert _plan() == "ask"


@pytest.mark.skipif(autostart.os.name != "nt", reason="needs Windows' own conversion")
def test_our_task_is_ours_when_schtasks_cannot_spell_the_path(
    appdata, tmp_path, monkeypatch, schtasks
):
    """schtasks prints in the console's old character set: a Japanese name on an English Windows
    came back as "??", so our own entry looked like another copy's and could not be removed."""
    home = tmp_path / "\u7530\u4e2d \u0101"
    home.mkdir()
    monkeypatch.setenv("CHATFORGE_HOME", str(home))
    autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    printed = autostart._as_schtasks_prints(schtasks.task_xml)
    if printed == schtasks.task_xml:
        pytest.skip("this PC's character set has these letters")
    schtasks.task_xml = printed
    status = autostart.status()
    assert status.enabled and not status.foreign and status.path == home / "ChatForge.vbs"
    assert autostart.installer_plan(asked=True, wanted=True) == "on"
    assert autostart.disable(own_install_only=True).detail == "removed"
    assert schtasks.task_xml is None


def test_another_copy_schtasks_cannot_spell_is_not_taken_for_gone(appdata, tmp_path, schtasks):
    schtasks.task_xml = WINDOWS_EXPORT.replace("{script}", r"C:\Users\??\ChatForge\ChatForge.vbs")
    assert autostart.installer_plan(asked=False, wanted=False) == "other"
    with pytest.raises(autostart.AutostartError):
        autostart.enable(["pythonw.exe", "-m", "chatforge", "--hidden"])
    assert "/Create" not in schtasks.verbs()
