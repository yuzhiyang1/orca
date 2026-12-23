@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
echo LAN Client - share local bots in Team agents after joining.
call Start-Orca-Team.cmd client
set "result=%errorlevel%"
popd
exit /b %result%
