param([switch]$NoOpen, [switch]$DebugController)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Processes.ps1')

Invoke-LiveLifecycle {
    $wokwi = (Resolve-Path (Join-Path $liveDirectory 'wokwi-cloud')).Path
    $null = Get-Item (Join-Path $wokwi 'wokwi.toml')
    $null = Get-Item (Join-Path $liveDirectory 'deployment.json')
    $processes = @(Get-LiveProcesses)
    $isRunning = @(Find-LiveComponent $processes 'Controller')
    if ($isRunning) {
        $hasDebug = $isRunning[0].CommandLine -match '(?:^|\s)--debug-ui(?:\s|$)'
        if ($hasDebug -ne $DebugController.IsPresent) {
            throw 'Stop the existing controller before switching between background and debug.'
        }
    }
    if (-not (Find-LiveComponent $processes 'Supervisor')) {
        Remove-Item -LiteralPath (Join-Path $liveDirectory 'live-tunnel.stop') -ErrorAction SilentlyContinue
        $launchTunnel = @{
            FilePath = 'pwsh.exe'
            WindowStyle = 'Hidden'
            ArgumentList = @('-NoProfile', '-File', ('"{0}"' -f $supervisorPath), '-ManagedLive')
            RedirectStandardError = (Join-Path $liveDirectory 'cloud-supervisor.err')
        }
        Start-Process @launchTunnel
    }
    if (-not $isRunning) {
        $launcher = Join-Path (Split-Path $controllerPath) 'Start-Simulation.ps1'
        & $launcher -DebugUI:$DebugController
    }
    if (-not $NoOpen -and -not (Get-NetTCPConnection -LocalPort 4001 -State Listen -ErrorAction SilentlyContinue)) {
        & code $wokwi
        Write-Output 'In the Wokwi Cloud workspace, run Wokwi: Start Simulator if the simulator is stopped.'
    }
    & (Join-Path $PSScriptRoot 'Check-IoT-LIVE.ps1')
}
