@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "STOP_FLAG=%TEMP%\flower_shop_stop.flag"
set "NGROK_PID_FILE=%TEMP%\flower_shop_ngrok.pid"
set "WSL_KEEPALIVE_PID_FILE=%TEMP%\flower_shop_wsl_keepalive.pid"

wsl.exe -d Ubuntu -- bash /mnt/d/wenjian/biyesheji/dm-opencode-end/bushu/stop.sh %*
if errorlevel 1 (
  echo.
  echo [ERROR] Stop failed. See messages above.
  pause
  exit /b 1
)

echo.
echo Stopping ngrok and closing startup windows...
> "%STOP_FLAG%" echo stop

if exist "%NGROK_PID_FILE%" powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $pidFile=Join-Path $env:TEMP 'flower_shop_ngrok.pid'; $n=(Get-Content -LiteralPath $pidFile -TotalCount 1); if ($n -match '^\d+$') { $gp=Get-Process -Id ([int]$n); if ($gp -and $gp.ProcessName -eq 'ngrok') { & taskkill.exe /PID ([int]$n) /T /F | Out-Null } }"

if exist "%WSL_KEEPALIVE_PID_FILE%" powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $pidFile=Join-Path $env:TEMP 'flower_shop_wsl_keepalive.pid'; $marker='sleep 3153600000'; $n=(Get-Content -LiteralPath $pidFile -TotalCount 1); if ($n -match '^\d+$') { $ci=Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$n); if ($ci -and $ci.Name -eq 'wsl.exe' -and $ci.CommandLine -like ('*' + $marker + '*')) { & taskkill.exe /PID ([int]$n) /T /F | Out-Null } }"

ping -n 5 127.0.0.1 >nul
del /q "%STOP_FLAG%" >nul 2>&1
del /q "%NGROK_PID_FILE%" >nul 2>&1
del /q "%WSL_KEEPALIVE_PID_FILE%" >nul 2>&1
del /q "%TEMP%\flower_shop_start_local.lock" >nul 2>&1
del /q "%TEMP%\flower_shop_start_ngrok.lock" >nul 2>&1
exit /b 0
