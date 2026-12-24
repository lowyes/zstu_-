@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv
  if errorlevel 1 goto error
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto error
".venv\Scripts\python.exe" -m pip check
if errorlevel 1 goto error
echo Environment ready. Use SetKeys.cmd to configure your credentials.
exit /b 0
:error
echo Check Python 3.10 or above, and check your network.
pause
exit /b 1
