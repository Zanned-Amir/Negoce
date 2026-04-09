#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "  [1/5] Preparing services..."
docker compose -f backend/docker-compose.yml up -d postgres redis minio

echo "  [2/5] Ensuring Postgres is ready for backup..."
docker compose -f backend/docker-compose.yml up -d postgres
sleep 5

echo "  [3/5] Backing up database..."
mkdir -p backups
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
docker compose -f backend/docker-compose.yml exec -T postgres \
  pg_dump -U postgres appdb > "backups/backup_${TIMESTAMP}.sql"
echo "  Saved: backups/backup_${TIMESTAMP}.sql"

echo "  [4/5] Installing deps & running migrations..."
cd backend && npm install && npm run build && npm run migration:run && cd ..
cd frontend && npm install && cd ..

echo "  [5/5] Refreshing infrastructure services..."
docker compose -f backend/docker-compose.yml up -d postgres redis minio

echo ""
echo "  Done! Run ./start.sh to launch."