param([switch]$NoOpen, [switch]$DebugController, [switch]$ConfirmProducerHandover)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Live-Processes.ps1')

Invoke-LiveLifecycle {
    $config = Get-LiveConnection
    Assert-TeamLiveEnabled $config
    $wokwi = (Resolve-Path (Join-Path $liveDirectory 'wokwi-cloud')).Path
    $null = Get-Item (Join-Path $wokwi 'wokwi.toml')
    $null = Get-TeamForwardArguments $config $config.SshLocalPort $config.BrokerPort
    $processes = @(Get-LiveProcesses)
    $isRunning = @(Find-LiveComponent $processes 'Controller')
    $supervisor = @(Find-LiveComponent $processes 'Supervisor')
    if ($config.Team -and -not ($isRunning -and $supervisor)) {
        if (-not $ConfirmProducerHandover) {
            throw 'Confirm with the team that the previous producer is offline, then use -ConfirmProducerHandover.'
        }
        $null = Get-Item -LiteralPath (Join-Path $wokwi 'firmware.bin'), (Join-Path $wokwi 'firmware.elf')
    }
    if (-not $supervisor -and -not $isRunning -and
        (Get-NetTCPConnection -State Listen -LocalPort 4001, 28872, $config.SshLocalPort -ErrorAction SilentlyContinue)) {
        throw 'A simulator, relay or SSH forward is already listening. Resolve the existing local LIVE session first.'
    }
    if ($isRunning) {
        $hasDebug = $isRunning[0].CommandLine -match '(?:^|\s)--debug-ui(?:\s|$)'
        if ($hasDebug -ne $DebugController.IsPresent) {
            throw 'Stop the existing controller before switching between background and debug.'
        }
    }
    if (-not $supervisor) {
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
