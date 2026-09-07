@echo off
echo 🚗 CarPool Manager — Avvio Windows
echo ================================

:: ── Backend ──────────────────────────────────────────────────────────────────
echo.
echo 📦 Setup backend Python...
cd /d "%~dp0backend"

python -m venv .venv 2>nul
call .venv\Scripts\activate.bat
pip install -r requirements.txt -q

echo 🐍 Avvio backend su http://localhost:8000
start "CarPool Backend" cmd /k "call .venv\Scripts\activate.bat && uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

:: ── Frontend ─────────────────────────────────────────────────────────────────
echo.
echo 📦 Setup frontend Node.js...
cd /d "%~dp0frontend"

where pnpm >nul 2>&1 && (
    pnpm install
) || (
    npm install
)

echo ⚛️  Avvio frontend su http://localhost:3000
start "CarPool Frontend" cmd /k "npm run dev"

echo.
echo ================================
echo ✅ Avvio completato!
echo.
echo    App:      http://localhost:3000
echo    API docs: http://localhost:8000/docs
echo.
echo    Account demo:
echo    admin@carpool.it  / admin1234
echo    anna@example.com  / demo1234
echo ================================
pause
