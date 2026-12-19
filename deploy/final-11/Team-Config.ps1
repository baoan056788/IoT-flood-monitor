function Read-TeamConfig([string]$Directory) {
    $raw = Get-Content -LiteralPath (Join-Path $Directory 'deployment.json') -Raw | ConvertFrom-Json
    $config = [pscustomobject]@{
        Host = $raw.SshHost ?? 'gateway.example.invalid'
        User = $raw.SshUser ?? 'ubuntu'
        SshPort = $raw.SshPort ?? 22
        KeyPath = $raw.KeyPath
        KnownHosts = Join-Path $Directory 'known_hosts'
        SshLocalPort = $raw.SshLocalPort ?? 28873
        BrokerPort = $raw.BrokerPort ?? 28870
        EditorPort = $raw.EditorPort ?? $(if ($raw.SshUser) { 1882 } else { 1881 })
        EditorLocalPort = $raw.EditorLocalPort ?? 18881
        Origin = $raw.Origin ?? 'https://gateway.example.invalid'
        Team = $null -ne $raw.SshUser
        MemberLiveEnabled = ($raw.MemberLiveEnabled -is [bool]) -and $raw.MemberLiveEnabled
    }
    if ($config.Host -notmatch '^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$' -or
        $config.User -cnotmatch '^[a-z_][a-z0-9_-]{0,31}$') { throw 'Invalid SSH host or user.' }
    foreach ($name in 'SshPort', 'SshLocalPort', 'BrokerPort', 'EditorPort', 'EditorLocalPort') {
        $port = 0
        if (-not [int]::TryParse([string]$config.$name, [ref]$port) -or $port -lt 1 -or $port -gt 65535) {
            throw "Invalid port $name."
        }
        $config.$name = $port
    }
    $origin = $null
    if (-not [uri]::TryCreate($config.Origin, [UriKind]::Absolute, [ref]$origin) -or
        $origin.Scheme -ne 'https' -or $origin.GetLeftPart([UriPartial]::Authority) -cne $config.Origin -or
        $origin.UserInfo) { throw 'Origin must be a bare HTTPS origin.' }
    if ($config.SshLocalPort -in 4001, 28872 -or $config.EditorLocalPort -in @(4001, 28872, $config.SshLocalPort)) {
        throw 'Local port conflicts with the Wokwi LIVE workspace.'
    }
    if ($config.Team -and $config.EditorPort -eq 1881) {
        throw 'Member Editor access requires the isolated proxy, not the Node-RED backend port.'
    }
    return $config
}

function Get-TeamSshOptions($Config) {
    foreach ($file in $Config.KeyPath, $Config.KnownHosts) {
        if (-not $file -or $file -match '["\r\n]' -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
            throw 'SSH private key or pinned known_hosts file is missing or invalid.'
        }
    }
    @(
        '-F', 'none', '-T', '-p', $Config.SshPort,
        '-i', ('"{0}"' -f $Config.KeyPath),
        '-o', ('UserKnownHostsFile="{0}"' -f $Config.KnownHosts),
        '-o', 'StrictHostKeyChecking=yes', '-o', 'ExitOnForwardFailure=yes',
        '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8',
        '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=2'
    )
}

function Get-TeamForwardArguments($Config, [int]$LocalPort, [int]$RemotePort) {
    $options = @(Get-TeamSshOptions $Config)
    $options + @('-N', '-L', "127.0.0.1:$($LocalPort):127.0.0.1:$RemotePort", "$($Config.User)@$($Config.Host)")
}

function Get-TeamRemoteStatus($Config) {
    $options = @(Get-TeamSshOptions $Config)
    $options[[Array]::IndexOf($options, '-i') + 1] = $Config.KeyPath
    & ssh.exe @options "$($Config.User)@$($Config.Host)" status
    if ($LASTEXITCODE) { throw 'The scoped SSH status command failed. Confirm the individual access grant.' }
}

function Assert-TeamLiveEnabled($Config) {
    if ($Config.Team -and -not $Config.MemberLiveEnabled) {
        throw 'Member LIVE access is blocked until the project owner enables a scoped MQTT path.'
    }
}

function Wait-TeamListener($Process, [int]$Port) {
    $deadline = [DateTime]::UtcNow.AddSeconds(12)
    do {
        if ($Process.HasExited) { throw "SSH exited with status $($Process.ExitCode)." }
        $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
        if ($listeners.OwningProcess -contains $Process.Id) { return }
        if ($listeners) { throw "Local port $Port belongs to another process." }
        Start-Sleep -Milliseconds 250
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "Timed out waiting for SSH on local port $Port."
}

function Get-TeamPlatformIO([switch]$Optional) {
    $command = Get-Command pio -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    foreach ($candidate in @(
        (Join-Path $env:LOCALAPPDATA 'IoT-Final11/team-pio/Scripts/pio.exe'),
        (Join-Path ([Environment]::GetFolderPath('UserProfile')) '.platformio/penv/Scripts/pio.exe')
    )) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    }
    if (-not $Optional) { throw 'PlatformIO CLI is missing. Run Setup-Team-Environment.ps1.' }
}
