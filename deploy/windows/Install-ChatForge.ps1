<#
.SYNOPSIS
  Installs (or upgrades) ChatForge for the current Windows user. No administrator rights, no terminal needed.

.DESCRIPTION
  Normally started by "Install ChatForge.bat" (double-click). Steps, each skipped when already done:
    1. check this PC (Windows, 64-bit, free disk space)
    2. uv: use the one on PATH, else download a pinned, hash-checked copy (winget as the fallback)
    3. Python 3.12: use one that is there, else let uv fetch it (winget / python.org as fallbacks)
    4. the app: copy it from this folder (release zip or git clone), else git clone, else download the source
    5. "uv sync --locked": the app's own private environment inside the install folder
    6. Start Menu and Desktop shortcuts, and an entry in Settings > Installed apps (current user only)
    7. ask once whether to start ChatForge when you sign in (default: yes; an earlier answer is kept), then open ChatForge

  Run it again to upgrade: the app files are replaced, your settings, chats and models (in
  %LOCALAPPDATA%\ChatForge) are never touched. Uninstall with "Uninstall ChatForge.bat".

  This file is deliberately plain ASCII and Windows PowerShell 5.1 compatible (the one every
  Windows 11 PC has).

.PARAMETER InstallDir      Where the app goes. Default %LOCALAPPDATA%\Programs\ChatForge.
.PARAMETER SourceDir       A folder that holds the app (pyproject.toml). Default: look beside this script, else download.
.PARAMETER Repo            Where to download the app from when no SourceDir is found.
.PARAMETER Ref             Branch or tag to download (default main).
.PARAMETER Yes             Ask nothing: start at sign-in on a first install, keep the earlier answer on an upgrade.
.PARAMETER Autostart       Start at sign-in, whatever was answered before.
.PARAMETER NoAutostart     Do not start at sign-in (recorded as "no", so the app does not ask either).
.PARAMETER NoLaunch        Do not open ChatForge at the end.
.PARAMETER NoShortcuts     Do not create Start Menu / Desktop shortcuts.
.PARAMETER NoDesktopIcon    Create the Start Menu shortcut only.
.PARAMETER ShortcutDir     (testing) Put the shortcuts under this folder instead of the real Start Menu and Desktop.
.PARAMETER DataHome        (testing) Use this folder as ChatForge's data folder (CHATFORGE_HOME) for the steps below.
.PARAMETER UninstallKeyName (testing) Name of the Installed-apps registry entry. Default ChatForge.
.PARAMETER ForceDownloadUv (diagnostic) Ignore any uv on PATH and use a private copy in the install folder.
.PARAMETER ForceManagedPython (diagnostic) Ignore Pythons already on this PC and let uv fetch its own 3.12.
#>
[CmdletBinding()]
param(
  [string]$InstallDir = '',
  [string]$SourceDir = '',
  [string]$Repo = 'https://github.com/LaserLloyd/ChatForge',
  [string]$Ref = 'main',
  [switch]$Yes,
  [switch]$Autostart,
  [switch]$NoAutostart,
  [switch]$NoLaunch,
  [switch]$NoShortcuts,
  [switch]$NoDesktopIcon,
  [string]$ShortcutDir = '',
  [string]$DataHome = '',
  [string]$UninstallKeyName = 'ChatForge',
  [switch]$ForceDownloadUv,
  [switch]$ForceManagedPython
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest is 10x slower with the progress bar
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }

# --- pinned downloads (checked before they are used) -------------------------------------------
$UvVersion = '0.12.23'
$UvUrl     = "https://github.com/astral-sh/uv/releases/download/$UvVersion/uv-x86_64-pc-windows-msvc.zip"
$UvSha256  = '75d05de6762778c31ee183398de7dd15093fad0ed90b1f236d8205ea5ec00c90'
$PythonSeries = '3.12'
$PythonOrgUrl = 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe'
$MinFreeBytes = 1.5GB

# --- small helpers -------------------------------------------------------------------------------
function Say([string]$text)  { Write-Host $text }
function Step([int]$n, [string]$text) { Write-Host ''; Write-Host ("[{0}/7] {1}" -f $n, $text) -ForegroundColor Cyan }
function Note([string]$text) { Write-Host ('      ' + $text) -ForegroundColor DarkGray }
function Warn([string]$text) { Write-Host ('      ! ' + $text) -ForegroundColor Yellow }
function Fail([string]$text) { throw $text }

function Test-Interactive {
  try { return ([Environment]::UserInteractive -and -not [Console]::IsInputRedirected) } catch { return $false }
}

function Get-Download([string]$url, [string]$dest) {
  $last = $null
  foreach ($attempt in 1..3) {
    try {
      if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Force }
      Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing
      return
    } catch {
      $last = $_
      Start-Sleep -Seconds (2 * $attempt)
    }
  }
  $from = ([Uri]$url).Host
  Fail ("A file could not be downloaded from $from ($($last.Exception.Message))`n  Check the internet connection. On a work or school network, $from may be blocked: try another network. Then run the installer again.")
}

function Get-FileSha256([string]$path) {
  # .NET directly: Get-FileHash lives in a module that Windows PowerShell 5.1 cannot always find when it was
  # started from PowerShell 7 or from a host with a custom PSModulePath (the CI runner's pytest does that).
  $full = (Resolve-Path -LiteralPath $path).ProviderPath
  $sha = [Security.Cryptography.SHA256]::Create()
  $stream = [IO.File]::OpenRead($full)
  try { return (([BitConverter]::ToString($sha.ComputeHash($stream))) -replace '-', '').ToLowerInvariant() }
  finally { $stream.Dispose(); $sha.Dispose() }
}

function Test-Sha256([string]$path, [string]$expected) {
  return ((Get-FileSha256 $path) -eq $expected.ToLowerInvariant())
}

function Set-Utf8Output([bool]$on) {
  # uv (and Python with -X utf8) print UTF-8, but PowerShell 5.1 reads a program's output in the console's old
  # character set: a Python under C:\Users\Zo<e with dots> came back as a path that does not exist.
  try {
    if ($on) { $script:OldEncoding = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false }
    elseif ($script:OldEncoding) { [Console]::OutputEncoding = $script:OldEncoding }
  } catch { }   # no console at all
}

function Invoke-Native([string]$exe, [string[]]$arguments, [switch]$Quiet) {
  # Runs a program, returns its exit code; output is shown unless -Quiet.
  # (A native tool's stderr is not an error to PowerShell 5.1; only the exit code is.)
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  Set-Utf8Output $true
  try {
    if ($Quiet) { & $exe @arguments *> $null } else { & $exe @arguments 2>&1 | ForEach-Object { Write-Host ('      ' + $_) } }
    return $LASTEXITCODE
  } finally { Set-Utf8Output $false; $ErrorActionPreference = $prev }
}

function Get-NativeOutput([string]$exe, [string[]]$arguments) {
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  Set-Utf8Output $true
  try {
    $out = & $exe @arguments 2>$null
    if ($LASTEXITCODE -ne 0) { return $null }
    return (($out | Out-String).Trim())
  } catch { return $null } finally { Set-Utf8Output $false; $ErrorActionPreference = $prev }
}

function Select-InstallProcesses([string]$dir, $all, [uint32]$self) {
  # Programs started from the install folder, plus their children (a venv's pythonw.exe launcher starts the
  # real interpreter, which may live elsewhere, as a child; the local AI runtime is a child of that).
  # "From the install folder" means below "<dir>\", never a sibling such as "<dir>2" or "<dir> Beta". A child
  # counts only when it started after its parent, so a recycled process id never pulls in an unrelated program.
  $prefix = $dir.TrimEnd('\') + '\'
  $byId = @{}
  foreach ($p in $all) { $byId[[uint32]$p.ProcessId] = $p }
  $ids = New-Object 'System.Collections.Generic.HashSet[uint32]'
  foreach ($p in $all) {
    if ($p.ExecutablePath -and $p.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) { [void]$ids.Add([uint32]$p.ProcessId) }
  }
  do {
    $before = $ids.Count
    foreach ($p in $all) {
      $id = [uint32]$p.ProcessId
      $parentId = [uint32]$p.ParentProcessId
      if ($ids.Contains($id) -or -not $ids.Contains($parentId)) { continue }
      $parent = $byId[$parentId]
      if ($parent -and $p.CreationDate -and $parent.CreationDate -and $p.CreationDate -ge $parent.CreationDate) { [void]$ids.Add($id) }
    }
  } while ($ids.Count -gt $before)
  return @($all | Where-Object { $ids.Contains([uint32]$_.ProcessId) -and [uint32]$_.ProcessId -ne $self })
}

function Get-InstallProcesses([string]$dir) {
  return @(Select-InstallProcesses $dir @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue) $PID)
}

# Whether a folder holds the ChatForge app itself: "app" is a common folder name, and the copy step makes
# app\ an exact mirror (it deletes whatever else is in there).
function Test-ChatForgeApp([string]$dir) {
  $toml = Join-Path $dir 'pyproject.toml'
  if (-not (Test-Path -LiteralPath $toml -PathType Leaf)) { return $false }
  return [bool](Select-String -LiteralPath $toml -Pattern '^name\s*=\s*"chatforge"' -Quiet)
}

# Whether install.json in a folder is ChatForge's own and about this folder (other programs use that name too).
function Test-InstallRecord([string]$dir) {
  $info = Join-Path $dir 'install.json'
  if (-not (Test-Path -LiteralPath $info -PathType Leaf)) { return $false }
  try {
    $where = (Get-Content -LiteralPath $info -Raw -Encoding UTF8 | ConvertFrom-Json).install_dir
    return ($where -and ([IO.Path]::GetFullPath($where).TrimEnd('\') -ieq [IO.Path]::GetFullPath($dir).TrimEnd('\')))
  } catch { return $false }
}

# An earlier install, finished or not: it has our install.json (written before anything else), or, from an
# installer that wrote it last, the app itself.
function Test-EarlierInstall([string]$dir) {
  if (Test-InstallRecord $dir) { return $true }
  return (Test-ChatForgeApp (Join-Path $dir 'app'))
}

# Names in the install folder that the installer would overwrite or delete although they are not ChatForge's.
function Get-Conflicts([string]$dir) {
  if (Test-EarlierInstall $dir) { return @() }   # anything else in there is left alone, also by the uninstaller
  $found = @(Get-ForeignItems $dir)
  # What an install that stopped early leaves behind: its logs and its copy of uv.
  $ours = @{ app = ''; uninstall = ''; tools = 'uv.exe'; logs = 'install-*.log' }
  foreach ($name in $ours.Keys) {
    $item = Join-Path $dir $name
    if ((Test-Path -LiteralPath $item) -and @(Get-ChildItem -LiteralPath $item -Force | Where-Object { $_.Name -notlike $ours[$name] }).Count) { $found += $name }
  }
  return $found
}

# What the installer puts in the install folder. Anything else there is not ours: the uninstaller never deletes it.
$OwnItems = @('app', 'tools', 'logs', 'uninstall', 'ChatForge.ico', 'install.json')
function Get-ForeignItems([string]$dir) {
  if (-not (Test-Path -LiteralPath $dir -PathType Container)) { return @() }
  return @(Get-ChildItem -LiteralPath $dir -Force | Where-Object { $OwnItems -notcontains $_.Name } | ForEach-Object { $_.Name })
}

function Install-PrivateUv {
  # Our own pinned copy of uv in the install folder; returns its path, or throws.
  New-Item -ItemType Directory -Force -Path $TempDir, $ToolsDir | Out-Null
  $zip = Join-Path $TempDir 'uv.zip'
  Note "Downloading uv $UvVersion (about 18 MB) from github.com/astral-sh/uv ..."
  Get-Download $UvUrl $zip
  if (-not (Test-Sha256 $zip $UvSha256)) { Fail 'The downloaded uv file does not match its published SHA-256 checksum, so it was not used. Try again; if it keeps happening, something on this network is changing downloads, so use another one.' }
  $out = Join-Path $TempDir 'uv'
  Expand-Archive -LiteralPath $zip -DestinationPath $out -Force
  $found = Get-ChildItem -LiteralPath $out -Recurse -Filter 'uv.exe' | Select-Object -First 1
  if (-not $found) { Fail 'uv.exe was not in the downloaded archive.' }
  Copy-Item -LiteralPath $found.FullName (Join-Path $ToolsDir 'uv.exe') -Force
  Note 'Checked the SHA-256 of the download before using it.'
  return (Join-Path $ToolsDir 'uv.exe')
}

function Invoke-Uv([string]$exe, [string[]]$arguments) {
  # uv trusts its own list of certificates. Antivirus programs and work networks that inspect HTTPS add theirs
  # to Windows instead, so a failure is tried once more with the Windows list (both names of the setting: it was
  # renamed in uv 0.11).
  $code = Invoke-Native $exe $arguments
  if ($code -ne 0 -and -not $env:UV_SYSTEM_CERTS) {
    Warn 'That did not work. Trying once more with the certificates Windows trusts ...'
    $env:UV_SYSTEM_CERTS = 'true'
    $env:UV_NATIVE_TLS = 'true'
    $code = Invoke-Native $exe $arguments
    if ($code -ne 0) { Remove-Item Env:UV_SYSTEM_CERTS, Env:UV_NATIVE_TLS }
  }
  return $code
}

function Find-Python([string]$exe) {
  # --system: a real Python, never the virtual environment of whatever folder this was started from (a git
  # clone's .venv). A very old uv has no such option.
  $found = Get-NativeOutput $exe @('python', 'find', '--system', $PythonSeries)
  if (-not $found) { $found = Get-NativeOutput $exe @('python', 'find', $PythonSeries) }
  return $found
}

function New-Shortcut([string]$lnk, [string]$target, [string]$arguments, [string]$workDir, [string]$about, [string]$iconFile) {
  # Through the Explorer shell: the usual WScript.Shell cannot write a path with characters outside the PC's own
  # character set (a user called Tanaka in kanji on an English Windows), which stopped the whole install.
  # It needs an existing shortcut to fill in, made under a plain name first.
  $seed = Join-Path ([IO.Path]::GetPathRoot([Environment]::SystemDirectory)) 'Windows\System32\cmd.exe'
  $dir = Split-Path -Parent $lnk
  $wsh = New-Object -ComObject WScript.Shell
  $blank = Join-Path ([Environment]::GetFolderPath('CommonApplicationData')) ('chatforge-' + [Guid]::NewGuid().ToString('N') + '.lnk')
  try {
    $s = $wsh.CreateShortcut($blank)
    $s.TargetPath = $seed
    $s.Save()
    Copy-Item -LiteralPath $blank -Destination $lnk -Force
  } finally { if (Test-Path -LiteralPath $blank) { Remove-Item -LiteralPath $blank -Force } }
  $link = (New-Object -ComObject Shell.Application).NameSpace($dir).ParseName((Split-Path -Leaf $lnk)).GetLink
  $link.Path = $target
  $link.Arguments = $arguments
  $link.WorkingDirectory = $workDir
  $link.Description = $about
  if ($iconFile) { $link.SetIconLocation($iconFile, 0) }
  $link.Save($lnk)
}

function Get-AutostartStep([string]$plan, [bool]$wantOn, [bool]$wantOff, [bool]$yes, [bool]$canAsk) {
  # What step 7 does: keep, on, off (only remember "no"), stop (switch it off), ask or skip. $plan is the app's
  # word for how things are ("chatforge autostart plan"). An answer given before is kept, also a task switched
  # off in Task Scheduler; only an explicit -Autostart or -NoAutostart changes it, and never another copy's.
  if ($wantOff) { if ($plan -eq 'on') { return 'stop' } elseif ($plan -eq 'other') { return 'keep' } else { return 'off' } }
  if ($plan -eq 'on' -or $plan -eq 'other') { return 'keep' }
  if ($wantOn) { return 'on' }
  if ($plan -ne 'ask') { return 'keep' }   # disabled, declined, or unknown
  if ($yes) { return 'on' }
  if ($canAsk) { return 'ask' }
  return 'skip'
}

function Copy-App([string]$source, [string]$dest) {
  # /MIR makes app\ an exact copy but keeps .venv (excluded on both sides); never copies .git or test data.
  # .git is a folder in a clone (/XD) and a one-line file in a git worktree (/XF). Returns robocopy's exit code.
  # /XF also shields the destination from /MIR, so a .git file copied by an earlier install is removed here.
  $stray = Join-Path $dest '.git'
  if (Test-Path -LiteralPath $stray -PathType Leaf) { Remove-Item -LiteralPath $stray -Force }
  return (Invoke-Native 'robocopy.exe' @($source, $dest, '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:2', '/W:1',
    '/XD', '.venv', '.git', 'node_modules', '.scratch-data', '__pycache__', '.pytest_cache', '.ruff_cache',
    '/XF', '*.pyc', '.git') -Quiet)
}

function Add-ToProcessPath([string]$dir) {
  if (($env:Path -split ';') -notcontains $dir) { $env:Path = "$dir;$env:Path" }
}

# --- 0. paths --------------------------------------------------------------------------------------
if (-not $InstallDir) { $InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\ChatForge' }
try { $InstallDir = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\') }
catch {
  Write-Host "The install folder '$InstallDir' is not a usable folder name. Nothing was changed." -ForegroundColor Red
  exit 1
}
$AppDir   = Join-Path $InstallDir 'app'
$ToolsDir = Join-Path $InstallDir 'tools'
$LogDir   = Join-Path $InstallDir 'logs'
$TempDir  = Join-Path ([IO.Path]::GetTempPath()) ('chatforge-install-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if ($DataHome) { $env:CHATFORGE_HOME = [IO.Path]::GetFullPath($DataHome) }
if ($ForceManagedPython) { $env:UV_PYTHON_PREFERENCE = 'only-managed' }

# One installer at a time: a second double-click would copy into the same folder.
$script:OnlyOne = New-Object Threading.Mutex($false, 'Local\ChatForgeInstaller')
$first = $false
try { $first = $script:OnlyOne.WaitOne(0) } catch [Threading.AbandonedMutexException] { $first = $true }
if (-not $first) {
  Write-Host ''
  Write-Host 'The ChatForge installer is already running in another window. Let that one finish.' -ForegroundColor Yellow
  exit 1
}

# Never install into a folder that holds other things: they would be overwritten, or removed by the uninstaller.
$foreign = @(Get-Conflicts $InstallDir)
if ($foreign.Count -gt 0) {
  Write-Host ''
  Write-Host "The folder $InstallDir already holds files that are not ChatForge's ($(($foreign | Select-Object -First 3) -join ', '))." -ForegroundColor Red
  Write-Host ('  Choose an empty or new folder, for example --install-dir "' + (Join-Path $InstallDir 'ChatForge') + '". Nothing was changed.') -ForegroundColor Red
  exit 1
}
try { New-Item -ItemType Directory -Force -Path $InstallDir, $LogDir | Out-Null }
catch {
  Write-Host ''
  Write-Host "The folder $InstallDir could not be created: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Choose a folder on a drive you can write to with --install-dir, or leave that option out. Nothing was changed.' -ForegroundColor Red
  exit 1
}
$infoFile = Join-Path $InstallDir 'install.json'
if (-not (Test-EarlierInstall $InstallDir)) {
  # Mark the folder as ours before anything else goes in, so an interrupted install can be run again.
  try { @{ state = 'installing'; install_dir = $InstallDir } | ConvertTo-Json | Set-Content -LiteralPath $infoFile -Encoding UTF8 } catch { }
}
$Transcript = Join-Path $LogDir ('install-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
try { Start-Transcript -LiteralPath $Transcript | Out-Null } catch { $Transcript = $null }

$exitCode = 0
try {
  Say ''
  Say 'ChatForge installer'
  Say '-------------------'
  Say "Installing for the current user into:  $InstallDir"
  Say 'No administrator rights are needed. Your settings, chats and models are never deleted by this installer.'

  # ---- 1. this PC --------------------------------------------------------------------------------
  Step 1 'Checking this PC'
  if ([Environment]::OSVersion.Platform -ne 'Win32NT') { Fail 'ChatForge is a Windows app. This installer only runs on Windows.' }
  $arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
  if ($arch -ne 'AMD64') {
    Fail "This PC is $arch. ChatForge's local AI runtime (OpenVINO Model Server) only has 64-bit Intel/AMD Windows builds, so the installer stops here."
  }
  $drive = (Get-Item -LiteralPath $InstallDir).PSDrive
  if ($drive -and $null -ne $drive.Free) {
    if ($drive.Free -lt $MinFreeBytes) {
      Fail ("Not enough free disk space on {0}: {1:N1} GB free, 1.5 GB needed for the app (the AI model needs about 4 GB more on the drive with your user folder). Free some space, then run the installer again." -f $drive.Name, ($drive.Free / 1GB))
    }
    Note ('Windows, 64-bit, {0:N0} GB free on {1}:' -f ($drive.Free / 1GB), $drive.Name)
  } else {
    Note 'Windows, 64-bit. The free space of this folder could not be read.'   # a network folder has no drive letter
  }

  # Stop a running ChatForge that lives in this install folder (its files would be locked).
  $running = @(Get-InstallProcesses $InstallDir)
  if ($running.Count -gt 0) {
    Note "Closing the running ChatForge ($($running.Count) process(es)) so it can be upgraded..."
    $running | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
  }

  # ---- 2. uv ---------------------------------------------------------------------------------------
  Step 2 'Finding or installing uv (the tool that sets up Python and the app)'
  $uv = $null
  $private = Join-Path $ToolsDir 'uv.exe'
  if (-not $ForceDownloadUv) {
    $cmd = Get-Command uv -ErrorAction SilentlyContinue
    if ($cmd) { $uv = $cmd.Source }
    elseif (Test-Path -LiteralPath (Join-Path $env:USERPROFILE '.local\bin\uv.exe')) { $uv = Join-Path $env:USERPROFILE '.local\bin\uv.exe' }
  }
  if (-not $uv -and (Test-Path -LiteralPath $private)) {
    $have = Get-NativeOutput $private @('--version')
    if ($have -and $have -match [regex]::Escape($UvVersion)) { $uv = $private }
  }
  if (-not $uv) {
    try {
      $uv = Install-PrivateUv
    } catch {
      Warn "Direct download failed: $($_.Exception.Message)"
      $winget = Get-Command winget -ErrorAction SilentlyContinue
      if (-not $winget) { throw }
      Note 'Trying winget instead ...'
      [void](Invoke-Native $winget.Source @('install', '--id', 'astral-sh.uv', '-e', '--scope', 'user', '--accept-source-agreements', '--accept-package-agreements'))
      $cmd = Get-Command uv -ErrorAction SilentlyContinue
      if ($cmd) { $uv = $cmd.Source } elseif (Test-Path -LiteralPath (Join-Path $env:USERPROFILE '.local\bin\uv.exe')) { $uv = Join-Path $env:USERPROFILE '.local\bin\uv.exe' }
      if (-not $uv) { Fail 'uv could not be installed (neither the direct download nor winget worked).' }
    }
  }
  $uvVer = Get-NativeOutput $uv @('--version')
  if (-not $uvVer -and $uv -ne $private) {
    Warn "The uv at $uv does not run, so ChatForge gets its own copy."
    $uv = Install-PrivateUv
    $uvVer = Get-NativeOutput $uv @('--version')
  }
  if (-not $uvVer) { Fail "uv was found at $uv but does not run. An antivirus program may be blocking it; allow it there, then run the installer again." }
  Add-ToProcessPath (Split-Path -Parent $uv)
  Note "$uvVer  ($uv)"

  # ---- 3. Python -------------------------------------------------------------------------------------
  Step 3 "Finding or installing Python $PythonSeries"
  $python = Find-Python $uv
  if (-not $python) {
    Note 'Python 3.12 is not on this PC. Letting uv fetch a private copy (about 30 MB, no admin, nothing else on the PC changes) ...'
    $code = Invoke-Uv $uv @('python', 'install', $PythonSeries)
    $python = Find-Python $uv
    if ($code -ne 0 -or -not $python) {
      Warn 'uv could not fetch Python.'
      $winget = Get-Command winget -ErrorAction SilentlyContinue
      if ($winget) {
        Note 'Trying winget (Python.Python.3.12, current user) ...'
        [void](Invoke-Native $winget.Source @('install', '--id', 'Python.Python.3.12', '-e', '--scope', 'user', '--accept-source-agreements', '--accept-package-agreements'))
        $python = Find-Python $uv
      }
      if (-not $python) {
        Note 'Trying the python.org installer (current user only, signature checked) ...'
        New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
        $exe = Join-Path $TempDir 'python-installer.exe'
        Get-Download $PythonOrgUrl $exe
        $sig = Get-AuthenticodeSignature -LiteralPath $exe
        if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Python Software Foundation') {
          Fail 'The python.org installer did not carry a valid Python Software Foundation signature, so it was not run.'
        }
        [void](Invoke-Native $exe @('/quiet', 'InstallAllUsers=0', 'PrependPath=0', 'Include_launcher=0', 'Include_test=0'))
        $python = Find-Python $uv
      }
      if (-not $python) { Fail 'Python 3.12 could not be installed. See docs\SETUP.md for installing it by hand, then run this installer again.' }
    }
  }
  Note "$(Get-NativeOutput $python @('--version'))  ($python)"

  # ---- 4. the app --------------------------------------------------------------------------------------
  Step 4 'Putting the app in place'
  if (-not $SourceDir) {
    foreach ($candidate in @((Join-Path $ScriptDir '..\..\app'), (Join-Path $ScriptDir '..\..'), (Join-Path $ScriptDir 'app'))) {
      if (Test-Path -LiteralPath (Join-Path $candidate 'pyproject.toml')) { $SourceDir = (Resolve-Path -LiteralPath $candidate).ProviderPath; break }
    }
  }
  $source = $SourceDir
  $sourceNote = ''
  if ($source) {
    if (-not (Test-Path -LiteralPath (Join-Path $source 'pyproject.toml'))) { Fail "-SourceDir $source has no pyproject.toml; it is not a ChatForge folder." }
    $source = (Resolve-Path -LiteralPath $source).ProviderPath
    $sourceNote = "copied from $source"
  } else {
    New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
    $cloned = Join-Path $TempDir 'clone'
    $git = Get-Command git -ErrorAction SilentlyContinue
    if ($git) {
      Note "Downloading ChatForge ($Ref) with git ..."
      $code = Invoke-Native $git.Source @('clone', '--depth', '1', '--branch', $Ref, "$Repo.git", $cloned) -Quiet
      if ($code -eq 0 -and (Test-Path -LiteralPath (Join-Path $cloned 'pyproject.toml'))) { $source = $cloned; $sourceNote = "git clone of $Repo ($Ref)" }
    }
    if (-not $source) {
      Note "Downloading ChatForge ($Ref) from github.com ..."
      $zip = Join-Path $TempDir 'app.zip'
      Get-Download "$Repo/archive/$Ref.zip" $zip
      Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $TempDir 'zip') -Force
      $top = Get-ChildItem -LiteralPath (Join-Path $TempDir 'zip') -Directory | Select-Object -First 1
      if (-not $top -or -not (Test-Path -LiteralPath (Join-Path $top.FullName 'pyproject.toml'))) { Fail 'The downloaded archive is not a ChatForge source tree.' }
      $source = $top.FullName
      $sourceNote = "source archive of $Repo ($Ref)"
    }
  }
  if (-not (Test-ChatForgeApp $source)) { Fail "$source is not a ChatForge folder (its pyproject.toml is for something else)." }
  $sameFolder = ([IO.Path]::GetFullPath($source).TrimEnd('\') -ieq [IO.Path]::GetFullPath($AppDir).TrimEnd('\'))
  if (-not $sameFolder) {
    if (($AppDir + '\').StartsWith([IO.Path]::GetFullPath($source).TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) {
      Fail "The install folder is inside the folder ChatForge is copied from ($source). Choose another one with --install-dir."
    }
    New-Item -ItemType Directory -Force -Path $AppDir | Out-Null
    $rc = Copy-App $source $AppDir
    if ($rc -ge 8) { Fail "Copying the app failed (robocopy exit code $rc). Close programs that may be using files in $AppDir (an antivirus scan, an editor, a terminal opened there), then run the installer again." }
  }
  if (-not (Test-Path -LiteralPath (Join-Path $AppDir 'pyproject.toml'))) { Fail 'The app folder is empty after copying.' }
  $version = '0.0.0'
  $m = Select-String -LiteralPath (Join-Path $AppDir 'pyproject.toml') -Pattern '^version\s*=\s*"([^"]+)"' | Select-Object -First 1
  if ($m) { $version = $m.Matches[0].Groups[1].Value }
  Note "ChatForge $version, $sourceNote"

  # ---- 5. its environment --------------------------------------------------------------------------------
  Step 5 'Installing the app''s libraries (about 150 MB, one to three minutes the first time)'
  Push-Location -LiteralPath $AppDir
  try {
    # --inexact: libraries someone added to this environment (an add-on) survive an upgrade.
    $sync = @('sync', '--locked', '--no-dev', '--inexact', '--python', $python)
    $code = Invoke-Uv $uv $sync
    if ($code -ne 0 -and $uv -ne $private -and $uvVer -notmatch [regex]::Escape($UvVersion)) {
      # A uv that was already on this PC can be too old to read this version's lock file.
      Warn "Trying again with the version of uv ChatForge is tested with (this PC has $uvVer) ..."
      $own = $null
      try { $own = Install-PrivateUv } catch { Warn $_.Exception.Message }
      if ($own) {
        $uv = $own
        $uvVer = Get-NativeOutput $uv @('--version')
        $code = Invoke-Uv $uv $sync
      }
    }
  } finally { Pop-Location }
  if ($code -ne 0) { Fail "Installing the app's libraries failed (uv sync exit code $code). The lines above say why. Usually it is the internet connection, or an antivirus program holding a file: wait a moment and run the installer again, it continues where it stopped." }
  $venvPy  = Join-Path $AppDir '.venv\Scripts\python.exe'
  $venvPyw = Join-Path $AppDir '.venv\Scripts\pythonw.exe'
  $check = Get-NativeOutput $venvPy @('-I', '-c', 'import chatforge; print(chatforge.__version__)')
  if (-not $check) { Fail 'The app was copied but does not start. An antivirus program may have removed one of its files; allow the install folder there, then run the installer again.' }
  Note "ChatForge $check is ready."

  # ---- 6. shortcuts and the Installed-apps entry ---------------------------------------------------------------
  Step 6 'Creating shortcuts'
  $icon = Join-Path $InstallDir 'ChatForge.ico'
  # The path goes in as an argument, never into the Python source (a quote in a user name broke that).
  [void](Invoke-Native $venvPy @('-I', '-c', 'import sys; from chatforge.desktop.icon import write_app_ico; write_app_ico(sys.argv[1])', $icon) -Quiet)
  $shortcuts = @()
  if ($NoShortcuts) {
    Note 'Skipped (-NoShortcuts).'
  } else {
    if ($ShortcutDir) {
      $startMenu = Join-Path $ShortcutDir 'StartMenu'
      $desktop = Join-Path $ShortcutDir 'Desktop'
    } else {
      $startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
      $desktop = [Environment]::GetFolderPath('Desktop')
    }
    New-Item -ItemType Directory -Force -Path $startMenu, $desktop | Out-Null
    $targets = @($startMenu)
    if (-not $NoDesktopIcon) { $targets += $desktop }
    foreach ($dir in $targets) {
      $lnk = Join-Path $dir 'ChatForge.lnk'
      $iconFile = if (Test-Path -LiteralPath $icon) { $icon } else { '' }
      try {
        New-Shortcut $lnk $venvPyw '-P -m chatforge --show' $AppDir 'ChatForge - a small AI assistant in your tray (Ctrl+Alt+C)' $iconFile
        $shortcuts += $lnk
        Note "Created $lnk"
      } catch {
        # Everything else is in place: a missing shortcut must not undo that.
        Warn "Could not create $lnk ($($_.Exception.Message))"
      }
    }
  }

  # Uninstall scripts live in the install folder so Settings > Installed apps can run them.
  $unDir = Join-Path $InstallDir 'uninstall'
  New-Item -ItemType Directory -Force -Path $unDir | Out-Null
  $unPs1 = Join-Path $ScriptDir 'Uninstall-ChatForge.ps1'
  if (-not (Test-Path -LiteralPath $unPs1)) { $unPs1 = Join-Path $AppDir 'deploy\windows\Uninstall-ChatForge.ps1' }
  $unBat = Join-Path $AppDir 'Uninstall ChatForge.bat'
  if (Test-Path -LiteralPath $unPs1) { Copy-Item -LiteralPath $unPs1 (Join-Path $unDir 'Uninstall-ChatForge.ps1') -Force }
  if (Test-Path -LiteralPath $unBat) { Copy-Item -LiteralPath $unBat (Join-Path $unDir 'Uninstall ChatForge.bat') -Force }
  $uninstallCmd = Join-Path $unDir 'Uninstall ChatForge.bat'
  $regPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$UninstallKeyName"
  if (Test-Path -LiteralPath $uninstallCmd) {
    New-Item -Path $regPath -Force | Out-Null
    $props = @{
      DisplayName     = 'ChatForge'
      DisplayVersion  = $version
      InstallLocation = $InstallDir
      UninstallString = ('"{0}"' -f $uninstallCmd)
      QuietUninstallString = ('"{0}" --yes' -f $uninstallCmd)
      Publisher       = 'LaserLloyd'
      URLInfoAbout    = $Repo
      NoModify        = 1
      NoRepair        = 1
    }
    if (Test-Path -LiteralPath $icon) { $props['DisplayIcon'] = $icon }
    foreach ($k in $props.Keys) { New-ItemProperty -Path $regPath -Name $k -Value $props[$k] -Force | Out-Null }
    Note "Added ChatForge to Settings > Apps > Installed apps."
  }

  # ---- 7. autostart question, then open the app ----------------------------------------------------------------
  Step 7 'Start with Windows?'
  $autostartEnabled = $false
  $plan = Get-NativeOutput $venvPy @('-I', '-m', 'chatforge', 'autostart', 'plan')
  if (-not $plan) { $plan = 'unknown' }
  $step = Get-AutostartStep $plan ([bool]$Autostart) ([bool]$NoAutostart) ([bool]$Yes) (Test-Interactive)
  if ($step -eq 'ask') {
    $reply = Read-Host '      Start ChatForge automatically when you sign in to Windows? [Y/n]'
    $step = if ($reply -match '^\s*n') { 'off' } else { 'on' }
  }
  if ($step -eq 'keep') {
    if ($plan -eq 'on') { $autostartEnabled = $true; Note 'ChatForge already starts when you sign in; leaving that as it is.' }
    elseif ($plan -eq 'other') { Note 'Another copy of ChatForge has the sign-in entry on this PC; leaving that as it is.' }
    elseif ($plan -eq 'disabled') { Note 'You switched starting at sign-in off in Task Scheduler; leaving that as it is.' }
    elseif ($plan -eq 'declined') { Note 'You chose before not to start ChatForge at sign-in; keeping that.' }
    else { Note 'Your earlier answer could not be read, so nothing is changed.' }
    if ($plan -ne 'on') { Note 'To change it: "Start at login" in the tray menu or in Settings > General.' }
  } elseif ($step -eq 'on') {
    $code = Invoke-Native $venvPy @('-I', '-X', 'utf8', '-m', 'chatforge', 'autostart', 'enable')
    if ($code -eq 0) { $autostartEnabled = $true } else { Warn 'Could not register the sign-in entry. You can try again from the tray menu.' }
  } elseif ($step -eq 'stop') {
    $code = Invoke-Native $venvPy @('-I', '-X', 'utf8', '-m', 'chatforge', 'autostart', 'disable')
    if ($code -eq 0) { Note 'ChatForge no longer starts when you sign in.' } else { $autostartEnabled = $true; Warn 'Could not switch off starting at sign-in. You can do it in the tray menu.' }
  } elseif ($step -eq 'off') {
    Note 'OK, ChatForge will only start when you open it. You can turn it on later in the tray menu.'
    # --record-only: remember "asked: no" so the app does not ask again, and change nothing in Windows.
    [void](Invoke-Native $venvPy @('-I', '-m', 'chatforge', 'autostart', 'disable', '--record-only') -Quiet)
  } else {
    Note 'Cannot ask here (no console), so nothing is registered. Turn it on any time in the tray menu.'
  }

  $info = [ordered]@{
    version = $version; installed_at = (Get-Date).ToString('o'); install_dir = $InstallDir; source = $sourceNote
    uv = $uvVer; python = $python; shortcuts = $shortcuts; uninstall_key = $regPath
    data_home = $env:CHATFORGE_HOME; autostart_registered = $autostartEnabled
  }
  $info | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $infoFile -Encoding UTF8

  if (-not $NoLaunch) {
    Say ''
    Say 'Opening ChatForge ...'
    # .NET directly: Start-Process reads "[" in a folder name as a wildcard.
    $start = New-Object Diagnostics.ProcessStartInfo $venvPyw, '-P -m chatforge --show'
    $start.WorkingDirectory = $AppDir
    $start.UseShellExecute = $true   # else the app keeps our output open, and whoever reads it waits
    $app = [Diagnostics.Process]::Start($start)
    # It has no console, so look whether it stayed up (exit code 0: a running copy was brought forward).
    if ($app.WaitForExit(6000) -and $app.ExitCode -ne 0) {
      $data = if ($env:CHATFORGE_HOME) { $env:CHATFORGE_HOME } else { Join-Path $env:LOCALAPPDATA 'ChatForge' }
      Warn 'ChatForge is installed, but it closed again right after it was opened.'
      Warn "Restart the PC and open it from the Start menu. If it still closes, the reason is in $data\logs."
    }
  }

  Say ''
  Write-Host "Done. ChatForge $version is installed." -ForegroundColor Green
  if ($shortcuts.Count) { Say '  Open it from the Start menu or the desktop icon, or press Ctrl+Alt+C.' }
  else { Say "  There is no shortcut. To open it, double-click ChatForge in $AppDir\launchers, or press Ctrl+Alt+C while it runs." }
  Say '  Its icon sits next to the clock (click the ^ arrow there if you do not see it).'
  Say '  First time: click "Set up local AI" in the window to download the starter model (about 1.1 GB),'
  Say '  or choose StudioForge / an API key instead.'
  Say '  To upgrade later, run this installer again. To remove ChatForge, run "Uninstall ChatForge".'
}
catch {
  $exitCode = 1
  Write-Host ''
  Write-Host 'The installation did not finish.' -ForegroundColor Red
  Write-Host ('  ' + $_.Exception.Message) -ForegroundColor Red
  if ($Transcript) { Write-Host "  Details: $Transcript" }
  Write-Host '  Your settings, chats and models were not touched. Run the installer again; it picks up where it stopped.'
}
finally {
  if (Test-Path -LiteralPath $TempDir) { Remove-Item -LiteralPath $TempDir -Recurse -Force -ErrorAction SilentlyContinue }
  try { Stop-Transcript | Out-Null } catch { }
  try { $script:OnlyOne.ReleaseMutex() } catch { }
}
exit $exitCode
