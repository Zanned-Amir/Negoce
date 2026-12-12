@echo off
rem Negoce - update the application (run on the CLIENT PC).
rem Double-click this file (or the "Mettre a jour Negoce" desktop shortcut).
rem From the project folder it does: git pull + build + restart, all in one.
rem
rem Everything is inside one ( ... ) block on purpose: cmd reads a .bat file
rem line by line while it runs, and "git pull" may replace this very file.
rem A block is read completely before it starts, so the update stays safe.
(
  setlocal
  cd /d "%~dp0"
  if "%~1"=="" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-client.ps1"
  ) else (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-client.ps1" -AppDir "%~1"
  )
  echo.
  pause
  exit /b
)
