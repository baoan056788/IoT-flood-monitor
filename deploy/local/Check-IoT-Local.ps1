. (Join-Path $PSScriptRoot 'Local-Runtime.ps1')
$running = [bool](Get-IoTLocalOwner)
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 1880,4000,5173,8092,28870 -ErrorAction SilentlyContinue)
$addresses = @($listeners | Where-Object LocalAddress -notin '127.0.0.1','::1')
if ($addresses) { Write-Warning 'At least one expected Local port listens beyond loopback. Investigate before use.' }
foreach ($entry in @{1880='Node-RED';4000='Wokwi RFC2217';5173='Web';8092='Mobile Gateway';28870='Aedes'}.GetEnumerator() | Sort-Object Key) {
    [pscustomobject]@{Component=$entry.Value; Port=$entry.Key; Listening=$entry.Key -in $listeners.LocalPort}
}
[pscustomobject]@{Component='Owned Local supervisor';Listening=$running;Port=$null}
