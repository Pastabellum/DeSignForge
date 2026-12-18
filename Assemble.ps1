$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$name = 'DeSignForge-1.0-RC3'
$zip = "$name.zip"
$hash = ((Get-Content SHA256SUMS.txt | Where-Object { $_.EndsWith("  $zip") }) -split ' ')[0]
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $hash) { throw 'Check the release ZIP.' }
$out = Join-Path $PSScriptRoot ('work-' + [Guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $zip -DestinationPath $out
$root = Join-Path $out $name
$layout = Get-Content layout.json -Raw | ConvertFrom-Json
foreach ($item in $layout.PSObject.Properties) {
    $target = Join-Path $root $item.Name
    if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw "Unknown destination $target" }
    Copy-Item -LiteralPath $item.Value -Destination $target -Force
}
$manifest = Get-Content Package.json -Raw | ConvertFrom-Json
foreach ($item in $manifest.PSObject.Properties) {
    if ((Get-FileHash -LiteralPath (Join-Path $root $item.Name) -Algorithm SHA256).Hash -ne $item.Value) { throw "Release mismatch in $($item.Name). Check source changes and line endings." }
}
Write-Host "Verified Studio folder at $root"
