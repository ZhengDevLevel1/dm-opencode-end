@echo off
chcp 65001 >nul
cd /d "%~dp0"

wsl.exe -d Ubuntu -- bash /mnt/d/wenjian/biyesheji/dm-opencode-end/bushu/stop.sh %*
if errorlevel 1 (
  echo.
  echo [ERROR] Stop failed. See messages above.
  pause
  exit /b 1
)

echo.
ping -n 6 127.0.0.1 >nul
exit /b 0
