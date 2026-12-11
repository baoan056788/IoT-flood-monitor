param([switch]$InstallTools, [switch]$BuildAndroid)
. (Join-Path $PSScriptRoot 'Local-Runtime.ps1')
if (Get-IoTLocalOwner) { throw 'Stop this local instance before running Setup.' }
$tools = @{git='Git.Git'; node='OpenJS.NodeJS.LTS'; python='Python.Python.3.13'; code='Microsoft.VisualStudioCode'}
foreach ($name in $tools.Keys) {
    if (Get-Command $name -ErrorAction SilentlyContinue) { continue }
    if ($InstallTools) { winget install --id $tools[$name] --exact --accept-package-agreements --accept-source-agreements }
    throw "Missing $name. Install it and rerun Setup in a new PowerShell 7 window."
}
if ([int](& node -p 'process.versions.node.split(".")[0]') -lt 22) { throw 'Node.js 22 or later is required.' }
$extensions = @(code --list-extensions)
foreach ($id in 'platformio.platformio-ide','wokwi.wokwi-vscode') {
    if ($id -notin $extensions) {
        code --install-extension $id
        if ($LASTEXITCODE) { throw "Could not install VS Code extension $id." }
    }
}
foreach ($directory in 'node-red','web') {
    npm.cmd --prefix (Join-Path $localRepo $directory) ci --no-audit --no-fund
    if ($LASTEXITCODE) { throw "npm ci failed for $directory." }
}
$null = New-Item -ItemType Directory -Path $localRuntime -Force
$venv = Join-Path $localRuntime 'venv'
$pythonExe = Join-Path $venv 'Scripts/python.exe'
if (-not (Test-Path -LiteralPath $pythonExe)) {
    python -m venv $venv
    if ($LASTEXITCODE) { throw 'Could not create the local Python environment.' }
}
& $pythonExe -m pip install --disable-pip-version-check -r (Join-Path $localRepo 'tools/simulation-controller/requirements.txt')
if ($LASTEXITCODE) { throw 'Could not install the controller dependencies.' }
$pio = Get-Command pio -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $pio) { $pio = Join-Path ([Environment]::GetFolderPath('UserProfile')) '.platformio/penv/Scripts/pio.exe' }
if (-not (Test-Path -LiteralPath $pio)) {
    & $pythonExe -m pip install 'platformio==6.1.19'
    if ($LASTEXITCODE) { throw 'Could not install local PlatformIO.' }
    $pio = Join-Path $venv 'Scripts/pio.exe'
}
& $pio run -d $localRepo -e esp32dev_qa
if ($LASTEXITCODE) { throw 'Local firmware build failed.' }
if ($BuildAndroid) {
    $previous = $env:IOT_ANDROID_LOCAL
    Push-Location (Join-Path $localRepo 'mobile')
    try {
        $env:IOT_ANDROID_LOCAL = 'true'
        flutter build apk --debug --dart-define=IOT_LOCAL_DEMO=true
        if ($LASTEXITCODE) { throw 'Local Android APK build failed.' }
        Copy-Item 'build/app/outputs/flutter-apk/app-debug.apk' (Join-Path $localRuntime 'Flood-Monitor-Local.apk')
    } finally {
        $env:IOT_ANDROID_LOCAL = $previous
        Pop-Location
    }
}
Write-Output "Local workspace: $localWorkspace"
