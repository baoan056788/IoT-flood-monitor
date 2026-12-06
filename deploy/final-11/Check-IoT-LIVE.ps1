$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Processes.ps1')

$processes = @(Get-LiveProcesses)
$controllers = @(Find-LiveComponent $processes 'Controller')
$status = Get-Content -LiteralPath (Join-Path $controllerDirectory 'status.json') -Raw -ErrorAction SilentlyContinue
if ($status) { $status = $status | ConvertFrom-Json }
$ownsStatus = $status -and ($controllers.ProcessId -contains $status.pid)
$fresh = $ownsStatus -and ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() / 1000 - $status.time -lt 6)
$listenerPorts = @(Get-NetTCPConnection -LocalPort 4001, 28872, 28873 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty LocalPort)
$controllerState = if ($fresh) { $status.status } elseif ($controllers) { 'Starting or heartbeat unavailable' } else { 'Stopped' }

[pscustomobject]@{
    Controller = $controllerState
    WorkerPid = if ($ownsStatus) { $status.pid }
    DebugUI = if ($fresh) { $status.debug }
    SerialListening = 4001 -in $listenerPorts
    RelayListening = 28872 -in $listenerPorts
    TunnelListening = 28873 -in $listenerPorts
    Supervisor = [bool](Find-LiveComponent $processes 'Supervisor')
    Sample = if ($fresh) { $status.sample }
    Log = Join-Path $controllerDirectory 'runtime.jsonl'
}
