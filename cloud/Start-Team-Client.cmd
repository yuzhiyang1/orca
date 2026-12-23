@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
echo LAN Client - right-click a local Bot to share. Use + in Bots for a team group.
call Start-Orca-Team.cmd client
set "result=%errorlevel%"
popd
exit /b %result%
