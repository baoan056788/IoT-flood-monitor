$ErrorActionPreference = 'Stop'
$localRepo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$localRuntime = if ($env:IOT_FREEZE_LOCAL_HOME) {
    [IO.Path]::GetFullPath($env:IOT_FREEZE_LOCAL_HOME)
} else { Join-Path $env:LOCALAPPDATA 'IoT-Final-Local' }
$localWorkspace = $localRepo
$localStop = Join-Path $localRuntime 'stop'
$localState = Join-Path $localRuntime 'ready.json'
$localLauncher = Join-Path $PSScriptRoot 'run-local.mjs'

function Get-IoTLocalOwner {
    if (-not (Test-Path -LiteralPath $localState)) { return }
    $state = Get-Content -LiteralPath $localState -Raw | ConvertFrom-Json
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$([int]$state.pid)" -ErrorAction Stop
    if ($proc -and $proc.Name -eq 'node.exe' -and $proc.CommandLine -and $proc.CommandLine.Contains($localLauncher)) { $proc }
}

function Get-IoTLocalAdb {
    $adb = Get-Command adb -ErrorAction SilentlyContinue
    if ($adb) { return $adb.Source }
    $sdk = $env:ANDROID_HOME ?? $env:ANDROID_SDK_ROOT ?? (Join-Path $env:LOCALAPPDATA 'Android/sdk')
    $adbPath = Join-Path $sdk 'platform-tools/adb.exe'
    if (-not (Test-Path -LiteralPath $adbPath)) { throw 'ADB not found. Install Android Platform Tools or set ANDROID_HOME.' }
    return $adbPath
}
