@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
call Start-Orca-Team.cmd host
set "result=%errorlevel%"
popd
exit /b %result%
