$liveDirectory = Join-Path $env:LOCALAPPDATA 'IoT-Final11'
$controllerDirectory = Join-Path $liveDirectory 'simulation-controller'
$supervisorPath = Join-Path $PSScriptRoot 'Watch-CloudTunnel.ps1'
$relayPath = Join-Path $PSScriptRoot 'wokwi-tcp-relay.mjs'
$controllerPath = (Resolve-Path (Join-Path $PSScriptRoot '../../tools/simulation-controller/controller.py')).Path

function Get-LiveProcesses {
    Get-CimInstance Win32_Process -Filter "Name='pwsh.exe' OR Name='pythonw.exe' OR Name='node.exe' OR Name='ssh.exe'" |
        Where-Object { $_.SessionId -eq [Diagnostics.Process]::GetCurrentProcess().SessionId }
}

function Find-LiveComponent($processes, [string]$component) {
    switch ($component) {
        'Controller' { $processes | Where-Object { $_.Name -eq 'pythonw.exe' -and $_.CommandLine -like "*$controllerPath*" } }
        'Supervisor' { $processes | Where-Object { $_.Name -eq 'pwsh.exe' -and $_.CommandLine -like "*$supervisorPath*" } }
        'Relay' { $processes | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -like "*$relayPath*" } }
        'Tunnel' { $processes | Where-Object {
            $_.Name -eq 'ssh.exe' -and $_.CommandLine -like '*127.0.0.1:28873:127.0.0.1:28870*' -and
            $_.CommandLine -like '*ubuntu@3.27.162.133*' -and
            $_.CommandLine -like "*$(Join-Path $liveDirectory 'known_hosts')*"
        } }
    }
}

function Invoke-LiveLifecycle([scriptblock]$action) {
    $mutex = [Threading.Mutex]::new($false, 'Local\IoTFloodMonitorLiveLifecycle')
    $locked = $false
    try {
        try { $locked = $mutex.WaitOne(30000) } catch [Threading.AbandonedMutexException] { $locked = $true }
        if (-not $locked) { throw 'Another LIVE start or stop is still in progress.' }
        & $action
    } finally {
        if ($locked) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}
