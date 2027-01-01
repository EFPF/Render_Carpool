@echo off
setlocal
echo CarPool Manager - Avvio Windows
echo ================================

:: Backend
echo.
echo Setup backend Python...
cd /d "%~dp0backend"

where python >nul 2>&1
if errorlevel 1 (
    where py >nul 2>&1
    if errorlevel 1 (
        echo Python 3 non trovato. Installa Python 3.10 o superiore.
        pause
        exit /b 1
    )
    py -3 -m venv .venv
) else (
    python -m venv .venv
)

if not exist ".venv\Scripts\python.exe" (
    echo Impossibile creare l'ambiente virtuale Python.
    pause
    exit /b 1
)

".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo Installazione delle dipendenze backend fallita.
    pause
    exit /b 1
)

echo Avvio backend su http://localhost:8000
start "CarPool Backend" /D "%~dp0backend" cmd /k ""%~dp0backend\.venv\Scripts\python.exe" -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

:: Frontend
echo.
echo Setup frontend Node.js...
cd /d "%~dp0frontend"

where node >nul 2>&1
if errorlevel 1 (
    echo Node.js non trovato. Installa Node.js 18 o superiore.
    pause
    exit /b 1
)

where pnpm.cmd >nul 2>&1
if errorlevel 1 (
    call npm.cmd install
) else (
    call pnpm.cmd install
)
if errorlevel 1 (
    echo Installazione delle dipendenze frontend fallita.
    pause
    exit /b 1
)

echo Avvio frontend su http://localhost:3000
start "CarPool Frontend" /D "%~dp0frontend" cmd /k "npm.cmd run dev"

echo Attendo che il frontend sia pronto...
powershell.exe -NoProfile -Command "$deadline = (Get-Date).AddSeconds(90); do { try { $response = Invoke-WebRequest -Uri 'http://127.0.0.1:3000' -UseBasicParsing -TimeoutSec 2; if ($response.StatusCode -eq 200) { Start-Process 'http://localhost:3000'; exit 0 } } catch { }; Start-Sleep -Seconds 1 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
    echo Il frontend non risponde su http://localhost:3000.
    echo Controlla la finestra CarPool Frontend per i dettagli.
    pause
    exit /b 1
)

echo.
echo ================================
echo Avvio completato!
echo.
echo    App:      http://localhost:3000
echo    API docs: http://localhost:8000/docs
echo.
echo    Account demo:
echo    admin@carpool.it  / admin1234
echo    anna@example.com  / demo1234
echo ================================
pause
