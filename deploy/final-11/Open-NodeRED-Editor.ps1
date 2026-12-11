[CmdletBinding()]
param([switch]$ProbeOnly)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Team-Config.ps1')
$config = Read-TeamConfig (Join-Path $env:LOCALAPPDATA 'IoT-Final11')
if (Get-NetTCPConnection -State Listen -LocalPort $config.EditorLocalPort -ErrorAction SilentlyContinue) {
    throw "Editor local port $($config.EditorLocalPort) is already in use."
}
$argsForSsh = @(Get-TeamForwardArguments $config $config.EditorLocalPort $config.EditorPort)
$process = Start-Process ssh.exe -ArgumentList $argsForSsh -WindowStyle Hidden -PassThru
try {
    Wait-TeamListener $process $config.EditorLocalPort
    $url = "http://127.0.0.1:$($config.EditorLocalPort)"
    $auth = Invoke-RestMethod "$url/auth/login" -NoProxy -TimeoutSec 5 -MaximumRedirection 0
    if ($auth.type -ne 'credentials') {
        throw 'Node-RED Editor authentication is unavailable. Contact the project owner.'
    }
    Write-Output "Editor credentials required at $url."
    if (-not $ProbeOnly) {
        Start-Process $url
        $null = Read-Host 'Press Enter to close this tunnel'
    }
} finally {
    if (-not $process.HasExited) { $process.Kill() }
    $process.Dispose()
}
