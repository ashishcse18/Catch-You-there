@echo off
setlocal
cd /d "%~dp0mobile"
where.exe node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Install Node.js 22 or 24, then try again.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo Build the demo first. See the README for instructions.
  pause
  exit /b 1
)
echo LiveTrack demo at http://127.0.0.1:8087
echo Leave this window open while using the preview.
node preview.cjs --open
if errorlevel 1 pause
