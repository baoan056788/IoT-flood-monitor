$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Processes.ps1')

Invoke-LiveLifecycle {
    & (Join-Path (Split-Path $controllerPath) 'Stop-Simulation.ps1')
    New-Item -ItemType File -Force -Path (Join-Path $liveDirectory 'live-tunnel.stop') | Out-Null

    $deadline = (Get-Date).AddSeconds(8)
    do {
        $processes = @(Get-LiveProcesses)
        $worker = @(Find-LiveComponent $processes 'Controller')
        $supervisor = @(Find-LiveComponent $processes 'Supervisor')
        if (-not $worker -and -not $supervisor) { break }
        Start-Sleep -Milliseconds 300
    } while ((Get-Date) -lt $deadline)

    # Stop the supervisor before the tunnel and relay, otherwise it can recreate them.
    foreach ($component in @('Controller', 'Supervisor', 'Tunnel', 'Relay')) {
        Find-LiveComponent @(Get-LiveProcesses) $component | ForEach-Object {
            Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue
        }
    }
    & (Join-Path $PSScriptRoot 'Check-IoT-LIVE.ps1')
}
