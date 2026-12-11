[CmdletBinding()]
param([switch]$InstallTools, [switch]$Mobile, [switch]$CheckOnly)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Team-Config.ps1')
$runtime = Join-Path $env:LOCALAPPDATA 'IoT-Final11'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$tools = [ordered]@{
    git = 'Git.Git'
    code = 'Microsoft.VisualStudioCode'
    pwsh = 'Microsoft.PowerShell'
    node = 'OpenJS.NodeJS.LTS'
    'npm.cmd' = 'OpenJS.NodeJS.LTS'
    python = 'Python.Python.3.13'
    ssh = $null
}
$missing = @($tools.Keys | Where-Object { -not (Get-Command $_ -ErrorAction SilentlyContinue) })
if ($InstallTools -and -not $CheckOnly) {
    foreach ($id in ($missing | ForEach-Object { $tools[$_] } | Where-Object { $_ } | Sort-Object -Unique)) {
        winget install --id $id --exact --accept-package-agreements --accept-source-agreements
        if ($LASTEXITCODE) { throw "winget failed for $id. Check its exit status and rerun setup." }
    }
}
if ($missing) { throw "Missing tools: $($missing -join ', '). Open a new PowerShell 7 window after installing." }
if ([int]((& node -p 'process.versions.node.split(".")[0]')) -lt 22) { throw 'Node.js 22 or later is required.' }

$extensions = @(code --list-extensions)
foreach ($id in 'platformio.platformio-ide', 'wokwi.wokwi-vscode') {
    if ($extensions -contains $id) { continue }
    if ($CheckOnly) { throw "Missing VS Code extension $id." }
    code --install-extension $id
    if ($LASTEXITCODE) { throw "VS Code failed to install $id." }
}

if ($CheckOnly) { Get-TeamPlatformIO | Out-Null }
if (-not $CheckOnly) {
    if (-not (Get-TeamPlatformIO -Optional)) {
        $pioEnv = Join-Path $runtime 'team-pio'
        python -m venv $pioEnv
        if ($LASTEXITCODE) { throw 'Could not create the PlatformIO environment.' }
        & (Join-Path $pioEnv 'Scripts/python.exe') -m pip install 'platformio==6.1.19'
        if ($LASTEXITCODE) { throw 'Could not install PlatformIO.' }
    }
    foreach ($dir in 'node-red', 'web') {
        npm.cmd --prefix (Join-Path $root $dir) ci --no-audit --no-fund
        if ($LASTEXITCODE) { throw "npm ci failed in $dir." }
    }
    $pythonEnv = Join-Path $runtime 'final12-venv'
    $pythonExe = Join-Path $pythonEnv 'Scripts/python.exe'
    if (-not (Test-Path -LiteralPath $pythonExe)) {
        python -m venv $pythonEnv
        if ($LASTEXITCODE) { throw 'Could not create the controller environment.' }
    }
    $requirements = Join-Path $root 'tools/simulation-controller/requirements.txt'
    & $pythonExe -m pip install --disable-pip-version-check -r $requirements
    if ($LASTEXITCODE) { throw 'Could not install the controller requirements.' }
    (Get-FileHash -LiteralPath $requirements).Hash | Set-Content (Join-Path $pythonEnv 'requirements.sha256')
}
if ($Mobile) {
    if (-not (Get-Command flutter -ErrorAction SilentlyContinue)) { throw 'Install Flutter SDK and add flutter to PATH.' }
    flutter doctor -v
    if ($LASTEXITCODE) { throw 'Flutter doctor reported setup problems.' }
}
Write-Output 'Environment checks complete. Activate Wokwi in VS Code if the extension prompts for a license.'
