. (Join-Path $PSScriptRoot 'Local-Runtime.ps1')
if (Get-IoTLocalOwner) {
    Set-Content -LiteralPath $localStop ''
    $deadline = [DateTime]::UtcNow.AddSeconds(12)
    while ((Get-IoTLocalOwner) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 300 }
    if (Get-IoTLocalOwner) { throw 'Local supervisor is still closing. Check runtime logs.' }
}
Write-Output 'Local helpers stopped. Stop the Wokwi simulator in VS Code. The local SQLite file is retained.'
