@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3 -m venv .venv
  if errorlevel 1 goto fail
)
".venv\Scripts\python.exe" bootstrap.py
if errorlevel 1 goto fail
exit /b 0
:fail
echo Kurulum veya calistirma basarisiz / Installation or startup failed.
echo Check Python and dependency installation messages.
pause
exit /b 1
