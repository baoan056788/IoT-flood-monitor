@echo off
setlocal
cd /d "%~dp0" || goto error
pwsh.exe -NoProfile -File deploy\local\live.ps1 || goto error
exit /b 0
:error
echo Kiem tra Node.js 22 va cac dieu kien trong README.md.
if not defined IOT_NO_OPEN pause
exit /b 1
