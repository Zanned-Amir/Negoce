@echo off
title DevLauncher
echo.
echo  ==========================================
echo   DevLauncher — Starting...
echo  ==========================================
echo.
cd /d "%~dp0"
echo  [1/2] Installing bridge dependencies...
call npm install --prefix . express cors >nul 2>&1
echo  [2/2] Starting bridge server...
echo.
echo  Browser will open automatically at http://localhost:9999
echo.
node bridge.js
pause 