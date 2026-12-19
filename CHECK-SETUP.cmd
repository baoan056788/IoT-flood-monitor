@echo off
setlocal
cd /d "%~dp0" || goto error
node -e "console.log('Node',process.version); if(+process.versions.node.split('.')[0]<22)process.exit(1);console.log('DEMO: Node OK')" || goto error
echo Cong dang dung:
netstat -ano | findstr /R /C:":5298 .*LISTEN" /C:":5173 .*LISTEN" /C:":4000 .*LISTEN" /C:":1880 .*LISTEN" /C:":8092 .*LISTEN" /C:":28870 .*LISTEN"
if exist START-LIVE.cmd for %%T in (pwsh.exe python.exe code.cmd git.exe npm.cmd) do where %%T || echo Thieu %%T - xem README.md
if not defined IOT_NO_OPEN pause
exit /b 0
:error
echo Kiem tra Node.js 22 va cac dieu kien trong README.md.
if not defined IOT_NO_OPEN pause
exit /b 1
