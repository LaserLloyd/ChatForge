@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Install ChatForge

rem  Double-click to install or upgrade ChatForge for the current user (no administrator rights).
rem  The work is done by deploy\windows\Install-ChatForge.ps1; this file only finds it and passes your options on.
rem
rem  Options (all optional):  --yes  ask nothing (an earlier answer is kept)      --autostart / --no-autostart
rem                           --no-launch  do not open ChatForge at the end   --no-shortcuts
rem                           --install-dir "D:\Apps\ChatForge"   --ref v0.2.1  (which version to download when no app is beside this file)
rem                           --help  show these
rem  Where the app comes from: the "app" folder next to this file (release zip), else this file's own folder
rem  (a git clone), else it is downloaded from GitHub.

set "HERE=%~dp0"
set "PS1=%HERE%deploy\windows\Install-ChatForge.ps1"
set "SRC="
if exist "%HERE%app\pyproject.toml" for %%I in ("%HERE%app") do set "SRC=%%~fI"
if not defined SRC if exist "%HERE%pyproject.toml" for %%I in ("%HERE%.") do set "SRC=%%~fI"

set "PSARGS="
set "QUIET=0"
rem  Paths stay in variables of their own and are quoted where they are used: a "&" in a folder name breaks a
rem  command line that is built up in one.
set "DIR="
set "REF=main"
:parse
if "%~1"=="" goto parsed
if /I "%~1"=="--yes" (set "PSARGS=%PSARGS% -Yes" & set "QUIET=1" & shift & goto parse)
if /I "%~1"=="--autostart" (set "PSARGS=%PSARGS% -Autostart" & shift & goto parse)
if /I "%~1"=="--no-autostart" (set "PSARGS=%PSARGS% -NoAutostart" & shift & goto parse)
if /I "%~1"=="--no-launch" (set "PSARGS=%PSARGS% -NoLaunch" & shift & goto parse)
if /I "%~1"=="--no-shortcuts" (set "PSARGS=%PSARGS% -NoShortcuts" & shift & goto parse)
if /I "%~1"=="--install-dir" goto installdir
if /I "%~1"=="--ref" goto ref
if /I "%~1"=="--help" goto usage
echo Unknown option: %1
echo.
goto usage

:installdir
if "%~2"=="" goto usage
set "DIR=%~2"
rem  "D:\Apps\" would hand PowerShell an escaped quote: drop the last backslash.
:trim
if "%DIR:~-1%"=="\" (set "DIR=%DIR:~0,-1%" & goto trim)
if "%DIR:~-1%"==":" set "DIR=%DIR%\."
shift
shift
goto parse

:ref
if "%~2"=="" goto usage
set "REF=%~2"
shift
shift
goto parse

:usage
echo Installs or upgrades ChatForge for your user. Double-click it, or use these options:
echo   --yes                  ask nothing; start when you sign in, or keep what you chose before
echo   --autostart            start ChatForge when you sign in, whatever you chose before
echo   --no-autostart         do not start ChatForge when you sign in; switches it off if it is on
echo   --no-launch            do not open ChatForge at the end
echo   --no-shortcuts         no Start menu or desktop shortcut
echo   --install-dir "PATH"   install somewhere else
echo   --ref v0.2.1           the version to download when no app is next to this file
exit /b 2

:parsed

rem  A company rule can forbid scripts whatever this file asks for. Say so, instead of a red wall of text.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "if ($ExecutionContext.SessionState.LanguageMode -ne 'FullLanguage') { exit 5 }; try { if ((Get-ExecutionPolicy -ErrorAction Stop) -in 'Restricted','AllSigned') { exit 5 } } catch { }; exit 0" 2>nul
if "%ERRORLEVEL%"=="5" (
  echo.
  echo This PC has a rule, usually set by a company or school, that blocks installer scripts like this one.
  echo Nothing was changed. Ask the people who manage the PC to allow it, or use a PC of your own.
  if "%QUIET%"=="0" pause
  exit /b 5
)

if not exist "%PS1%" (
  rem  Only this one file was downloaded: fetch the installer script too, of the version that was asked for.
  set "PS1=%TEMP%\chatforge-installer\Install-ChatForge.ps1"
  if not exist "%TEMP%\chatforge-installer" mkdir "%TEMP%\chatforge-installer"
  echo Downloading the ChatForge installer script ...
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri ('https://raw.githubusercontent.com/LaserLloyd/ChatForge/' + $env:REF + '/deploy/windows/Install-ChatForge.ps1') -OutFile (Join-Path $env:TEMP 'chatforge-installer\Install-ChatForge.ps1')"
  if errorlevel 1 (
    echo.
    echo Could not download the installer script. Check the internet connection and try again.
    if "%QUIET%"=="0" pause
    exit /b 1
  )
)

if not defined SRC goto nosource
if "%SRC:~-1%"=="\" set "SRC=%SRC%."
:nosource
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PS1%" -SourceDir "%SRC%" -InstallDir "%DIR%" -Ref "%REF%"%PSARGS%
set "RC=%ERRORLEVEL%"
echo.
if not "%RC%"=="0" echo The installer stopped with an error ^(code %RC%^). The messages above say why.
if "%QUIET%"=="0" pause
exit /b %RC%
