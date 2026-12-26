@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "OPEN_BROWSER=1"
set "WITH_NGROK=0"
set "OPEN_URL="
set "STOP_FLAG=%TEMP%\flower_shop_stop.flag"
set "NGROK_PID_FILE=%TEMP%\flower_shop_ngrok.pid"
set "WSL_KEEPALIVE_PID_FILE=%TEMP%\flower_shop_wsl_keepalive.pid"
set "EXIT_CODE=0"
set "LOCK_ACTIVE=0"

:parse_args
if "%~1"=="" goto :args_done
if /I "%~1"=="--no-browser" set "OPEN_BROWSER=0"
if /I "%~1"=="--with-ngrok" set "WITH_NGROK=1"
if /I "%~1"=="--cloudflare" (
  set "WITH_NGROK=1"
  set "OPEN_URL=https://huadianglxt.yangdev.qzz.io/"
)
shift
goto :parse_args
:args_done

if "%WITH_NGROK%"=="1" (
  title FlowerShop Start + ngrok
  set "FLOWER_LOCK_FILE=%TEMP%\flower_shop_start_ngrok.lock"
) else (
  title FlowerShop Start
  set "FLOWER_LOCK_FILE=%TEMP%\flower_shop_start_local.lock"
)

if not exist "%FLOWER_LOCK_FILE%" goto :lock_checked
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $n=(Get-Content -LiteralPath $env:FLOWER_LOCK_FILE -TotalCount 1); if ($n -match '^\d+$') { $ci=Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$n); if ($ci -and $ci.Name -eq 'powershell.exe' -and $ci.CommandLine -like '*flower_shop_stop.flag*') { exit 0 } }; exit 1"
if not errorlevel 1 set "LOCK_ACTIVE=1"
:lock_checked
if "%LOCK_ACTIVE%"=="1" goto :duplicate_running

if exist "%STOP_FLAG%" del /q "%STOP_FLAG%" >nul 2>&1

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $pidFile=Join-Path $env:TEMP 'flower_shop_wsl_keepalive.pid'; $marker='sleep 3153600000'; $existing=$false; if (Test-Path -LiteralPath $pidFile) { $n=(Get-Content -LiteralPath $pidFile -TotalCount 1); if ($n -match '^\d+$') { $ci=Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$n); if ($ci -and $ci.Name -eq 'wsl.exe' -and $ci.CommandLine -like ('*' + $marker + '*')) { $existing=$true } } }; if (-not $existing) { Remove-Item -LiteralPath $pidFile -Force; $p=Start-Process -FilePath 'wsl.exe' -ArgumentList '-d','Ubuntu','--','sleep','3153600000' -NoNewWindow -PassThru; if (-not $p) { exit 1 }; Start-Sleep -Milliseconds 300; if ($p.HasExited) { exit 1 }; Set-Content -LiteralPath $pidFile -Value $p.Id -Encoding Ascii; if (-not (Test-Path -LiteralPath $pidFile)) { exit 1 } }; exit 0"
if errorlevel 1 (
  echo.
  echo [ERROR] Failed to keep the WSL session alive. See messages above.
  set "EXIT_CODE=1"
  goto :wait_stop
)

wsl.exe -d Ubuntu -- bash /mnt/d/wenjian/biyesheji/dm-opencode-end/bushu/start.sh
if not errorlevel 1 goto :start_ok

echo.
echo [ERROR] Start failed. See messages above.
echo Run stop.bat to close this window, or close the window manually.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $pidFile=Join-Path $env:TEMP 'flower_shop_wsl_keepalive.pid'; $marker='sleep 3153600000'; if (Test-Path -LiteralPath $pidFile) { $n=(Get-Content -LiteralPath $pidFile -TotalCount 1); if ($n -match '^\d+$') { $ci=Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$n); if ($ci -and $ci.Name -eq 'wsl.exe' -and $ci.CommandLine -like ('*' + $marker + '*')) { & taskkill.exe /PID ([int]$n) /T /F | Out-Null } }; Remove-Item -LiteralPath $pidFile -Force }"
set "EXIT_CODE=1"
goto :wait_stop

:start_ok
echo.
if "%WITH_NGROK%"=="1" goto :launch_ngrok

if "%OPEN_BROWSER%"=="1" start "" "http://localhost"
echo Window will stay open. Run stop.bat to stop services and close this window.
goto :wait_stop

:launch_ngrok
echo ngrok URL: https://antidote-tingling-coherent.ngrok-free.dev
echo Starting ngrok: ngrok http 80 --url https://antidote-tingling-coherent.ngrok-free.dev
if defined OPEN_URL echo Open URL: %OPEN_URL%
echo Window will stay open. Run stop.bat to stop services, stop ngrok and close this window.
set "FLOWER_SHOP_OPEN_BROWSER=%OPEN_BROWSER%"
set "FLOWER_SHOP_OPEN_URL=%OPEN_URL%"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $flag=Join-Path $env:TEMP 'flower_shop_stop.flag'; $pidFile=Join-Path $env:TEMP 'flower_shop_ngrok.pid'; $target='https://antidote-tingling-coherent.ngrok-free.dev'; $existing=$false; if (Test-Path -LiteralPath $pidFile) { $old=(Get-Content -LiteralPath $pidFile -TotalCount 1); if ($old -match '^\d+$') { $gp=Get-Process -Id ([int]$old); if ($gp -and $gp.ProcessName -eq 'ngrok') { $existing=$true } } }; if (-not $existing) { try { $t=Invoke-RestMethod -Uri 'http://127.0.0.1:4040/api/tunnels' -TimeoutSec 1; if (@($t.tunnels | Where-Object { $_.public_url -eq $target }).Count -gt 0) { $existing=$true } } catch {} }; if ($existing) { Write-Host '[INFO] ngrok endpoint is already online.'; if ($env:FLOWER_SHOP_OPEN_BROWSER -eq '1') { $open=if ($env:FLOWER_SHOP_OPEN_URL) { $env:FLOWER_SHOP_OPEN_URL } else { $target + '/' }; Start-Process $open }; exit 2 }; Remove-Item -LiteralPath $pidFile -Force; $p=Start-Process -FilePath 'ngrok' -ArgumentList 'http','80','--url',$target,'--log','stdout' -NoNewWindow -PassThru; if (-not $p) { Write-Host '[ERROR] Failed to start ngrok.'; exit 1 }; Set-Content -LiteralPath $pidFile -Value $p.Id -Encoding Ascii; if ($env:FLOWER_LOCK_FILE) { Set-Content -LiteralPath $env:FLOWER_LOCK_FILE -Value $PID -Encoding Ascii }; if ($env:FLOWER_SHOP_OPEN_BROWSER -eq '1') { $deadline=(Get-Date).AddSeconds(30); while ((-not (Test-Path -LiteralPath $flag)) -and (-not $p.HasExited) -and ((Get-Date) -lt $deadline)) { $ready=$false; try { $t=Invoke-RestMethod -Uri 'http://127.0.0.1:4040/api/tunnels' -TimeoutSec 1; $ready=(@($t.tunnels | Where-Object { $_.public_url -eq $target }).Count -gt 0) } catch {}; if ($ready) { $open=if ($env:FLOWER_SHOP_OPEN_URL) { $env:FLOWER_SHOP_OPEN_URL } else { $target + '/' }; Start-Process $open; break }; Start-Sleep -Milliseconds 500 } }; while (-not (Test-Path -LiteralPath $flag) -and -not $p.HasExited) { Start-Sleep -Milliseconds 500 }; if (-not $p.HasExited) { & taskkill.exe /PID $p.Id /T /F | Out-Null }; $failed=((-not (Test-Path -LiteralPath $flag)) -and $p.HasExited -and ($p.ExitCode -ne 0)); Remove-Item -LiteralPath $pidFile -Force; if ($env:FLOWER_LOCK_FILE) { Remove-Item -LiteralPath $env:FLOWER_LOCK_FILE -Force }; if ($failed) { exit 1 }; exit 0"
set "PS_RC=%ERRORLEVEL%"
if exist "%STOP_FLAG%" goto :stopped
if "%PS_RC%"=="2" (
  echo.
  echo [INFO] ngrok is already running. This duplicate window will close.
  ping -n 4 127.0.0.1 >nul
  exit /b 0
)
if not "%PS_RC%"=="0" (
  echo [ERROR] ngrok failed to start. See messages above.
  echo Window stays open. Run stop.bat to close it.
  goto :wait_stop
)
echo ngrok has exited. Window stays open; run stop.bat to close it.
goto :wait_stop

:wait_stop
if exist "%STOP_FLAG%" goto :stopped
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; $lock=$env:FLOWER_LOCK_FILE; if ($lock) { Set-Content -LiteralPath $lock -Value $PID -Encoding Ascii }; $flag=Join-Path $env:TEMP 'flower_shop_stop.flag'; while (-not (Test-Path -LiteralPath $flag)) { Start-Sleep -Milliseconds 500 }; Remove-Item -LiteralPath $lock -Force"
goto :stopped

:duplicate_running
echo.
if "%WITH_NGROK%"=="1" (
  echo [INFO] FlowerShop start + ngrok is already running.
  if "%OPEN_BROWSER%"=="1" (
    if defined OPEN_URL (
      start "" "%OPEN_URL%"
    ) else (
      start "" "https://antidote-tingling-coherent.ngrok-free.dev/"
    )
  )
) else (
  echo [INFO] FlowerShop is already running.
  if "%OPEN_BROWSER%"=="1" start "" "http://localhost"
)
echo This duplicate window will close automatically. Use stop.bat to close the running instance.
ping -n 4 127.0.0.1 >nul
exit /b 0

:stopped
exit /b %EXIT_CODE%
