"""The Windows install scripts: they parse, stay plain ASCII (Windows PowerShell 5.1 reads a
BOM-less file as ANSI), pin what they download, and the release zip has the layout the batch
file expects. The scripts' real behaviour (install, upgrade, uninstall) is exercised by hand and
by the CI "windows-installer" job, which needs a network."""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
WIN = ROOT / "deploy" / "windows"
PS1 = sorted(WIN.glob("*.ps1"))
BATS = [ROOT / "Install ChatForge.bat", ROOT / "Uninstall ChatForge.bat"]


def _powershell() -> str | None:
    return shutil.which("powershell") or shutil.which("pwsh")


def test_the_expected_files_exist() -> None:
    names = {p.name for p in WIN.iterdir()}
    assert {
        "Install-ChatForge.ps1",
        "Uninstall-ChatForge.ps1",
        "build-release-zip.ps1",
        "chatforge-installer.iss",
        "zip-readme.txt",
        "README.md",
    } <= names
    for bat in BATS:
        assert bat.is_file()


@pytest.mark.parametrize("path", [*PS1, *BATS, WIN / "zip-readme.txt"], ids=lambda p: p.name)
def test_scripts_are_plain_ascii(path: Path) -> None:
    data = path.read_bytes()
    bad = [i for i, b in enumerate(data) if b > 127]
    assert not bad, f"{path.name}: non-ASCII byte at {bad[:3]}"


@pytest.mark.parametrize("path", BATS, ids=lambda p: p.name)
def test_batch_files_have_windows_line_endings(path: Path) -> None:
    data = path.read_bytes()
    assert b"\r\n" in data and b"\n" not in data.replace(b"\r\n", b""), path.name


@pytest.mark.parametrize("path", PS1, ids=lambda p: p.name)
def test_powershell_scripts_parse(path: Path) -> None:
    exe = _powershell()
    if exe is None:
        pytest.skip("no PowerShell on this machine")
    script = (
        "$e=$null;$t=$null;"
        f"[void][System.Management.Automation.Language.Parser]::ParseFile('{path}',[ref]$t,[ref]$e);"
        "if($e.Count){$e|ForEach-Object{$_.Message+' line '+$_.Extent.StartLineNumber};exit 1}"
    )
    out = subprocess.run(
        [exe, "-NoProfile", "-NonInteractive", "-Command", script],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    assert out.returncode == 0, out.stdout + out.stderr


def test_the_downloads_are_pinned_and_checked() -> None:
    text = (WIN / "Install-ChatForge.ps1").read_text(encoding="utf-8")
    version = re.search(r"\$UvVersion = '([\d.]+)'", text).group(1)
    sha = re.search(r"\$UvSha256\s*=\s*'([0-9a-f]{64})'", text).group(1)
    assert "/download/$UvVersion/uv-x86_64-pc-windows-msvc.zip" in text
    assert re.fullmatch(r"\d+\.\d+\.\d+", version) and len(sha) == 64
    assert "Test-Sha256 $zip $UvSha256" in text  # checked before it is extracted
    assert "Get-AuthenticodeSignature" in text  # the python.org fallback is signature-checked


def test_the_installer_asks_instead_of_enabling_silently() -> None:
    text = (WIN / "Install-ChatForge.ps1").read_text(encoding="utf-8")
    assert "Read-Host" in text and "[Y/n]" in text
    # No console to ask in and no -Yes: nothing is registered.
    assert "nothing is registered" in text
    assert "-NoAutostart" in text


def test_the_uninstaller_keeps_data_unless_asked() -> None:
    text = (WIN / "Uninstall-ChatForge.ps1").read_text(encoding="utf-8")
    assert "[switch]$Purge" in text
    assert text.count("Remove-Data $dataDir") == 1 and "if ($Purge)" in text
    assert "Assert-SafeToDelete" in text
    assert "autostart disable --no-record" in text  # must not create a data folder


def test_the_inno_file_is_documented_as_dormant() -> None:
    iss = (WIN / "chatforge-installer.iss").read_text(encoding="utf-8")
    assert "DORMANT" in iss and "NOT been compiled" in iss
    assert "PrivilegesRequired=lowest" in iss
    assert re.search(r"^;SignTool=", iss, re.M), "the SignTool line must stay commented out"
    readme = (WIN / "README.md").read_text(encoding="utf-8")
    assert "signing certificate" in readme


@pytest.mark.skipif(sys.platform != "win32" or _powershell() is None, reason="Windows only")
@pytest.mark.skipif(shutil.which("git") is None, reason="needs git")
def test_the_release_zip_has_the_layout_the_batch_file_expects(tmp_path: Path) -> None:
    out = subprocess.run(
        [
            _powershell(),
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(WIN / "build-release-zip.ps1"),
            "-OutDir",
            str(tmp_path),
        ],
        capture_output=True,
        text=True,
        timeout=300,
        check=False,
    )
    assert out.returncode == 0, out.stdout + out.stderr
    zips = list(tmp_path.glob("ChatForge-*-windows.zip"))
    assert len(zips) == 1
    assert (tmp_path / (zips[0].name + ".sha256")).is_file()
    with zipfile.ZipFile(zips[0]) as z:
        names = z.namelist()
        top = names[0].split("/")[0]
        for need in (
            "Install ChatForge.bat",
            "Uninstall ChatForge.bat",
            "README.txt",
            "deploy/windows/Install-ChatForge.ps1",
            "deploy/windows/Uninstall-ChatForge.ps1",
            "app/pyproject.toml",
            "app/uv.lock",
            "app/src/chatforge/__init__.py",
            "app/Install ChatForge.bat",
        ):
            assert f"{top}/{need}" in names, need
        assert not any(
            "/.venv/" in n or "/.scratch-data/" in n or "/node_modules/" in n for n in names
        )
        bat = z.read(f"{top}/Install ChatForge.bat")
        assert b"\r\n" in bat


# --------------------------------------------------------------------------- #
# Behaviour of the scripts' helpers and of the uninstaller, in a scratch folder
# --------------------------------------------------------------------------- #

windows_ps = pytest.mark.skipif(
    sys.platform != "win32" or _powershell() is None, reason="Windows PowerShell only"
)


def _run_ps_functions(script: Path, names: list[str], body: str) -> str:
    """Define the named functions from ``script`` (parsed, not run) and run ``body``."""
    wanted = ",".join(f"'{n}'" for n in names)
    command = (
        "$ErrorActionPreference='Stop';$t=$null;$e=$null;"
        f"$ast=[System.Management.Automation.Language.Parser]::ParseFile('{script}',[ref]$t,[ref]$e);"
        f"foreach($n in @({wanted})){{"
        "$f=$ast.Find({param($x) $x -is [System.Management.Automation.Language.FunctionDefinitionAst]"
        " -and $x.Name -eq $n},$true);"
        "if(-not $f){throw ('no function '+$n)};"
        ". ([scriptblock]::Create($f.Extent.Text))};"
        "$OwnItems=@('app','tools','logs','uninstall','ChatForge.ico','install.json');" + body
    )
    out = subprocess.run(
        [_powershell(), "-NoProfile", "-NonInteractive", "-Command", command],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    assert out.returncode == 0, out.stdout + out.stderr
    return out.stdout.strip()


_FAKE_PROCESSES = r"""
$t0=[datetime]'2026-01-01'
function P($id,$parent,$exe,$min){[pscustomobject]@{ProcessId=$id;ParentProcessId=$parent;ExecutablePath=$exe;CreationDate=$t0.AddMinutes($min)}}
$all=@(
  (P 10 1 'C:\X\ChatForge\app\.venv\Scripts\pythonw.exe' 10),
  (P 11 10 'C:\Py\python.exe' 11),
  (P 12 11 'C:\Data\ChatForge\runtime\ovms.exe' 12),
  (P 20 10 'C:\Windows\explorer.exe' 0),
  (P 30 1 'C:\X\ChatForge2\app.exe' 10),
  (P 31 1 'C:\X\ChatForge Beta\pythonw.exe' 10),
  (P 40 1 $null 0)
)
"""


@windows_ps
@pytest.mark.parametrize("script", ["Install-ChatForge.ps1", "Uninstall-ChatForge.ps1"])
def test_only_the_install_folders_processes_are_stopped(script: str) -> None:
    """Pid 20 claims parent 10 but is older than it (a recycled id); 30 and 31 live in sibling
    folders whose names merely start with the install folder's."""
    body = _FAKE_PROCESSES + (
        "(Select-InstallProcesses 'C:\\X\\ChatForge' $all 999 | ForEach-Object { $_.ProcessId })"
        " -join ','"
    )
    assert _run_ps_functions(WIN / script, ["Select-InstallProcesses"], body) == "10,11,12"


@windows_ps
def test_purge_finds_every_credential_chatforge_and_the_voice_addon_saved() -> None:
    listing = (
        "Currently stored credentials:\n\n"
        "    Target: LegacyGeneric:target=ChatForge\n    Type: Generic\n    User: studioforge\n\n"
        "    Target: LegacyGeneric:target=minimax@ChatForge\n"
        "    Target: LegacyGeneric:target=ChatForge Voice\n"
        "    Target: LegacyGeneric:target=rig_token@ChatForge Voice\n"
        "    Ziel: LegacyGeneric:target=openai@ChatForge\n"
        "    Target: LegacyGeneric:target=MyChatForge\n"
        "    Target: LegacyGeneric:target=x@ChatForgeOther\n"
        "    Target: Domain:target=ChatForge-share\n"
    )
    body = "$l=@'\n" + listing + "\n'@\n(Select-ChatForgeCredentials $l) -join '|'"
    got = _run_ps_functions(WIN / "Uninstall-ChatForge.ps1", ["Select-ChatForgeCredentials"], body)
    assert got.split("|") == [
        "LegacyGeneric:target=ChatForge",  # the most recently saved key (keyring's bare target)
        "LegacyGeneric:target=minimax@ChatForge",
        "LegacyGeneric:target=ChatForge Voice",
        "LegacyGeneric:target=rig_token@ChatForge Voice",
        "LegacyGeneric:target=openai@ChatForge",  # "Target:" is translated on other Windows
    ]


def _uninstall(tmp_path: Path, inst: Path) -> subprocess.CompletedProcess:
    """The real uninstaller, pointed at scratch folders only (no -Purge, so it never runs
    cmdkey; with no app Python it only reads the logon task, and removes it only when it runs
    the scratch data folder's script, which no task does)."""
    return subprocess.run(
        [
            _powershell(),
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(WIN / "Uninstall-ChatForge.ps1"),
            "-InstallDir",
            str(inst),
            "-ShortcutDir",
            str(tmp_path / "shortcuts"),
            "-DataHome",
            str(tmp_path / "data"),
            "-UninstallKeyName",
            f"ChatForgeTest-{tmp_path.name}",
            "-Yes",
        ],
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
    )


def _fake_install(inst: Path) -> None:
    (inst / "app" / "src").mkdir(parents=True, exist_ok=True)
    (inst / "app" / "pyproject.toml").write_text("[project]\n", encoding="utf-8")
    (inst / "tools").mkdir()
    (inst / "tools" / "uv.exe").write_bytes(b"MZ")
    _record(inst)


def _record(inst: Path) -> None:
    text = json.dumps({"install_dir": str(inst)}, ensure_ascii=False)
    (inst / "install.json").write_text(text, encoding="utf-8")


@windows_ps
def test_uninstall_never_deletes_files_it_did_not_install(tmp_path: Path) -> None:
    """Installed with --install-dir pointing at a folder that already held things (D:\\Apps):
    the uninstaller used to rmdir /s the whole folder."""
    inst = tmp_path / "Apps"
    _fake_install(inst)
    (inst / "my-other-app").mkdir()
    (inst / "my-other-app" / "data.db").write_bytes(b"precious")
    (inst / "notes.txt").write_text("keep me", encoding="utf-8")
    out = _uninstall(tmp_path, inst)
    assert out.returncode == 0, out.stdout + out.stderr
    assert (inst / "my-other-app" / "data.db").read_bytes() == b"precious"
    assert (inst / "notes.txt").is_file()
    assert not (inst / "app").exists() and not (inst / "tools").exists()
    assert not (inst / "install.json").exists()
    assert "Kept the folder" in out.stdout


@windows_ps
def test_uninstall_removes_a_folder_that_only_holds_chatforge(tmp_path: Path) -> None:
    inst = tmp_path / "ChatForge"
    _fake_install(inst)
    out = _uninstall(tmp_path, inst)
    assert out.returncode == 0, out.stdout + out.stderr
    assert not inst.exists()


@windows_ps
def test_the_installer_refuses_a_folder_that_holds_other_files(tmp_path: Path) -> None:
    """Refused before anything is created or downloaded (the uninstaller deletes the install
    folder, so it must be ChatForge's own). ``-SourceDir`` is an empty folder, so even without
    the guard the run would stop at step 4 instead of installing."""
    inst = tmp_path / "Apps"
    (inst / "my-other-app").mkdir(parents=True)
    empty = tmp_path / "empty-source"
    empty.mkdir()
    out = subprocess.run(
        [
            _powershell(),
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(WIN / "Install-ChatForge.ps1"),
            "-InstallDir",
            str(inst),
            "-SourceDir",
            str(empty),
            "-DataHome",
            str(tmp_path / "data"),
            "-ShortcutDir",
            str(tmp_path / "shortcuts"),
            "-UninstallKeyName",
            f"ChatForgeTest-{tmp_path.name}",
            "-NoLaunch",
            "-NoShortcuts",
            "-NoAutostart",
        ],
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
    )
    assert out.returncode == 1, out.stdout + out.stderr
    assert "not ChatForge's" in out.stdout
    assert sorted(p.name for p in inst.iterdir()) == ["my-other-app"]  # no logs folder either


@windows_ps
@pytest.mark.parametrize("git_is", ["file", "folder", "absent"])
def test_the_app_copy_never_takes_git_and_removes_a_stray_one(tmp_path: Path, git_is: str) -> None:
    """In a git worktree ``.git`` is a file, which robocopy's /XD does not match: the pointer
    to the developer's repository was copied into the installed app folder. The real copy step."""
    source, app = tmp_path / "source", tmp_path / "ChatForge [new]" / "app"
    (source / "src").mkdir(parents=True)
    (source / "pyproject.toml").write_text('name = "chatforge"\n', encoding="utf-8")
    (source / "src" / "main.py").write_text("new", encoding="utf-8")
    if git_is == "file":
        (source / ".git").write_text("gitdir: elsewhere\n", encoding="utf-8")
    elif git_is == "folder":
        (source / ".git").mkdir()
        (source / ".git" / "config").write_text("x", encoding="utf-8")
    # what an earlier install left behind, hidden as git makes it on Windows
    (app / ".venv").mkdir(parents=True)
    (app / ".venv" / "keep").write_text("x", encoding="utf-8")
    (app / "gone.py").write_text("old", encoding="utf-8")
    (app / ".git").write_text("gitdir: elsewhere\n", encoding="utf-8")
    subprocess.run(["attrib", "+h", str(app / ".git")], check=True, timeout=60)
    names = ["Set-Utf8Output", "Invoke-Native", "Copy-App"]
    body = f"Copy-App '{source}' '{app}'"
    assert int(_run_ps_functions(WIN / "Install-ChatForge.ps1", names, body)) < 8
    copied = sorted(p.relative_to(app).as_posix() for p in app.rglob("*") if p.is_file())
    assert copied == [".venv/keep", "pyproject.toml", "src/main.py"]
    assert not (app / ".git").exists()


def test_paths_never_go_into_code_strings() -> None:
    """A quote in a profile path (C:\\Users\\O'Brien) broke the PowerShell download command and
    the Python icon one-liner; both now take the path as data."""
    bat = (ROOT / "Install ChatForge.bat").read_text(encoding="ascii")
    assert "'%TEMP%" not in bat and "$env:TEMP" in bat
    ps1 = (WIN / "Install-ChatForge.ps1").read_text(encoding="ascii")
    assert "r'$icon'" not in ps1 and "write_app_ico(sys.argv[1])" in ps1


def test_the_release_zip_takes_tracked_files_only() -> None:
    text = (WIN / "build-release-zip.ps1").read_text(encoding="ascii")
    assert "ls-files --cached" in text and "--others" not in text


def test_the_scripts_do_not_depend_on_get_filehash() -> None:
    """Windows PowerShell 5.1 could not find Get-FileHash when a PowerShell 7 host (the CI runner's
    pytest, a pwsh terminal) started it; the scripts hash with .NET instead."""
    for name in ("Install-ChatForge.ps1", "build-release-zip.ps1"):
        text = (WIN / name).read_text(encoding="ascii")
        code = [ln for ln in text.splitlines() if not ln.lstrip().startswith("#")]
        assert not any("Get-FileHash" in ln for ln in code), name  # comments may mention it
        assert "SHA256]::Create()" in text, name


@windows_ps
def test_the_installer_hashes_a_download_the_way_hashlib_does(tmp_path: Path) -> None:
    import hashlib

    blob = tmp_path / "uv.zip"
    blob.write_bytes(b"not really a zip" * 1000)
    want = hashlib.sha256(blob.read_bytes()).hexdigest()
    body = (
        f"Set-Location '{tmp_path}'; "
        f"$a = Test-Sha256 '{blob}' '{want.upper()}'; "
        f"$b = Test-Sha256 'uv.zip' '{want}'; "  # a relative path, as .NET alone would resolve it wrongly
        f"$c = Test-Sha256 '{blob}' '{'0' * 64}'; "
        '"$a $b $c"'
    )
    got = _run_ps_functions(WIN / "Install-ChatForge.ps1", ["Get-FileSha256", "Test-Sha256"], body)
    assert got == "True True False"


def test_the_ci_autostart_probe_does_not_trip_on_schtasks_stderr() -> None:
    """The step runs with ErrorActionPreference=Stop, so `schtasks ... 2>$null` threw
    NativeCommandError when no task existed (the expected case)."""
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "schtasks /Query /TN ChatForge 2>$null" not in ci
    assert 'cmd /c "schtasks /Query /TN ChatForge >nul 2>nul"' in ci


def test_the_ci_autostart_probe_resets_the_exit_code() -> None:
    """GitHub's powershell step exits with the last native exit code; schtasks' "no such task" (1)
    is the expected answer there, so the probe must reset it."""
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    probe = ci.index('cmd /c "schtasks /Query /TN ChatForge >nul 2>nul"')
    assert "$global:LASTEXITCODE = 0" in ci[probe : probe + 600]


# --------------------------------------------------------------------------- #
# Folders with common names, other copies, and what the user types
# --------------------------------------------------------------------------- #


def _conflicts(inst: Path) -> list[str]:
    names = [
        "Test-ChatForgeApp",
        "Test-InstallRecord",
        "Test-EarlierInstall",
        "Get-ForeignItems",
        "Get-Conflicts",
    ]
    body = f"@(Get-Conflicts '{inst}') -join '|'"
    got = _run_ps_functions(WIN / "Install-ChatForge.ps1", names, body)
    return sorted(x for x in got.split("|") if x)


@windows_ps
def test_a_folder_with_someone_elses_app_folder_is_refused(tmp_path: Path) -> None:
    """D:\\Tools with its own "app" and "logs" passed the check (the names are on the
    installer's list), and the copy step then mirrored ChatForge over that "app"."""
    (tmp_path / "app").mkdir()
    (tmp_path / "app" / "thesis.docx").write_bytes(b"precious")
    (tmp_path / "logs").mkdir()
    (tmp_path / "logs" / "server.log").write_text("theirs", encoding="utf-8")
    assert _conflicts(tmp_path) == ["app", "logs"]


@windows_ps
def test_an_earlier_install_can_be_upgraded_whatever_else_is_in_the_folder(tmp_path: Path) -> None:
    """A desktop.ini or a note beside the app blocked every later upgrade."""
    (tmp_path / "app").mkdir()
    (tmp_path / "app" / "pyproject.toml").write_text('name = "chatforge"\n', encoding="utf-8")
    (tmp_path / "desktop.ini").write_text("", encoding="utf-8")
    assert _conflicts(tmp_path) == []


@windows_ps
def test_an_install_that_stopped_early_can_be_run_again(tmp_path: Path) -> None:
    (tmp_path / "logs").mkdir()
    (tmp_path / "logs" / "install-20261222-101500.log").write_text("x", encoding="utf-8")
    (tmp_path / "tools").mkdir()
    (tmp_path / "tools" / "uv.exe").write_bytes(b"MZ")
    (tmp_path / "app").mkdir()
    assert _conflicts(tmp_path) == []


@windows_ps
def test_uninstall_deletes_nothing_from_a_folder_that_is_no_install(tmp_path: Path) -> None:
    inst = tmp_path / "Tools"
    for name in ("app", "logs"):
        (inst / name).mkdir(parents=True)
        (inst / name / "theirs.txt").write_text("precious", encoding="utf-8")
    out = _uninstall(tmp_path, inst)
    assert out.returncode == 0, out.stdout + out.stderr
    assert (inst / "app" / "theirs.txt").is_file() and (inst / "logs" / "theirs.txt").is_file()
    assert "does not hold a ChatForge install" in out.stdout
    assert "ChatForge is removed" not in out.stdout


def _remove_data(folder: Path, whole: str) -> str:
    """Remove-Data with the script's own lists."""
    text = (WIN / "Uninstall-ChatForge.ps1").read_text(encoding="ascii")
    lists = "\n".join(re.findall(r"^\$Data(?:Items|Files) = .*$", text, re.M))
    body = lists + f"\n@(Remove-Data '{folder}' {whole}) -join '|'"
    return _run_ps_functions(WIN / "Uninstall-ChatForge.ps1", ["Remove-Data"], body)


@windows_ps
def test_purge_spares_other_files_in_a_data_folder_the_user_chose(tmp_path: Path) -> None:
    """CHATFORGE_HOME=D:\\Stuff: purge deleted everything in D:\\Stuff."""
    home = tmp_path / "Stuff"
    (home / "models" / "a").mkdir(parents=True)
    (home / "photos").mkdir()
    (home / "photos" / "cat.jpg").write_bytes(b"precious")
    for name in ("config.toml", "config.toml.20261222.bad", "conversation.json"):
        (home / name).write_text("x", encoding="utf-8")
    assert _remove_data(home, "$false") == "photos"
    assert [p.name for p in home.iterdir()] == ["photos"]
    assert (home / "photos" / "cat.jpg").read_bytes() == b"precious"


@windows_ps
def test_purge_removes_a_data_folder_that_only_holds_chatforge(tmp_path: Path) -> None:
    from chatforge.paths import Paths

    home = tmp_path / "home"
    paths = Paths.from_home(home)
    paths.ensure_dirs()  # a new folder in paths.py must be added to the uninstaller's list
    for f in (paths.config_file, paths.state_file, paths.conversation_file, paths.downloads_file):
        f.write_text("x", encoding="utf-8")
    assert _remove_data(home, "$false") == ""
    assert not home.exists()


def test_purging_a_second_copy_keeps_the_keys_the_first_one_uses() -> None:
    """Credential Manager has one set of entries for every copy on the account. (Read, not run:
    a test must never get near the real entries.)"""
    text = (WIN / "Uninstall-ChatForge.ps1").read_text(encoding="ascii")
    guard = text.index("if (-not $isDefault -and (Test-Path -LiteralPath $defaultData))")
    assert guard < text.index("} else {", guard) < text.index("'cmdkey.exe' @('/list')")


def test_the_installers_no_changes_nothing_in_windows() -> None:
    """ "n" ran `autostart disable`, which deleted the start-at-login entry of another copy."""
    text = (WIN / "Install-ChatForge.ps1").read_text(encoding="ascii")
    calls = [ln for ln in text.splitlines() if "'autostart', 'disable'" in ln]
    # The other one switches off this copy's own entry, on an explicit -NoAutostart.
    assert ["'--record-only'" in ln for ln in calls] == [False, True]


def _bat(folder: Path, name: str, *args: str) -> subprocess.CompletedProcess:
    """The real batch file in ``folder`` beside a stand-in script that prints its parameters."""
    win = folder / "deploy" / "windows"
    win.mkdir(parents=True)
    shutil.copy(ROOT / name, folder / name)
    (folder / "pyproject.toml").write_text('name = "chatforge"\n', encoding="utf-8")
    script = "Install-ChatForge.ps1" if name.startswith("Install") else "Uninstall-ChatForge.ps1"
    (win / script).write_text(
        "param([string]$InstallDir,[string]$SourceDir,[string]$Ref,[switch]$Yes,[switch]$Purge,"
        "[switch]$NoAutostart,[switch]$NoLaunch,[switch]$NoShortcuts)\n"
        "foreach($k in $PSBoundParameters.Keys){'ARG ' + $k + '=' + $PSBoundParameters[$k]}\n",
        encoding="ascii",
    )
    line = subprocess.list2cmdline([str(folder / name), *args])
    return subprocess.run(
        f'cmd.exe /d /s /c "{line}"',
        capture_output=True,
        text=True,
        stdin=subprocess.DEVNULL,
        timeout=120,
        check=False,
    )


def _args(out: subprocess.CompletedProcess) -> dict[str, str]:
    lines = [ln[4:] for ln in out.stdout.splitlines() if ln.startswith("ARG ")]
    given = dict(ln.split("=", 1) for ln in lines)
    return {k: v for k, v in given.items() if v}  # an empty one means "the default"


@windows_ps
@pytest.mark.parametrize("folder", ["ChatForge main", "O'Brien (new)", "R&D 100% done", "a!b"])
def test_the_installer_starts_from_any_folder_name(tmp_path: Path, folder: str) -> None:
    here = tmp_path / folder
    here.mkdir()
    out = _bat(here, "Install ChatForge.bat", "--no-launch")
    assert out.returncode == 0, out.stdout + out.stderr
    assert _args(out) == {"SourceDir": str(here), "Ref": "main", "NoLaunch": "True"}


@windows_ps
def test_the_installer_options_reach_the_script(tmp_path: Path) -> None:
    out = _bat(
        tmp_path, "Install ChatForge.bat", "--install-dir", "D:\\My Apps\\Chat & Co\\", "--yes"
    )
    assert out.returncode == 0, out.stdout + out.stderr
    got = _args(out)
    assert got["InstallDir"] == "D:\\My Apps\\Chat & Co" and got["Yes"] == "True"


def test_a_lone_batch_file_fetches_the_script_of_the_version_asked_for() -> None:
    """`--ref dev` installed the dev app with the installer script of main."""
    bat = (ROOT / "Install ChatForge.bat").read_text(encoding="ascii")
    assert "/ChatForge/' + $env:REF + '/deploy/windows/Install-ChatForge.ps1'" in bat
    assert "/ChatForge/main/" not in bat


@windows_ps
@pytest.mark.parametrize(
    ("bat", "arg"),
    [("Install ChatForge.bat", "--no-autostrat"), ("Uninstall ChatForge.bat", "--pruge")],
)
def test_a_mistyped_option_stops_instead_of_being_ignored(
    tmp_path: Path, bat: str, arg: str
) -> None:
    """`--no-autostrat` was dropped without a word, and the install went on with the default."""
    out = _bat(tmp_path, bat, arg)
    assert out.returncode == 2 and f"Unknown option: {arg}" in out.stdout
    assert _args(out) == {}


@windows_ps
def test_uninstall_finds_the_install_folder_whatever_its_name(tmp_path: Path) -> None:
    """Settings > Installed apps runs the copy in <install folder>\\uninstall."""
    inst = tmp_path / "Chat & Co (new)"
    here = inst / "uninstall"
    here.mkdir(parents=True)
    (inst / "install.json").write_text("{}", encoding="utf-8")
    out = _bat(here, "Uninstall ChatForge.bat", "--yes")
    assert _args(out) == {"InstallDir": str(inst), "Yes": "True"}, out.stdout + out.stderr


@windows_ps
def test_an_earlier_answer_about_signing_in_survives_an_upgrade() -> None:
    """plan, -Autostart, -NoAutostart, -Yes, can ask -> what step 7 does."""
    cases = {
        ("ask", 0, 0, 0, 1): "ask",
        ("ask", 0, 0, 1, 1): "on",
        ("ask", 0, 0, 0, 0): "skip",
        ("ask", 0, 1, 1, 1): "off",
        ("declined", 0, 0, 0, 1): "keep",  # was asked again; Enter switched it on
        ("declined", 0, 0, 1, 1): "keep",  # --yes switched it on
        ("disabled", 0, 0, 0, 1): "keep",
        ("disabled", 0, 0, 1, 1): "keep",
        ("disabled", 1, 0, 0, 1): "on",  # an explicit request
        ("declined", 1, 0, 0, 1): "on",
        ("disabled", 0, 1, 0, 1): "off",
        ("on", 0, 0, 1, 1): "keep",
        ("on", 0, 1, 0, 1): "stop",  # it said "do not start when you sign in"
        ("other", 0, 1, 0, 1): "keep",
        ("unknown", 0, 0, 1, 1): "keep",
        ("unknown", 1, 0, 0, 1): "on",
        ("other", 1, 0, 1, 1): "keep",
    }
    body = ";".join(
        f"Get-AutostartStep '{plan}' " + " ".join(f"${bool(x)}" for x in rest)
        for plan, *rest in cases
    )
    got = _run_ps_functions(WIN / "Install-ChatForge.ps1", ["Get-AutostartStep"], body)
    assert dict(zip(cases, got.split(), strict=True)) == cases


@windows_ps
def test_a_path_printed_by_uv_survives_whatever_the_console_uses(tmp_path: Path) -> None:
    """Python in C:\\Users\\Zoë: PowerShell read uv's UTF-8 in the console's character set, and
    the install failed with "No interpreter found"."""
    exe = sys.executable.replace("'", "''")
    code = "import sys;sys.stdout.buffer.write(b'C:/Users/Zo\\xc3\\xab \\xe7\\x94\\xb0')"
    body = (
        "try{[Console]::OutputEncoding=[Text.Encoding]::GetEncoding(437)}catch{};"
        f"$got = Get-NativeOutput '{exe}' @('-c', \"{code}\");"
        "$want = 'C:/Users/Zo' + [char]0xEB + ' ' + [char]0x7530;"
        '"$($got -ceq $want) $([Console]::OutputEncoding.CodePage)"'
    )
    names = ["Set-Utf8Output", "Get-NativeOutput"]
    got = _run_ps_functions(WIN / "Install-ChatForge.ps1", names, body)
    assert got.split()[0] == "True"


@windows_ps
def test_somebody_elses_install_json_proves_nothing(tmp_path: Path) -> None:
    """Unpacked in Downloads next to another program's install.json: Downloads itself was taken
    for the install folder, and its app, tools and logs folders were deleted."""
    (tmp_path / "logs").mkdir()
    (tmp_path / "logs" / "theirs.log").write_text("x", encoding="utf-8")
    for text in ("{}", '{"install_dir": "C:\\\\Elsewhere"}', "not json"):
        (tmp_path / "install.json").write_text(text, encoding="utf-8")
        assert _conflicts(tmp_path) == ["logs"], text
        out = _uninstall(tmp_path, tmp_path)
        assert (tmp_path / "logs" / "theirs.log").is_file(), out.stdout


@windows_ps
def test_the_unpacked_zip_does_not_take_its_parent_for_the_install(tmp_path: Path) -> None:
    (tmp_path / "install.json").write_text("{}", encoding="utf-8")
    here = tmp_path / "ChatForge-0.3.0"
    here.mkdir()
    assert "InstallDir" not in _args(_bat(here, "Uninstall ChatForge.bat", "--yes"))


@windows_ps
def test_square_brackets_in_a_folder_name_are_only_a_name(tmp_path: Path) -> None:
    inst = tmp_path / "ChatForge [new]"
    inst.mkdir()
    _fake_install(inst)
    assert _conflicts(inst) == []
    out = _uninstall(tmp_path, inst)
    assert out.returncode == 0 and not inst.exists(), out.stdout + out.stderr
    for name in ("Install-ChatForge.ps1", "Uninstall-ChatForge.ps1"):
        text = (WIN / name).read_text(encoding="ascii")
        loose = re.findall(r"^.*(?:Test-Path|Resolve-Path) (?!-LiteralPath|\$reg).*$", text, re.M)
        assert not loose, name
