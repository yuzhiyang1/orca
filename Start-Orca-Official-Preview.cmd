@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
title Orca - upstream Team Sharing preview
if not exist "src\main\bots\team-share\shared-host-one-link-switch.ts" (
  echo Run this launcher from the preview/official-team-sharing checkout.
  goto failed
)
if not defined APPDATA (
  echo Cannot find the Windows application data directory.
  goto failed
)
set "ELECTRON_RUN_AS_NODE="
set "REMOTE_DEBUGGING_PORT="
for /f "tokens=1 delims==" %%V in ('set ORCA_ 2^>nul') do if /i not "%%V"=="ORCA_BACKGROUND_LAUNCH" set "%%V="
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(process.arch==='x64' && major===24 && minor>=16 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js x64 24.16 or later in the 24.x series, then reopen this window.
  node --version
  goto failed
)

set "TOOLS=%CD%\.tmp\team-pnpm-12.18.0\node_modules"
set "PNPM_EXE=%TOOLS%\pnpm\pnpm.exe"
if exist "%PNPM_EXE%" goto packages
echo Installing pnpm 12.18.0 for this checkout only...
call npm.cmd install --prefix ".tmp\team-pnpm-12.18.0" --no-save --no-package-lock --no-audit --no-fund pnpm@12.18.0
if errorlevel 1 goto failed
if not exist "%PNPM_EXE%" (
  echo Cannot find pnpm.exe. Check npm optional dependencies and install scripts.
  goto failed
)

:packages
set "PATH=%TOOLS%\pnpm;%TOOLS%\.bin;%PATH%"
if not exist "node_modules\electron\dist\electron.exe" goto install
if not exist "node_modules\bun\package.json" goto install
fc /b pnpm-lock.yaml .tmp\official-preview-lock.yaml >nul 2>&1
if not errorlevel 1 goto launch

:install
echo Installing desktop dependencies. This may take a few minutes...
"%PNPM_EXE%" install --frozen-lockfile
if errorlevel 1 (
  echo Check the network, Python 3, Visual Studio C++ Build Tools and Windows SDK.
  goto failed
)
copy /y pnpm-lock.yaml .tmp\official-preview-lock.yaml >nul
if errorlevel 1 goto failed

:launch
set "ORCA_DEV_USER_DATA_PATH=%APPDATA%\orca-dev-official-preview"
set "ORCA_DEV_INSTANCE_LABEL=Orca Team Sharing Preview"
set "ORCA_TEST_TEAM_SHARING=1"
set "ORCA_TEST_SHARED_HOST_ONE_LINK=1"
echo Upstream Orca - Team Sharing preview. Real invitations use Orca Cloud.
echo Profile: "%ORCA_DEV_USER_DATA_PATH%"
echo Open a Bot's settings and select Sharing. Create two Bots to try a group.
"%PNPM_EXE%" dev
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo Orca preview did not finish normally. See the error above.
popd
pause
exit /b 1
