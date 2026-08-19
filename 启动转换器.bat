@echo off
setlocal
cd /d "%~dp0"

start "FBX to VRMA Browser" http://127.0.0.1:3000
echo Starting FBX to VRMA converter...
echo Keep this window open while using the browser interface.
echo.
npm run serve
