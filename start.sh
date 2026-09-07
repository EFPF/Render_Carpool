#!/bin/bash
# CarPool Manager - Avvio locale
set -e

echo "🚗 CarPool Manager — Avvio"
echo "================================"

# ── Backend ──────────────────────────────────────────────────────────────────
echo ""
echo "📦 Installazione dipendenze Python..."
cd "$(dirname "$0")/backend"

if ! command -v python3 &>/dev/null; then
  echo "❌ Python 3 non trovato. Installa Python 3.10+ da https://python.org"
  exit 1
fi

python3 -m venv .venv 2>/dev/null || true
source .venv/bin/activate
pip install -r requirements.txt -q

echo "🐍 Avvio backend FastAPI su http://localhost:8000 ..."
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

# ── Frontend ─────────────────────────────────────────────────────────────────
echo ""
echo "📦 Installazione dipendenze Node.js..."
cd "$(dirname "$0")/frontend"

if ! command -v node &>/dev/null; then
  echo "❌ Node.js non trovato. Installa Node.js 18+ da https://nodejs.org"
  kill $BACKEND_PID
  exit 1
fi

# Use pnpm if available, otherwise npm
if command -v pnpm &>/dev/null; then
  pnpm install
else
  npm install
fi

echo ""
echo "⚛️  Avvio frontend Next.js su http://localhost:3000 ..."
npm run dev &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

# ── Info ─────────────────────────────────────────────────────────────────────
echo ""
echo "================================"
echo "✅ Tutto avviato!"
echo ""
echo "   🌐 App:     http://localhost:3000"
echo "   📚 API docs: http://localhost:8000/docs"
echo ""
echo "   Account demo:"
echo "   admin@carpool.it  / admin1234"
echo "   anna@example.com  / demo1234"
echo "   marco@example.com / demo1234"
echo ""
echo "   Premi Ctrl+C per fermare tutto"
echo "================================"

# Cleanup on exit
trap "echo ''; echo 'Arresto...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
