@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================
echo   NeuroHome Full-Stack Launcher
echo ============================================

where python >nul 2>&1 || (echo [ERROR] Python not found & pause & exit /b 1)
where node >nul 2>&1 || (echo [ERROR] Node.js not found & pause & exit /b 1)

netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [ERROR] Port 8000 is already in use. Stop existing backend first.
    pause
    exit /b 1
)

netstat -ano | findstr ":5173 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [ERROR] Port 5173 is already in use. Stop existing frontend first.
    pause
    exit /b 1
)

echo Starting Backend (http://127.0.0.1:8000)...
start "NeuroHome Backend" cmd /k "call "%~dp0run_backend.bat""

echo Waiting for Backend to listen on port 8000...
set /a WAIT_COUNT=0
:wait_backend
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 goto backend_ready
set /a WAIT_COUNT+=1
if %WAIT_COUNT% GEQ 25 (
    echo [WARNING] Backend took longer than 25s to open port 8000. Starting Frontend anyway...
    goto backend_ready
)
timeout /t 1 /nobreak >nul
goto wait_backend

:backend_ready
echo Starting Frontend (http://127.0.0.1:5173)...
start "NeuroHome Frontend" cmd /k "call "%~dp0run_frontend.bat""

echo.
echo Frontend: http://127.0.0.1:5173 (or http://localhost:5173)
echo Backend:  http://127.0.0.1:8000
echo API Docs: http://127.0.0.1:8000/docs
echo.
echo Both windows launched. Close those windows to stop the servers.
