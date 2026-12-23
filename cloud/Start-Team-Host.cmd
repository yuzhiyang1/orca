@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
echo LAN Host - share local bots in Team agents after joining.
call Start-Orca-Team.cmd host
set "result=%errorlevel%"
popd
exit /b %result%
