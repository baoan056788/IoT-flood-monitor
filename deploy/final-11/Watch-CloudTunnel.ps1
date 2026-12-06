param(
    [string]$ConfigDirectory = (Join-Path $env:LOCALAPPDATA 'IoT-Final11'),
    [switch]$ManagedLive
)

$ErrorActionPreference = 'Stop'
$workspace = (Resolve-Path $ConfigDirectory).Path
$config = Get-Content -LiteralPath (Join-Path $workspace 'deployment.json') -Raw | ConvertFrom-Json
$key = (Resolve-Path -LiteralPath $config.KeyPath).Path
$knownHosts = (Resolve-Path -LiteralPath (Join-Path $workspace 'known_hosts')).Path
$relay = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'wokwi-tcp-relay.mjs')).Path
$sshTarget = 'ubuntu@3.27.162.133'
$forward = '127.0.0.1:28873:127.0.0.1:28870'
$mutex = [Threading.Mutex]::new($false, 'Local\IoTFloodMonitorFinal11Tunnel')
$relayArgs = @{
    FilePath = 'node.exe'
    ArgumentList = ('"{0}"' -f $relay)
    WindowStyle = 'Hidden'
    PassThru = $true
    RedirectStandardOutput = (Join-Path $workspace 'cloud-relay.log')
    RedirectStandardError = (Join-Path $workspace 'cloud-relay.err')
}
$sshArgs = @{
    FilePath = 'ssh.exe'
    ArgumentList = @(
        '-N', '-T', '-L', $forward, '-i', ('"{0}"' -f $key),
        '-o', ('UserKnownHostsFile="{0}"' -f $knownHosts),
        '-o', 'StrictHostKeyChecking=yes', '-o', 'ExitOnForwardFailure=yes',
        '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8',
        '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=2', $sshTarget
    )
    WindowStyle = 'Hidden'
    PassThru = $true
    RedirectStandardError = (Join-Path $workspace 'cloud-ssh.err')
}

function Find-Listener([int]$port) {
    Get-NetTCPConnection -LocalAddress '127.0.0.1' -LocalPort $port -State Listen -ErrorAction SilentlyContinue
}

function Check-Owner($listener, [string]$image, [string[]]$expected) {
    if (-not $listener) { return }
    $owner = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $listener.OwningProcess)
    if (-not $owner) { return }
    if ($owner.Name -ne $image) { throw "Port $($listener.LocalPort) is already in use." }
    foreach ($fragment in $expected) {
        if (-not $owner.CommandLine.Contains($fragment)) { throw "Unexpected listener on port $($listener.LocalPort)." }
    }
}

$locked = $false
try {
    try { $locked = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { throw 'Cloud tunnel supervisor is already running.' }
    $relayProcess = $null
    $sshProcess = $null
    $stopFile = Join-Path $workspace 'live-tunnel.stop'
    while (-not $ManagedLive -or -not (Test-Path -LiteralPath $stopFile)) {
        $front = Find-Listener 28872
        $back = Find-Listener 28873
        Check-Owner $front 'node.exe' @($relay)
        Check-Owner $back 'ssh.exe' @($forward, $sshTarget, 'StrictHostKeyChecking=yes')
        if (-not $front -and (-not $relayProcess -or $relayProcess.HasExited)) {
            $relayProcess = Start-Process @relayArgs
        }
        if (-not $back -and (-not $sshProcess -or $sshProcess.HasExited)) {
            $sshProcess = Start-Process @sshArgs
        }
        Start-Sleep -Seconds 3
    }
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
