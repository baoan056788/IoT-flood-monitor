$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Processes.ps1')

Invoke-LiveLifecycle {
    $owned = @(Get-LiveProcesses)
    $supervisorIds = @(Find-LiveComponent $owned 'Supervisor' | Select-Object -ExpandProperty ProcessId)
    if (Find-LiveComponent $owned 'Controller') {
        & (Join-Path (Split-Path $controllerPath) 'Stop-Simulation.ps1')
    }
    if (-not (Test-Path -LiteralPath $liveDirectory)) { return }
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
    foreach ($component in 'Controller', 'Supervisor', 'Tunnel', 'Relay') {
        Find-LiveComponent @(Get-LiveProcesses) $component | ForEach-Object {
            if ($component -in 'Controller', 'Supervisor' -or $_.ParentProcessId -in $supervisorIds) {
                Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue
            }
        }
    }
    if (Get-NetTCPConnection -State Listen -LocalPort 4001 -ErrorAction SilentlyContinue) {
        Write-Warning 'The Wokwi serial port is still open. Stop the simulator in VS Code before handing over LIVE.'
    }
    & (Join-Path $PSScriptRoot 'Check-IoT-LIVE.ps1')
}
