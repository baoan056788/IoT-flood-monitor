$liveDirectory = Join-Path $env:LOCALAPPDATA 'IoT-Final11'
$controllerDirectory = Join-Path $liveDirectory 'simulation-controller'
$cloudPython = Join-Path $liveDirectory 'final12-venv/Scripts/pythonw.exe'
$cloudPython = [IO.Path]::GetFullPath($cloudPython)
$supervisorPath = Join-Path $PSScriptRoot 'Watch-CloudTunnel.ps1'
$relayPath = Join-Path $PSScriptRoot 'wokwi-tcp-relay.mjs'
$controllerPath = (Resolve-Path (Join-Path $PSScriptRoot '../../tools/simulation-controller/controller.py')).Path
. (Join-Path $PSScriptRoot 'Team-Config.ps1')

function Get-LiveConnection {
    Read-TeamConfig $liveDirectory
}

function Get-LiveProcesses {
    Get-CimInstance Win32_Process -Filter "Name='pwsh.exe' OR Name='pythonw.exe' OR Name='node.exe' OR Name='ssh.exe'" |
        Where-Object { $_.SessionId -eq [Diagnostics.Process]::GetCurrentProcess().SessionId }
}

function Find-LiveComponent($processes, [string]$component) {
    switch ($component) {
        'Controller' { $processes | Where-Object {
            $_.Name -eq 'pythonw.exe' -and $_.CommandLine -like "*$controllerPath*" -and
            $_.CommandLine -like "*$cloudPython*"
        } }
        'Supervisor' { $processes | Where-Object { $_.Name -eq 'pwsh.exe' -and $_.CommandLine -like "*$supervisorPath*" } }
        'Relay' { $processes | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -like "*$relayPath*" } }
        'Tunnel' {
            if (-not (Test-Path -LiteralPath (Join-Path $liveDirectory 'deployment.json'))) { return }
            $connection = Get-LiveConnection
            $forward = "127.0.0.1:$($connection.SshLocalPort):127.0.0.1:$($connection.BrokerPort)"
            $processes | Where-Object {
                $_.Name -eq 'ssh.exe' -and $_.CommandLine -like "*$forward*" -and
                $_.CommandLine -like "*$($connection.User)@$($connection.Host)*" -and
                $_.CommandLine -like "*$($connection.KnownHosts)*"
            }
        }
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
