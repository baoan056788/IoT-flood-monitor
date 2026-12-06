param([switch]$DebugUI, [switch]$Automatic)
$ErrorActionPreference = 'Stop'
$venv = Join-Path $env:LOCALAPPDATA 'IoT-Final11/final12-venv'
$python = Join-Path $venv 'Scripts/python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    python -m venv $venv
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
}
$requirements = Join-Path $PSScriptRoot 'requirements.txt'
$stamp = Join-Path $venv 'requirements.sha256'
$hash = (Get-FileHash $requirements -Algorithm SHA256).Hash
if ((Get-Content -LiteralPath $stamp -ErrorAction SilentlyContinue) -ne $hash) {
    & $python -m pip install --disable-pip-version-check -r $requirements
    if ($LASTEXITCODE) { throw 'Installing controller dependencies failed.' }
    Set-Content -LiteralPath $stamp -Value $hash
}
$controller = Join-Path $PSScriptRoot 'controller.py'
$argsForController = @('"{0}"' -f $controller)
if ($DebugUI) { $argsForController += '--debug-ui' }
if ($Automatic) { $argsForController += '--automatic' }
$state = Join-Path $env:LOCALAPPDATA 'IoT-Final11/simulation-controller'
Remove-Item -LiteralPath (Join-Path $state 'stop') -ErrorAction SilentlyContinue
$worker = Start-Process (Join-Path $venv 'Scripts/pythonw.exe') -ArgumentList $argsForController -PassThru
$deadline = (Get-Date).AddSeconds(10)
do {
    $snapshot = Get-Content -LiteralPath (Join-Path $state 'status.json') -Raw -ErrorAction SilentlyContinue
    if ($snapshot) {
        $snapshot = $snapshot | ConvertFrom-Json
        if ($snapshot.time -ge $worker.StartTime.ToUniversalTime().Subtract([datetime]::UnixEpoch).TotalSeconds) { return }
    }
    Start-Sleep -Milliseconds 200
} while (-not $worker.HasExited -and (Get-Date) -lt $deadline)
throw "Controller startup did not report a heartbeat. See $state/errors.log."
