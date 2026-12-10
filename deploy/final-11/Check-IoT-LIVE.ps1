[CmdletBinding()]
param([switch]$Cloud, [switch]$RemoteStatus)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Processes.ps1')

$processAccess = $true
try {
    $processes = @(Get-LiveProcesses)
} catch {
    $processes = @()
    $processAccess = $false
}
$controllers = @(Find-LiveComponent $processes 'Controller')
$tunnels = @(Find-LiveComponent $processes 'Tunnel')
$relays = @(Find-LiveComponent $processes 'Relay')
$config = if (Test-Path -LiteralPath (Join-Path $liveDirectory 'deployment.json')) { Get-LiveConnection }
$status = Get-Content -LiteralPath (Join-Path $controllerDirectory 'status.json') -Raw -ErrorAction SilentlyContinue
if ($status) { $status = $status | ConvertFrom-Json }
$ownsStatus = $status -and ($controllers.ProcessId -contains $status.pid)
$fresh = $ownsStatus -and ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() / 1000 - $status.time -lt 6)
$tunnelPort = if ($config) { $config.SshLocalPort } else { 28873 }
$listeners = @(Get-NetTCPConnection -LocalPort 4001, 28872, $tunnelPort -State Listen -ErrorAction SilentlyContinue)
$serial = $listeners.LocalPort -contains 4001
$tunnel = @($listeners | Where-Object { $_.LocalPort -eq $tunnelPort -and $_.OwningProcess -in $tunnels.ProcessId }).Count -gt 0
$relay = @($listeners | Where-Object { $_.LocalPort -eq 28872 -and $_.OwningProcess -in $relays.ProcessId }).Count -gt 0
$controllerState = if ($fresh) { $status.status } elseif ($controllers) { 'Starting or heartbeat unavailable' } else { 'Stopped' }

function New-Check([string]$Component, [string]$Status, [string]$Details) {
    [pscustomobject]@{Component=$Component; Status=$Status; Details=$Details}
}

$liveBlocked = $config.Team -and -not $config.MemberLiveEnabled
if ($RemoteStatus) {
    if (-not $config) { throw 'Initialize individual SSH access first.' }
    Get-TeamRemoteStatus $config | ForEach-Object { Write-Information $_ -InformationAction Continue }
}
$webStatus = 'NOT_TESTED'
$webDetails = 'Run with -Cloud to check the HTTPS entry point.'
if ($Cloud -and $config) {
    try {
        $response = Invoke-WebRequest "$($config.Origin)/" -TimeoutSec 8 -MaximumRedirection 2 -SkipHttpErrorCheck
        $webStatus = if ($response.StatusCode -eq 200) { 'PASS' } else { 'FAIL' }
        $webDetails = "HTTPS final response: $($response.StatusCode)"
    } catch {
        $webStatus = 'FAIL'
        $webDetails = 'HTTPS request failed or TLS verification failed.'
    }
} elseif ($Cloud) {
    $webStatus = 'BLOCKED'
    $webDetails = 'Local deployment.json is missing.'
}

New-Check 'AWS EC2' 'NOT_TESTED' 'Verify instance state with an authorized AWS identity.'
New-Check 'Gateway' 'NOT_TESTED' 'Check the service or an authenticated client.'
New-Check 'Nginx/HTTPS' $webStatus $webDetails
New-Check 'MQTT Broker' $(if ($liveBlocked) {'BLOCKED'} else {'NOT_TESTED'}) 'Member LIVE requires a scoped route to the private broker.'
New-Check 'Node-RED' 'NOT_TESTED' 'Verify via an authenticated Editor tunnel or service status.'
New-Check 'SSH Tunnel' $(if (-not $processAccess) {'BLOCKED'} elseif ($tunnel) {'PASS'} else {'FAIL'}) "Check listener ownership on port $tunnelPort with local process access."
New-Check 'TCP Relay' $(if (-not $processAccess) {'BLOCKED'} elseif ($relay) {'PASS'} else {'FAIL'}) 'Check listener ownership on port 28872 with local process access.'
New-Check 'Wokwi' $(if ($serial) {'NOT_TESTED'} else {'FAIL'}) "RFC2217 port 4001 listening: $serial. Verify the simulator UI."
New-Check 'Python Controller' $(if (-not $processAccess) {'BLOCKED'} elseif ($fresh) {'PASS'} else {'FAIL'}) $controllerState
New-Check 'ESP32 Authentication' 'NOT_TESTED' 'Verify the firmware reports authentication PASS.'
New-Check 'Telemetry' 'NOT_TESTED' 'Verify fresh LIVE data from the expected device.'
New-Check 'Web' $webStatus $webDetails
New-Check 'Mobile API' 'NOT_TESTED' 'Verify with a provisioned Mobile account.'
New-Check 'SQLite' 'NOT_TESTED' 'Verify history and integrity with authorized tools.'
New-Check 'Telegram configuration' 'NOT_TESTED' 'Verify transport status through the owner console.'
