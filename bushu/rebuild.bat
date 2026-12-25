@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "BUSHU=%~dp0"
for %%I in ("%~dp0..") do set "ROOT=%%~fI"
set "BUILD_FRONTEND=0"
set "BUILD_BACKEND=0"
set "BUILD_AI=0"
set "NO_PAUSE=0"

:parse_args
if "%~1"=="" goto :args_done
if /I "%~1"=="all" (
  set "BUILD_FRONTEND=1"
  set "BUILD_BACKEND=1"
  set "BUILD_AI=1"
)
if /I "%~1"=="frontend" set "BUILD_FRONTEND=1"
if /I "%~1"=="backend" set "BUILD_BACKEND=1"
if /I "%~1"=="ai" set "BUILD_AI=1"
if /I "%~1"=="--no-pause" set "NO_PAUSE=1"
if /I "%~1"=="--help" goto :usage
if /I "%~1"=="-h" goto :usage
shift
goto :parse_args

:args_done
if "%BUILD_FRONTEND%%BUILD_BACKEND%%BUILD_AI%"=="000" (
  set "BUILD_FRONTEND=1"
  set "BUILD_BACKEND=1"
  set "BUILD_AI=1"
)

echo ============================================================
echo FlowerShop rebuild
echo ============================================================

if "%BUILD_FRONTEND%"=="0" goto :after_frontend
echo.
echo [1] Building frontend...
pushd "%ROOT%\frontend"
call npm run build
if errorlevel 1 goto :fail
popd
echo     Syncing frontend dist...
robocopy "%ROOT%\frontend\dist" "%BUSHU%frontend\dist" /MIR /NFL /NDL /NJH /NJS /NC /NS /NP >nul
if errorlevel 8 goto :fail
echo     Syncing Cloudflare dist...
python "%BUSHU%sync-cloudflare-dist.py" "%ROOT%"
if errorlevel 1 goto :fail
:after_frontend

if "%BUILD_BACKEND%"=="0" goto :after_backend
echo.
echo [2] Building backend...
pushd "%ROOT%\backend"
call mvn -B -ntp clean package -DskipTests
if errorlevel 1 goto :fail
popd
echo     Copying backend jar...
copy /Y "%ROOT%\backend\target\flower-shop-backend-1.0.0.jar" "%BUSHU%backend\app.jar" >nul
if errorlevel 1 goto :fail
:after_backend

if "%BUILD_AI%"=="0" goto :after_ai
echo.
echo [3] Building ai-service...
pushd "%ROOT%\ai-service"
call mvn -B -ntp clean package -DskipTests
if errorlevel 1 goto :fail
popd
echo     Copying ai-service jar...
copy /Y "%ROOT%\ai-service\target\flower-ai-service-1.0.0.jar" "%BUSHU%ai-service\app.jar" >nul
if errorlevel 1 goto :fail
:after_ai

echo.
echo [4] Rebuilding images and restarting services...
wsl.exe -d Ubuntu -- bash /mnt/d/wenjian/biyesheji/dm-opencode-end/bushu/start.sh --build
if errorlevel 1 goto :fail

echo.
echo [OK] Rebuild complete. Services have been restarted.
if "%NO_PAUSE%"=="1" exit /b 0
echo Press any key to close this window...
pause >nul
exit /b 0

:fail
echo.
echo [ERROR] Rebuild failed. See messages above.
cd /d "%BUSHU%"
if "%NO_PAUSE%"=="1" exit /b 1
pause
exit /b 1

:usage
echo Usage: rebuild.bat [all^|frontend^|backend^|ai] [--no-pause]
echo   no arguments = rebuild frontend + backend + ai and restart services
echo   examples: rebuild.bat frontend
echo             rebuild.bat backend --no-pause
if "%NO_PAUSE%"=="1" exit /b 0
pause
exit /b 0
