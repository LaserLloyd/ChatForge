@echo off
setlocal EnableExtensions
title ChatForge - start at login

REM Adapted from StudioForge launchers/StudioForge Autostart.bat (MIT, LaserLloyd)
REM These launchers live in <repo>\launchers\; everything they need is one
REM level up. Resolve that once, as an absolute path, and work from there.
for %%I in ("%~dp0..") do set "REPO=%%~fI"
cd /d "%REPO%"

set "PY=%REPO%\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo.
  echo   The virtual environment is missing:
  echo     %PY%
  echo.
  echo   Double-click "Install ChatForge" in the main folder to set the app up.
  echo   (Developers: uv sync --extra dev)
  echo.
  pause
  exit /b 1
)

echo.
echo   ChatForge - start at login
echo   ========================
echo.
"%PY%" -m chatforge autostart status
echo.
echo   [1] Enable  - start ChatForge hidden in the notification area at login
echo   [2] Disable - stop starting automatically
echo   [3] Cancel
echo.
set /p "CHOICE=Choose 1-3: "

if "%CHOICE%"=="1" goto :enable
if "%CHOICE%"=="2" goto :disable
goto :done

:enable
"%PY%" -m chatforge autostart enable
goto :done

:disable
"%PY%" -m chatforge autostart disable
goto :done

:done
echo.
REM Enabling writes a small hidden-launch script (ChatForge.vbs in AppData\Local\ChatForge)
REM and registers a per-user Task Scheduler task, "ChatForge", that runs it at sign-in
REM (the Startup folder is the fallback if Task Scheduler refuses). It needs no
REM administrator rights, and option 2 removes the task and the script again.
"%PY%" -m chatforge autostart status
echo.
pause
exit /b 0
