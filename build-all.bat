@echo off
setlocal

echo [1/3] Building backend...
cd /d "%~dp0backend" || goto :fail
call npm run build || goto :fail

echo [2/3] Building frontend...
cd /d "%~dp0frontend" || goto :fail
call npm run build || goto :fail

echo [3/3] Build completed successfully.
echo You can now run: npm run launcher
exit /b 0

:fail
echo Build failed. Please check the errors above.
exit /b 1
