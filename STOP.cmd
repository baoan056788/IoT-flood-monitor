@echo off
setlocal
cd /d "%~dp0" || goto error
if exist .runtime echo stop>".runtime\demo.stop"
if exist .runtime\live\ready.json (
 set "IOT_FREEZE_LOCAL_HOME=%CD%\.runtime\live"
 pwsh.exe -NoProfile -File deploy\local\Stop-IoT-Local.ps1 || goto error
)
echo Da gui yeu cau dung. Neu dung LIVE, hay tat Wokwi trong VS Code.
exit /b 0
:error
echo Kiem tra Node.js 22 va cac dieu kien trong README.md.
if not defined IOT_NO_OPEN pause
exit /b 1
