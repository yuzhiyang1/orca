@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
echo LAN Host - right-click a local Bot to share. Use + in Bots for a team group.
call Start-Orca-Team.cmd host
set "result=%errorlevel%"
popd
exit /b %result%
