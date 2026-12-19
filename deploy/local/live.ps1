$ErrorActionPreference='Stop'
$env:IOT_FREEZE_LOCAL_HOME=Join-Path $PSScriptRoot '../../.runtime/live'
. "$PSScriptRoot/Local-Runtime.ps1"
if(Get-IoTLocalOwner){throw 'LIVE đã chạy tại http://localhost:5173/login/'}
$busy=([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()).GetActiveTcpListeners().Port | Where-Object {$_ -in 1880,4000,5173,8092,28870}
if($busy){throw "Cổng đang bận $busy. Giữ nguyên phiên hiện có."}
foreach($tool in 'git','node','npm.cmd','python','code'){
 if(!(Get-Command $tool -ErrorAction SilentlyContinue)){throw "Thiếu $tool. Xem README.md và mở lại cửa sổ sau khi cài."}
}
if(!(Test-Path "$localRepo/sump.chip.wasm")){throw 'Thiếu WASM. Xem docs/V3.md'}
& "$PSScriptRoot/Setup-IoT-Local.ps1"
& "$PSScriptRoot/Start-IoT-Local.ps1"
