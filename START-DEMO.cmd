@echo off
setlocal
cd /d "%~dp0" || goto error
node -e "if (+process.versions.node.split('.')[0] < 22) process.exit(1)" || goto error
if exist web\dist\index.html goto serve
if not exist web\package-lock.json goto error
set "VITE_WEB_SESSION=false"
set "VITE_MQTT_ENDPOINT="
call npm.cmd --prefix web ci --no-fund --no-audit || goto error
call npm.cmd --prefix web run build || goto error
:serve
node deploy\local\demo.mjs || goto error
exit /b 0
:error
echo Kiem tra Node.js 22 va cac dieu kien trong README.md.
if not defined IOT_NO_OPEN pause
exit /b 1
