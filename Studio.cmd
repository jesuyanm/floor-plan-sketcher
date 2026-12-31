@echo off
rem Starts the studio and opens it in your browser. Close this window to stop it.
cd /d "%~dp0"
start "" http://127.0.0.1:8777/
node tools\studio.js
pause
