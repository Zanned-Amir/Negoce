@echo off
rem Negoce - update an existing installation (run on the CLIENT PC).
rem Double-click this file, or: update-client.bat "C:\path\to\Negoce"
setlocal
cd /d "%~dp0"
if "%~1"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-client.ps1"
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-client.ps1" -AppDir "%~1"
)
echo.
pause
