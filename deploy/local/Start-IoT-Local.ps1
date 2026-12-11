param([switch]$NoOpen, [switch]$Android, [switch]$DebugController, [string]$AndroidSerial)
. (Join-Path $PSScriptRoot 'Local-Runtime.ps1')
if (-not (Get-IoTLocalOwner)) {
    if (-not (Test-Path -LiteralPath (Join-Path $localWorkspace '.pio/build/esp32dev_qa/firmware.bin'))) { throw 'Run Setup-IoT-Local.ps1 first.' }
    $busy = @(Get-NetTCPConnection -State Listen -LocalPort 1880,4000,4001,5173,8092,28870 -ErrorAction SilentlyContinue)
    if ($busy) { throw "Ports already occupied: $($busy.LocalPort -join ', '). Stop the conflicting session, including a Cloud simulator if port 4001 is in use." }
    Remove-Item -LiteralPath $localStop,$localState -ErrorAction SilentlyContinue
    $launch = @(('"{0}"' -f $localLauncher), ('"{0}"' -f $localRuntime))
    if ($DebugController) { $launch += 'debug' }
    $logStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $options = @{
        FilePath='node.exe'; ArgumentList=$launch; WindowStyle='Hidden'; PassThru=$true
        RedirectStandardOutput=(Join-Path $localRuntime "$logStamp-runtime.log")
        RedirectStandardError=(Join-Path $localRuntime "$logStamp-errors.log")
    }
    $proc = Start-Process @options
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    do {
        if ($proc.HasExited) { throw "Local startup failed. Inspect $($options.RedirectStandardError)." }
        try {
            $webReady = (Invoke-WebRequest 'http://127.0.0.1:5173/login/index.html' -NoProxy -TimeoutSec 2).StatusCode -eq 200
            $healthy = $webReady -and (Invoke-WebRequest 'http://127.0.0.1:1880/flows' -NoProxy -TimeoutSec 2).StatusCode -eq 200
        } catch { $healthy = $false }
        if ($healthy -and (Test-Path -LiteralPath $localState)) { break }
        Start-Sleep -Milliseconds 400
    } while ([DateTime]::UtcNow -lt $deadline)
    if (-not $healthy -or -not (Test-Path -LiteralPath $localState)) {
        Set-Content -LiteralPath $localStop ''
        throw 'Local web startup timed out.'
    }
}
if ($Android) {
    $adb = Get-IoTLocalAdb
    $target = if ($AndroidSerial) { @('-s',$AndroidSerial) } else { @() }
    & $adb @target reverse tcp:8092 tcp:8092
    if ($LASTEXITCODE) { throw 'ADB reverse failed. Start an emulator or connect one authorized USB device.' }
    $apk = Join-Path $localRuntime 'Flood-Monitor-Local.apk'
    if (-not (Test-Path -LiteralPath $apk)) { throw 'Run Setup-IoT-Local.ps1 -BuildAndroid first.' }
    & $adb @target install -r $apk
    if ($LASTEXITCODE) { throw 'Could not install the Local demo APK.' }
    & $adb @target shell am start -n com.huit.group03.floodmonitor.local/com.huit.group03.floodmonitor.MainActivity
    if ($LASTEXITCODE) { throw 'Could not open the Local demo APK.' }
}
if (-not $NoOpen) {
    code $localWorkspace
    Start-Process 'http://localhost:5173/login/'
    Start-Process 'http://127.0.0.1:1880/'
}
Write-Output "Open Wokwi: Start Simulator in $localWorkspace. Local login file: $localRuntime/local-accounts.json"
