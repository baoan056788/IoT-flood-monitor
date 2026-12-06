$ErrorActionPreference = 'Stop'
$state = Join-Path $env:LOCALAPPDATA 'IoT-Final11/simulation-controller'
New-Item -ItemType Directory -Force $state | Out-Null
New-Item -ItemType File -Force (Join-Path $state 'stop') | Out-Null
