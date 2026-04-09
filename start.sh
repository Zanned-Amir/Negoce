#!/bin/bash
cd "$(dirname "$0")"
echo ""
echo "  =========================================="
echo "   DevLauncher — Starting..."
echo "  =========================================="
echo ""
echo "  [1/2] Installing bridge dependencies..."
npm install --prefix . express cors > /dev/null 2>&1
echo "  [2/2] Starting bridge server..."
echo ""
echo "  Browser will open at http://localhost:9999"
echo ""
node bridge.js