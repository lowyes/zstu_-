@echo off
setlocal
cd /d "%~dp0"
set "PY=..\..\work\.venv\Scripts\python.exe"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
if not exist "%PY%" set "PY=python"
choice /c 12 /m "1 PaddleOCR, 2 AI STORE"
if errorlevel 2 (
  "%PY%" -B -X utf8 keys.py
) else (
  "%PY%" -B -X utf8 keys.py ocr
)
pause
