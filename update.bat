@echo off
title DevLauncher Update
cd /d "%~dp0"
echo.
echo  [1/5] Preparing services...
docker compose -f backend/docker-compose.yml up -d postgres redis minio

echo  [2/5] Ensuring Postgres is ready for backup...
docker compose -f backend/docker-compose.yml up -d postgres
timeout /t 5 /nobreak >nul

echo  [3/5] Backing up database...
if not exist backups mkdir backups
for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value') do set dt=%%I
set dt=%dt:~0,8%_%dt:~8,6%
docker compose -f backend/docker-compose.yml exec -T postgres ^
  pg_dump -U postgres appdb > backups\backup_%dt%.sql
echo  Backup saved to backups\backup_%dt%.sql

echo  [4/5] Installing deps ^& running migrations...
cd backend
call npm install
call npm run build
call npm run migration:run
cd ..
cd frontend && call npm install && cd ..

echo  [5/5] Refreshing infrastructure services...
docker compose -f backend/docker-compose.yml up -d postgres redis minio

echo.
echo  Done! Run start.bat to launch.
pause