@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
set "PYTHONPATH=%~dp0"

echo ============================================
echo   NeuroHome Backend Launcher (FastAPI)
echo ============================================
echo Project Root: %CD%

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not found in PATH.
    pause
    exit /b 1
)

python -c "import fastapi, uvicorn, scipy, sklearn, pandas, h5py, numpy"
if errorlevel 1 (
    echo [ERROR] Missing required Python packages. Install with:
    echo   pip install -r backend\requirements.txt
    pause
    exit /b 1
)

netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [WARNING] Port 8000 is already in use! Close the conflicting process or change PORT.
    pause
    exit /b 1
)

echo Starting NeuroHome Backend at http://127.0.0.1:8000 (Docs: http://127.0.0.1:8000/docs)
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
if errorlevel 1 (
    echo.
    echo [ERROR] Backend server stopped with an error.
    pause
)
