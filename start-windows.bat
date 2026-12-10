@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3 -m venv .venv
  if errorlevel 1 goto fail
)
if not exist ".venv\moldstudio-deps-ok" (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto fail
  type nul > ".venv\moldstudio-deps-ok"
)
".venv\Scripts\python.exe" app.py
if errorlevel 1 goto fail
exit /b 0
:fail
echo Kurulum veya calistirma basarisiz. Python kurulumunu ve hata mesajini kontrol edin.
pause
exit /b 1
