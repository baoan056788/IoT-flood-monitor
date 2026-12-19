[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$ConnectionFile,
    [Parameter(Mandatory)][string]$TrustedHostKeyFile,
    [Parameter(Mandatory)][ValidatePattern('^SHA256:[A-Za-z0-9+/]{43}$')][string]$HostFingerprint,
    [securestring]$DevicePassword,
    [ValidatePattern('^[a-zA-Z0-9_-]{1,48}$')][string]$DeviceId = 'esp32-01',
    [securestring]$ControllerToken,
    [switch]$AccessOnly
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Team-Config.ps1')
$runtime = Join-Path $env:LOCALAPPDATA 'IoT-Final11'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$configPath = Join-Path $runtime 'deployment.json'
$workspace = Join-Path $runtime 'wokwi-cloud'
$controllerState = Join-Path $runtime 'simulation-controller'
$controllerConfig = Join-Path $controllerState 'cloud-control.json'
$controllerPython = Join-Path $runtime 'final12-venv/Scripts/python.exe'
$installedHostKey = Join-Path $runtime 'known_hosts'
$existing = Test-Path -LiteralPath $configPath
if ((Test-Path -LiteralPath $workspace) -or (Test-Path -LiteralPath $controllerConfig) -or
    ($existing -ne (Test-Path -LiteralPath $installedHostKey))) {
    throw 'Existing LIVE setup found. Provision on the new laptop or archive the stopped local setup first.'
}
if ($AccessOnly -and ($DevicePassword -or $ControllerToken)) { throw 'Access-only setup requires no device or controller credentials.' }

$null = New-Item -ItemType Directory -Path $runtime -Force
$stage = Join-Path $runtime ('provision-' + [guid]::NewGuid())
$null = New-Item -ItemType Directory -Path $stage
try {
    Copy-Item -LiteralPath $ConnectionFile -Destination (Join-Path $stage 'deployment.json')
    $config = Read-TeamConfig $stage
    if (-not $config.Team -or -not [IO.Path]::IsPathFullyQualified($config.KeyPath)) {
        throw 'Set SshUser and an absolute KeyPath in the connection file.'
    }
    if (-not $AccessOnly) { Assert-TeamLiveEnabled $config }
    $hostName = if ($config.SshPort -eq 22) { $config.Host } else { "[$($config.Host)]:$($config.SshPort)" }
    $hostEntries = @(& ssh-keygen.exe -F $hostName -f $TrustedHostKeyFile | Where-Object { $_ -notmatch '^#' })
    if ($LASTEXITCODE -or -not $hostEntries) { throw 'Trusted host-key file contains no entry for the configured SSH host.' }
    $hostKey = Join-Path $stage 'known_hosts'
    foreach ($entry in $hostEntries) {
        Set-Content -LiteralPath $hostKey -Value $entry -Encoding ascii
        $fingerprint = (& ssh-keygen.exe -lf $hostKey) -split '\s+'
        if ($LASTEXITCODE -eq 0 -and $fingerprint[1] -ceq $HostFingerprint) { break }
    }
    if ($fingerprint[1] -cne $HostFingerprint) { throw 'The SSH host key does not match the approved fingerprint.' }

    if ($existing) {
        $current = Read-TeamConfig $runtime
        if ($current.MemberLiveEnabled -or $current.Host -cne $config.Host -or $current.User -cne $config.User -or
            $current.SshPort -ne $config.SshPort -or $current.KeyPath -cne $config.KeyPath -or
            (Get-FileHash -LiteralPath $installedHostKey).Hash -cne (Get-FileHash -LiteralPath $hostKey).Hash) {
            throw 'Existing SSH identity or host pin differs. Archive the stopped local setup first.'
        }
    }
    if ($AccessOnly) {
        if ($config.MemberLiveEnabled) { throw 'Access-only setup requires MemberLiveEnabled to be false.' }
        Get-TeamRemoteStatus $config
        if (-not $existing) { Move-Item -LiteralPath $hostKey -Destination $installedHostKey }
        Move-Item -LiteralPath (Join-Path $stage 'deployment.json') -Destination $configPath -Force:$existing
        Write-Output 'Scoped SSH status verified. Use Open-NodeRED-Editor.ps1 to check Editor access.'
        return
    }
    if (-not $DevicePassword) { throw 'A provisioned device password is required for a LIVE workspace.' }
    if (-not (Test-Path -LiteralPath $controllerPython)) { throw 'Run Setup-Team-Environment.ps1 first.' }
    & $controllerPython -c "import serial, comtypes"
    if ($LASTEXITCODE) { throw 'Python controller dependencies are unavailable.' }
    $pio = Get-TeamPlatformIO

    $argsForSsh = @(Get-TeamForwardArguments $config $config.SshLocalPort $config.BrokerPort)
    $probe = Start-Process ssh.exe -ArgumentList $argsForSsh -WindowStyle Hidden -PassThru
    try {
        Wait-TeamListener $probe $config.SshLocalPort
        Write-Output 'Pinned SSH connection and local forwarding listener verified.'
    } finally {
        if (-not $probe.HasExited) { $probe.Kill() }
        $probe.Dispose()
    }

    $build = New-Item -ItemType Directory -Path (Join-Path $stage 'build')
    Copy-Item -LiteralPath (Join-Path $root 'platformio.ini'), (Join-Path $root 'src'), (Join-Path $root 'include') -Destination $build.FullName -Recurse
    $header = Join-Path $build.FullName 'include/secrets.h'
    $plaintext = [Net.NetworkCredential]::new('', $DevicePassword).Password
    if ($plaintext -cnotmatch '^[A-Za-z0-9_-]{12,96}$') { throw 'Use the provisioned base64url device password (12–96 characters).' }
    Set-Content -LiteralPath $header -Encoding ascii -Value @('#pragma once',
        ('#define DEVICE_ID "{0}"' -f $DeviceId), ('#define DEVICE_PASSWD "{0}"' -f $plaintext))
    Remove-Variable plaintext
    # Suppress compiler output for a build containing provisioned credentials.
    & $pio run -d $build.FullName -e esp32dev_cloud *> $null
    if ($LASTEXITCODE) { throw 'Cloud firmware build failed. Diagnose toolchain problems from a QA build with synthetic credentials.' }

    $ready = New-Item -ItemType Directory -Path (Join-Path $stage 'wokwi-cloud')
    foreach ($part in 'diagram.json', 'sump.chip.json', 'sump.chip.wasm') {
        Copy-Item -LiteralPath (Join-Path $root $part) -Destination $ready.FullName
    }
    foreach ($artifact in 'firmware.bin', 'firmware.elf') {
        Copy-Item -LiteralPath (Join-Path $build.FullName ".pio/build/esp32dev_cloud/$artifact") -Destination $ready.FullName
    }
    @('[wokwi]', 'version = 1', "firmware = 'firmware.bin'", "elf = 'firmware.elf'", 'rfc2217ServerPort = 4001', '', '[[chip]]', "name = 'sump'", "binary = 'sump.chip.wasm'") |
        Set-Content -LiteralPath (Join-Path $ready.FullName 'wokwi.toml')
    & $controllerPython -m unittest discover -s (Join-Path $root 'tools/simulation-controller/tests')
    if ($LASTEXITCODE) { throw 'Python controller tests failed.' }
    if ($ControllerToken) {
        $token = [Net.NetworkCredential]::new('', $ControllerToken).Password
        if ($token -cnotmatch '^[a-f0-9]{64}$') { throw 'The controller credential must be 64 lowercase hex characters.' }
        @{origin=$config.Origin; token=$token} | ConvertTo-Json | Set-Content (Join-Path $stage 'cloud-control.json')
        Remove-Variable token
        $null = New-Item -ItemType Directory -Path $controllerState -Force
    }
    Move-Item -LiteralPath $ready.FullName -Destination $workspace
    if (-not $existing) { Move-Item -LiteralPath $hostKey -Destination $installedHostKey }
    if ($ControllerToken) {
        Move-Item -LiteralPath (Join-Path $stage 'cloud-control.json') -Destination $controllerConfig
    }
    Move-Item -LiteralPath (Join-Path $stage 'deployment.json') -Destination $configPath -Force:$existing
    Write-Output "Wokwi Cloud workspace ready at $workspace. Start it only after the team confirms the previous producer is offline."
} finally {
    # This is a uniquely named staging directory under the current user's local runtime.
    if ((Split-Path -Parent $stage) -ceq $runtime -and (Split-Path -Leaf $stage) -match '^provision-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $stage -Recurse -Force
    }
}
