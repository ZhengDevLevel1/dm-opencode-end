@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "OPEN_BROWSER=1"
if /I "%~1"=="--no-browser" set "OPEN_BROWSER=0"

wsl.exe -d Ubuntu -- bash /mnt/d/wenjian/biyesheji/dm-opencode-end/bushu/start.sh
if errorlevel 1 (
  echo.
  echo [ERROR] Start failed. See messages above.
  pause
  exit /b 1
)

if "%OPEN_BROWSER%"=="1" start "" "http://localhost"

echo.
ping -n 6 127.0.0.1 >nul
exit /b 0
