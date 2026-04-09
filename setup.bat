@echo off
title DevLauncher - Setup
color 0A
echo.
echo  ==========================================
echo   DevLauncher Setup
echo   Run this ONCE before using start.bat
echo  ==========================================
echo.

cd /d "%~dp0"

:: -- Check Node.js ------------------------------------------------
echo  [CHECK] Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
  echo  [ERROR] Node.js not found. Install from https://nodejs.org
  pause & exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo  [OK] Node.js %%v

:: -- Check npm ----------------------------------------------------
echo  [CHECK] npm...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
  echo  [ERROR] npm not found.
  pause & exit /b 1
)
for /f "tokens=*" %%v in ('npm --version') do echo  [OK] npm %%v

:: -- Check Docker -------------------------------------------------
echo  [CHECK] Docker...
docker --version >nul 2>&1
if %errorlevel% neq 0 (
  echo  [WARN] Docker not found. Infrastructure (Postgres/Redis/MinIO) will not start.
  echo         Install Docker Desktop from https://www.docker.com
) else (
  for /f "tokens=*" %%v in ('docker --version') do echo  [OK] %%v
)

:: -- Check docker-compose ----------------------------------------
echo  [CHECK] docker-compose...
docker-compose --version >nul 2>&1
if %errorlevel% neq 0 (
  docker compose version >nul 2>&1
  if %errorlevel% neq 0 (
    echo  [WARN] docker-compose not found.
  ) else (
    echo  [OK] docker compose (plugin)
  )
) else (
  for /f "tokens=*" %%v in ('docker-compose --version') do echo  [OK] %%v
)

echo.
echo  ==========================================
echo   Installing dependencies
echo  ==========================================
echo.

:: -- Bridge dependencies -----------------------------------------
echo  [1/3] Bridge (express, cors)...
call npm install --prefix . express cors
if %errorlevel% neq 0 (
  echo  [ERROR] Failed to install bridge dependencies.
  pause & exit /b 1
)
echo  [OK] Bridge dependencies installed.
echo.

:: -- Backend dependencies ----------------------------------------
if exist "backend\package.json" (
  echo  [2/3] Backend dependencies...
  pushd backend
  call npm install
  if %errorlevel% neq 0 (
    popd
    echo  [ERROR] Failed to install backend dependencies.
    pause & exit /b 1
  )
  popd
  echo  [OK] Backend dependencies installed.
) else (
  echo  [WARN] [2/3] backend\package.json not found - skipped.
)
echo.

:: -- Frontend dependencies ---------------------------------------
if exist "frontend\package.json" (
  echo  [3/3] Frontend dependencies...
  pushd frontend
  call npm install
  if %errorlevel% neq 0 (
    popd
    echo  [ERROR] Failed to install frontend dependencies.
    pause & exit /b 1
  )
  popd
  echo  [OK] Frontend dependencies installed.
) else (
  echo  [WARN] [3/3] frontend\package.json not found - skipped.
)
echo.

:: -- docker-compose file check -----------------------------------
if exist "backend\docker-compose.yml" (
  echo  [OK] backend\docker-compose.yml found.
) else (
  echo  [WARN] backend\docker-compose.yml not found - infrastructure will not start.
)

echo.
echo  ==========================================
echo   Setup complete!
echo   Run start.bat to launch the app.
echo  ==========================================
echo.
pause
exit /b 0
