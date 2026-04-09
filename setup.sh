#!/bin/bash
set -e
cd "$(dirname "$0")"

RED='\033[0;31m'
GRN='\033[0;32m'
YLW='\033[0;33m'
NC='\033[0m'

ok()   { echo -e "  ${GRN}[OK]${NC}    $1"; }
warn() { echo -e "  ${YLW}[WARN]${NC}  $1"; }
err()  { echo -e "  ${RED}[ERROR]${NC} $1"; }
info() { echo -e "  [...]   $1"; }

echo ""
echo "  =========================================="
echo "   DevLauncher Setup"
echo "   Run this ONCE before using start.sh"
echo "  =========================================="
echo ""

# ── Check Node.js ──────────────────────────────────────────────
info "Checking Node.js..."
if command -v node &>/dev/null; then
  ok "Node.js $(node --version)"
else
  err "Node.js not found. Install from https://nodejs.org"
  exit 1
fi

# ── Check npm ──────────────────────────────────────────────────
if command -v npm &>/dev/null; then
  ok "npm $(npm --version)"
else
  err "npm not found."
  exit 1
fi

# ── Check Docker ───────────────────────────────────────────────
if command -v docker &>/dev/null; then
  ok "$(docker --version)"
else
  warn "Docker not found. Infrastructure will not start."
  warn "Install from https://www.docker.com"
fi

# ── Check docker-compose ───────────────────────────────────────
if command -v docker-compose &>/dev/null; then
  ok "$(docker-compose --version)"
elif docker compose version &>/dev/null 2>&1; then
  ok "docker compose (plugin)"
else
  warn "docker-compose not found."
fi

echo ""
echo "  =========================================="
echo "   Installing dependencies"
echo "  =========================================="
echo ""

# ── Bridge ─────────────────────────────────────────────────────
info "[1/3] Installing bridge dependencies..."
npm install --prefix . express cors
ok "Bridge dependencies installed."
echo ""

# ── Backend ────────────────────────────────────────────────────
if [ -f "backend/package.json" ]; then
  info "[2/3] Installing backend dependencies..."
  cd backend && npm install && cd ..
  ok "Backend dependencies installed."
else
  warn "[2/3] backend/package.json not found — skipped."
fi
echo ""

# ── Frontend ───────────────────────────────────────────────────
if [ -f "frontend/package.json" ]; then
  info "[3/3] Installing frontend dependencies..."
  cd frontend && npm install && cd ..
  ok "Frontend dependencies installed."
else
  warn "[3/3] frontend/package.json not found — skipped."
fi
echo ""

# ── docker-compose check ───────────────────────────────────────
if [ -f "backend/docker-compose.yml" ]; then
  ok "backend/docker-compose.yml found."
else
  warn "backend/docker-compose.yml not found — infrastructure will not start."
fi

echo ""
echo "  =========================================="
echo "   Setup complete!"
echo "   Run ./start.sh to launch the app."
echo "  =========================================="
echo ""