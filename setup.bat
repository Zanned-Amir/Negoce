@echo off
setlocal

echo [1/4] Installing root dependencies...
cd /d "%~dp0" || goto :fail
call npm install || goto :fail

echo [2/4] Installing backend dependencies...
cd /d "%~dp0backend" || goto :fail
call npm install || goto :fail

echo [3/4] Installing frontend dependencies...
cd /d "%~dp0frontend" || goto :fail
call npm install || goto :fail

echo [4/4] Seeding backend database...
cd /d "%~dp0backend" || goto :fail
call npm run seed || goto :fail

echo Setup completed successfully.
echo Next steps:
echo   1) Run build-all.bat
echo   2) Run npm run launcher
exit /b 0

:fail
echo Setup failed. Please check the errors above.
exit /b 1
