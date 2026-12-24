@echo off
setlocal
cd /d "%~dp0"
set "PY=..\..\work\.venv3\Scripts\python.exe"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
if not exist "%PY%" (
  call Setup.cmd
  if errorlevel 1 exit /b 1
  set "PY=.venv\Scripts\python.exe"
)
"%PY%" -B -X utf8 app.py --open
if errorlevel 1 pause
